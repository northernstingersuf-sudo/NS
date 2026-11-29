"use server";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/auth-redirect";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

const field = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function signIn(f: FormData) {
  const sb = await createClient();
  const { error } = await sb.auth.signInWithPassword({ email: field(f, "email"), password: String(f.get("password") ?? "") });
  const next = safeNext(field(f, "next"));
  if (error) redirect(`/logga-in?fel=inlogg&next=${encodeURIComponent(next)}`);
  redirect(next);
}
export async function signUp(f: FormData) {
  const password = String(f.get("password") ?? "");
  const next = encodeURIComponent(safeNext(field(f, "next")));
  if (password.length < 10) redirect(`/logga-in?fel=losenord&next=${next}`);
  const sb = await createClient();
  // Länken i bekräftelsemejlet ska alltid leda tillbaka till den riktiga sajten.
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const site = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || (host ? `${h.get("x-forwarded-proto") ?? "https"}://${host}` : "")).replace(/\/+$/, "");
  const { error } = await sb.auth.signUp({
    email: field(f, "email"), password,
    options: site ? { emailRedirectTo: `${site}/auth/callback?next=${next}` } : undefined,
  });
  if (error) {
    // Loggar den riktiga orsaken (kod, inte e-postadress) och visar ett begripligt meddelande.
    console.error(`[auth] signUp misslyckades: status=${error.status ?? "?"} code=${error.code ?? "?"}`);
    const code = error.code ?? "";
    const reason =
      code === "over_email_send_rate_limit" || error.status === 429 ? "gransmejl"
      : code === "email_address_invalid" ? "epost"
      : code === "weak_password" ? "losenord"
      : code === "signup_disabled" || code === "email_provider_disabled" ? "avstangd"
      : "registrering";
    redirect(`/logga-in?fel=${reason}&next=${next}`);
  }
  redirect(`/logga-in?klar=1&next=${next}`);
}
export async function signOut() {
  const sb = await createClient();
  await sb.auth.signOut();
  redirect("/");
}
