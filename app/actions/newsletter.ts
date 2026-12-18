"use server";

import { headers } from "next/headers";
import { newsletterKeys, verifyNewsletter } from "@/lib/newsletter-guard";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { NEWSLETTER_CONSENT_TEXT, NEWSLETTER_CONSENT_VERSION } from "@/lib/newsletter-consent";
import { isValidFrom, sendEmail } from "@/lib/email";
import { SITE_URL } from "@/lib/site";

export type NewsState = { ok?: boolean; error?: string };
const EMAIL =
  /^(?!.*\.\.)[a-z0-9_+%-]+(?:\.[a-z0-9_+%-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
function blocked(reason: string, error?: string): NewsState {
  console.warn("[newsletter] blocked", reason);
  return error ? { error } : { ok: true };
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function subscribe(_: NewsState, f: FormData): Promise<NewsState> {
  if (f.get("website")) return blocked("honeypot");
  const email = String(f.get("email") ?? "")
    .trim()
    .toLowerCase();
  if (email.length > 254 || email.indexOf("@") > 64 || !EMAIL.test(email))
    return blocked("invalid", "Ange en giltig e-postadress.");
  if (f.get("consent") !== "on") return blocked("consent", "Du måste aktivt godkänna nyhetsbrevet.");
  if (!(await verifyNewsletter(f.get("cf-turnstile-response"))))
    return blocked("challenge", "Säkerhetskontrollen misslyckades. Försök igen.");
  try {
    const ip = process.env.VERCEL === "1" && (await headers()).get("x-vercel-forwarded-for");
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const from = process.env.EMAIL_FROM?.trim();
    if (!ip || !apiKey || !isValidFrom(from)) throw new Error();
    const confirmationToken = randomUUID();
    const { data, error } = await createAdminClient().rpc("reserve_newsletter", {
      p_keys: newsletterKeys(
        ip,
        email,
        process.env.RATE_LIMIT_HASH_SECRET?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY || "",
      ),
      p_email: email,
      p_token: confirmationToken,
      p_version: NEWSLETTER_CONSENT_VERSION,
      p_consent: NEWSLETTER_CONSENT_TEXT,
      p_hour: Number(process.env.NEWSLETTER_HOURLY_LIMIT ?? 20),
      p_day: Number(process.env.NEWSLETTER_DAILY_LIMIT ?? 50),
    });
    if (error || !["send", "alert", "ip", "email", "existing", "budget"].includes(data)) throw new Error();
    if (data === "alert") console.error("[newsletter] Hög aktivitet – minst 75 % av timbudgeten använd");
    else if (data !== "send") return blocked(data === "existing" ? "email" : data);
    const confirmationUrl = `${SITE_URL}/nyhetsbrev/bekrafta/${confirmationToken}`;
    const subject = "Bekräfta din prenumeration – Northern Stingers";
    const text = [
      "Du har bett om att få nyheter och erbjudanden från Northern Stingers.",
      "Bekräfta din e-postadress genom att öppna länken och bekräfta inom 48 timmar:",
      confirmationUrl,
      "Din prenumeration aktiveras först när du bekräftar. Om du inte gjorde denna anmälan kan du ignorera mejlet.",
      "Northern Stingers",
    ].join("\n\n");
    const safeUrl = confirmationUrl
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;");
    const html = `<!doctype html><html lang="sv"><body style="margin:0;background:#f5f5f4;font-family:Helvetica,Arial,sans-serif;color:#0a0a0a"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px"><table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;padding:32px"><tr><td><p style="margin:0 0 24px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#666">Northern Stingers</p><h1 style="font-size:24px;line-height:1.2">Bekräfta din prenumeration</h1><p style="line-height:1.6">Du har bett om att få nyheter och erbjudanden via e-post. Bekräfta din e-postadress inom 48 timmar för att aktivera prenumerationen.</p><p style="margin:28px 0"><a href="${safeUrl}" style="display:inline-block;background:#0a0a0a;color:#fff;padding:14px 20px;text-decoration:none">Bekräfta e-postadress</a></p><p style="line-height:1.6;font-size:13px;color:#666">Om du inte gjorde denna anmälan kan du ignorera mejlet. Inga nyhetsbrev skickas innan du bekräftar.</p></td></tr></table></td></tr></table></body></html>`;
    const result = await sendEmail({
      apiKey,
      from,
      to: email,
      subject,
      html,
      text,
      replyTo: process.env.EMAIL_REPLY_TO?.trim() || "info@northernstingers.store",
      idempotencyKey: `newsletter-confirm:${confirmationToken}`,
    });
    if (!result.ok) {
      console.error(`[newsletter] bekräftelsemejl misslyckades (${result.error})`);
    }
    return { ok: true };
  } catch {
    return blocked("unavailable", "Nyhetsbrevet är tillfälligt otillgängligt. Försök igen senare.");
  }
}

/** Aktiverar prenumerationen först efter att användaren skickat formuläret på bekräftelsesidan. */
export async function confirmNewsletter(formData: FormData) {
  const token = String(formData.get("token") ?? "").trim();
  if (!UUID.test(token)) redirect("/nyhetsbrev/bekraftat?status=ogiltig");
  if (!(await rateLimit(`newsletter-confirm:${token}`, 5, 10 * 60_000)))
    redirect("/nyhetsbrev/bekraftat?status=fel");
  try {
    const sb = createAdminClient();
    const { data, error } = await sb
      .from("newsletter_subscribers")
      .select("id,confirmed_at,unsubscribed_at")
      .eq("confirmation_token", token)
      .maybeSingle();
    if (error) redirect("/nyhetsbrev/bekraftat?status=fel");
    if (!data) redirect("/nyhetsbrev/bekraftat?status=ogiltig");
    if (data.unsubscribed_at) redirect("/nyhetsbrev/bekraftat?status=ogiltig");
    if (data.confirmed_at) redirect("/nyhetsbrev/bekraftat?status=klart");
    const { data: updated, error: updateError } = await sb
      .from("newsletter_subscribers")
      .update({ confirmed_at: new Date().toISOString(), confirmation_token: null })
      .eq("id", data.id)
      .eq("confirmation_token", token)
      .is("confirmed_at", null)
      .is("unsubscribed_at", null)
      .gt("consented_at", new Date(Date.now() - 172800000).toISOString())
      .select("id")
      .maybeSingle();
    if (!updateError && !updated) redirect("/nyhetsbrev/bekraftat?status=ogiltig");
    if (updateError) {
      console.error(`[newsletter] bekräftelse misslyckades (${updateError.code})`);
      redirect("/nyhetsbrev/bekraftat?status=fel");
    }
    redirect("/nyhetsbrev/bekraftat?status=klart");
  } catch (error) {
    // Next redirect() throws a control-flow exception; let it pass through.
    if (error && typeof error === "object" && "digest" in error) throw error;
    console.error(
      "[newsletter] bekräftelse kunde inte behandlas:",
      error instanceof Error ? error.name : "unknown",
    );
    redirect("/nyhetsbrev/bekraftat?status=fel");
  }
}

/** Avregistrering ändrar aldrig order- eller kontodata. GET-länkar muterar inte data; kunden måste bekräfta med POST. */
export async function unsubscribe(formData: FormData) {
  const token = String(formData.get("token") ?? "").trim();
  if (!UUID.test(token)) redirect("/nyhetsbrev/avregistrerad?status=ogiltig");
  if (!(await rateLimit(`newsletter-unsubscribe:${token}`, 5, 10 * 60_000))) {
    redirect("/nyhetsbrev/avregistrerad?status=fel");
  }

  let result: "klart" | "ogiltig" | "fel" = "klart";
  try {
    const sb = createAdminClient();
    const { data, error } = await sb
      .from("newsletter_subscribers")
      .select("id,unsubscribed_at")
      .eq("unsubscribe_token", token)
      .maybeSingle();
    if (error) {
      result = "fel";
    } else if (!data) {
      result = "ogiltig";
    } else if (!data.unsubscribed_at) {
      const { error: updateError } = await sb
        .from("newsletter_subscribers")
        .update({ unsubscribed_at: new Date().toISOString() })
        .eq("id", data.id);
      if (updateError) {
        console.error(`[newsletter] avregistrering misslyckades (${updateError.code})`);
        result = "fel";
      }
    }
  } catch (error) {
    console.error(
      "[newsletter] avregistrering kunde inte behandlas:",
      error instanceof Error ? error.name : "unknown",
    );
    result = "fel";
  }
  redirect(`/nyhetsbrev/avregistrerad?status=${result}`);
}
