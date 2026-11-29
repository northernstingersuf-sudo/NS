"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/CartProvider";
import { sek } from "@/lib/money";
import { placeOrder, quoteCheckout } from "./actions";
import type { CheckoutQuote } from "@/lib/checkout-quote";

const input = "mt-1 w-full border border-line bg-transparent px-3 py-3 text-sm";
const label = "block text-xs font-medium uppercase tracking-wider text-mute";
const KEY_STORE = "ns-checkout-key";

export default function CheckoutForm() {
  const { items, clear, ready } = useCart();
  const router = useRouter();
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [discountCode, setDiscountCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const first = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    first?.focus();
  }, [fieldErrors]);

  const cartSig = useMemo(() => JSON.stringify(items.map((i) => [i.id, i.qty]).sort()), [items]);

  useEffect(() => {
    if (!ready) return;
    if (!items.length) { setQuote(null); setQuoting(false); return; }
    let alive = true;
    setQuote(null);
    setQuoting(true);
    // Debounce discount input changes, but never display cached local cart prices.
    const timer = setTimeout(() => {
      quoteCheckout(items.map(i => ({ id: i.id, qty: i.qty })), discountCode)
        .then(q => { if (alive) setQuote(q); })
        .catch(() => { if (alive) setQuote({ ok: false, error: "Kunde inte kontrollera priserna. Försök igen." }); })
        .finally(() => { if (alive) setQuoting(false); });
    }, 300);
    return () => { alive = false; clearTimeout(timer); };
  }, [ready, cartSig, discountCode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fingerprint the checkout data so the retry key can survive a reload without storing form values.
  async function keyFor(signature: string): Promise<string> {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(signature));
    const fingerprint = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    let key = crypto.randomUUID();
    try {
      const raw = sessionStorage.getItem(KEY_STORE);
      if (raw) {
        const stored = JSON.parse(raw) as { fingerprint?: string; sig?: string; key?: string };
        if (stored.key && (stored.fingerprint === fingerprint || stored.sig === signature)) key = stored.key;
      }
      sessionStorage.setItem(KEY_STORE, JSON.stringify({ fingerprint, key }));
    } catch {}
    return key;
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending || quoting || !quote?.ok) return;
    setError(null); setFieldErrors({});
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "");
    const payload = {
      email: get("email"), name: get("name"), phone: get("phone"), line1: get("line1"), line2: get("line2"),
      postalCode: get("postalCode"), city: get("city"), discountCode: get("discountCode"), website: get("website"),
      items: items.map((i) => ({ id: i.id, qty: i.qty })),
    };
    const confirmedTotal = quote.total_ore;
    setPending(true);
    try {
      const res = await placeOrder({ ...payload, idempotencyKey: await keyFor(JSON.stringify([cartSig, { ...payload, website: "" }])) }, confirmedTotal);
      if (res.ok) {
        try { sessionStorage.removeItem(KEY_STORE); } catch {}
        clear();
        router.push(`/order/${res.token}`);
        return;
      }
      setError(res.error);
      // A rejection (e.g. price changed) requires a fresh authoritative quote.
      setQuoting(true);
      const refreshed = await quoteCheckout(items.map(i => ({ id: i.id, qty: i.qty })), discountCode).catch(() => ({ ok: false as const, error: "Kunde inte kontrollera priserna. Försök igen." }));
      setQuote(refreshed);
      setQuoting(false);
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
    } catch {
      setError("Nätverksfel. Tryck på knappen igen; din beställning dubbleras inte.");
    }
    setPending(false);
  }

  if (!ready) return <p className="mt-10 text-sm text-mute" aria-live="polite">Laddar varukorg…</p>;
  if (!items.length) return <p className="mt-10 text-mute">Varukorgen är tom. <Link href="/produkter" className="text-ink underline">Se produkter</Link></p>;

  const lines = quote?.ok ? quote.lines : [];
  const attributes = (name: string) => ({
    name,
    "aria-invalid": fieldErrors[name] ? true : undefined,
    "aria-describedby": fieldErrors[name] ? `checkout-error-${name}` : undefined,
  });
  const fe = (name: string) => fieldErrors[name] ? (
    <span id={`checkout-error-${name}`} role="alert" className="mt-1 block text-xs text-red-700">{fieldErrors[name]}</span>
  ) : null;

  return (
    <form ref={form} onSubmit={onSubmit} className="mt-10 grid gap-12 lg:grid-cols-[1.2fr_1fr]">
      <div className="space-y-5">
        <h2 className="text-xl font-semibold">Leverans</h2>
        <label className="block"><span className={label}>E-post</span><input {...attributes("email")} maxLength={254} type="email" required autoComplete="email" className={input} />{fe("email")}</label>
        <label className="block"><span className={label}>Namn</span><input {...attributes("name")} maxLength={100} required autoComplete="name" className={input} />{fe("name")}</label>
        <label className="block"><span className={label}>Gatuadress</span><input {...attributes("line1")} maxLength={120} required autoComplete="address-line1" className={input} />{fe("line1")}</label>
        <label className="block"><span className={label}>Adressrad 2 (valfri)</span><input {...attributes("line2")} maxLength={120} autoComplete="address-line2" className={input} />{fe("line2")}</label>
        <div className="grid grid-cols-[1fr_2fr] gap-4">
          <label className="block"><span className={label}>Postnummer</span><input {...attributes("postalCode")} required inputMode="numeric" autoComplete="postal-code" className={input} />{fe("postalCode")}</label>
          <label className="block"><span className={label}>Ort</span><input {...attributes("city")} maxLength={80} required autoComplete="address-level2" className={input} />{fe("city")}</label>
        </div>
        <label className="block"><span className={label}>Telefon (valfri, för leveransavisering)</span><input {...attributes("phone")} maxLength={25} type="tel" autoComplete="tel" className={input} />{fe("phone")}</label>
        <p className="text-xs text-mute">Vi levererar just nu endast inom Sverige.</p>
        {/* Honeypot: dolt för människor. */}
        <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden"><label>Webbplats<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <h2 className="text-xl font-semibold">Din beställning</h2>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {lines.map((l) => (
            <li key={l.id} className="flex justify-between gap-4 py-3 text-sm">
              <span>{l.qty} × {l.name}{l.variant ? ` – ${l.variant}` : ""}</span>
              <span className="tabular-nums">{sek(l.unit_ore * l.qty)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-1 text-sm">
          <div className="flex justify-between"><dt>Delsumma</dt><dd className="tabular-nums">{quote?.ok ? sek(quote.subtotal_ore) : "—"}</dd></div>
          <div className="flex justify-between"><dt>Frakt</dt><dd className="tabular-nums">{quote?.ok ? (quote.shipping_ore === 0 ? "Fri frakt" : sek(quote.shipping_ore)) : "—"}</dd></div>
          {quote?.ok && quote.discount_ore > 0 && <div className="flex justify-between"><dt>Rabatt</dt><dd>−{sek(quote.discount_ore)}</dd></div>}
          <div className="flex justify-between border-t border-line pt-3 text-base font-semibold"><dt>Att betala</dt><dd>{quote?.ok ? sek(quote.total_ore) : "—"}</dd></div>
        </dl>
        <label className="mt-5 block"><span className={label}>Rabattkod (valfri)</span><input {...attributes("discountCode")} maxLength={40} value={discountCode} onChange={e => setDiscountCode(e.target.value)} autoComplete="off" className={input} />{fe("discountCode")}</label>
        <p className="mt-2 text-xs text-mute">Aktuella priser och rabatt kontrolleras på servern. Slutbeloppet verifieras igen när du beställer.</p>
        {quoting && <p role="status" className="mt-3 text-sm text-mute">Kontrollerar priser och lager…</p>}
        {!quoting && quote && !quote.ok && <p role="alert" className="mt-3 text-sm text-red-700">{quote.error}</p>}
        {!quoting && !quote?.ok && <button type="button" onClick={() => { setQuoting(true); quoteCheckout(items.map(i => ({ id: i.id, qty: i.qty })), discountCode).then(setQuote).catch(() => setQuote({ ok: false, error: "Kunde inte kontrollera priserna." })).finally(() => setQuoting(false)); }} className="mt-3 underline text-sm">Försök uppdatera priset</button>}

        {error && <p role="alert" className="mt-5 border border-red-300 px-4 py-3 text-sm">{error}</p>}
        {fe("items")}
        <button disabled={pending || quoting || !quote?.ok} className="mt-6 w-full bg-ink py-4 text-sm text-paper disabled:bg-line disabled:text-mute">
          {pending ? "Skapar beställning…" : "Slutför köp – betalningsskyldighet"}
        </button>
        <p className="mt-3 text-xs leading-relaxed text-mute">Du betalar i nästa steg med Swish. Ordern behandlas först när vi har kontrollerat att betalningen kommit in. Genom att slutföra köpet åtar du dig att betala beloppet under ”Att betala”. Om summan ändras måste du granska den igen.</p>
        <p className="mt-2 text-xs leading-relaxed text-mute">Läs <Link href="/kopvillkor" className="underline">köpvillkoren</Link>, <Link href="/frakt-och-leverans" className="underline">leveransinformationen</Link> och informationen om <Link href="/retur-och-reklamation" className="underline">ångerrätt och reklamation</Link> före köp. Så använder vi dina uppgifter enligt <Link href="/integritetspolicy" className="underline">integritetspolicyn</Link>.</p>
      </aside>
    </form>
  );
}
