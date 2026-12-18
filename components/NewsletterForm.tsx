"use client";
import Script from "next/script";
import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { subscribe, type NewsState } from "@/app/actions/newsletter";
import { NEWSLETTER_CONSENT_TEXT } from "@/lib/newsletter-consent";

type Turnstile = {
  render: (node: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

function Challenge({ ready }: { ready: (value: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setFailed(true), 15000);
    if (!loaded) return () => clearTimeout(timer);
    const api = (window as Window & { turnstile?: Turnstile }).turnstile;
    let active = true;
    let id: string | undefined;
    function fail() {
      if (active) {
        ready(false);
        setFailed(true);
      }
    }
    try {
      if (!api || !ref.current) fail();
      else
        id = api.render(ref.current, {
          sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
          action: "newsletter",
          language: "sv",
          size: "flexible",
          theme: "dark",
          retry: "never",
          callback: () => {
            if (active) {
              clearTimeout(timer);
              setFailed(false);
              ready(true);
            }
          },
          "error-callback": fail,
          "timeout-callback": fail,
          "expired-callback": fail,
        });
    } catch {
      fail();
    }
    return () => {
      active = false;
      clearTimeout(timer);
      if (id) api?.remove(id);
    };
  }, [loaded, retry, ready]);
  return (
    <div className="h-[90px] text-xs">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
      <div ref={ref} hidden={failed} />
      {failed && (
        <p role="alert">
          Säkerhetskontrollen behöver startas om.{" "}
          <button
            className="underline"
            type="button"
            onClick={() => {
              if (!loaded) return window.location.reload();
              setFailed(false);
              setRetry((n) => n + 1);
            }}
          >
            Försök igen
          </button>
        </p>
      )}
    </div>
  );
}

export default function NewsletterForm() {
  const [started, setStarted] = useState(false);
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [state, action, pending] = useActionState<NewsState, FormData>(async (previous, form) => {
    try {
      return await subscribe(previous, form);
    } catch {
      return { error: "Anmälan misslyckades. Kontrollera anslutningen och försök igen." };
    } finally {
      setReady(false);
      setAttempt((n) => n + 1);
    }
  }, {});
  if (state.ok)
    return (
      <p role="status" className="text-sm">
        Tack! Om din adress behöver bekräftas får du ett mejl. Öppna länken och bekräfta inom 48 timmar.
        Kontrollera även skräpposten.
      </p>
    );
  return (
    <form
      onFocus={() => setStarted(true)}
      onChange={() => setStarted(true)}
      action={action}
      className="space-y-3"
    >
      <h3 className="text-sm font-medium">Nyhetsbrev</h3>
      <p className="max-w-sm text-xs text-paper/75">
        Få nyheter och erbjudanden från Northern Stingers via e-post.
      </p>
      <div className="flex gap-2">
        <input
          name="email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          placeholder="E-post"
          aria-label="E-post"
          className="min-w-0 w-full border border-paper/50 bg-transparent px-3 py-2 text-sm placeholder:text-paper/70"
        />
        <button
          type="submit"
          disabled={pending || !ready}
          className="min-h-11 bg-paper px-4 text-sm text-ink disabled:opacity-60"
        >
          {pending ? "Sparar…" : "Prenumerera"}
        </button>
      </div>
      <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
        <label>
          Webbplats
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="grid grid-cols-[auto_1fr] items-start gap-2 text-xs text-paper/75">
        <input type="checkbox" name="consent" required id="newsletter-consent" className="mt-0.5 h-5 w-5" />
        <p>
          <label htmlFor="newsletter-consent">{NEWSLETTER_CONSENT_TEXT}</label> Läs{" "}
          <Link href="/integritetspolicy" className="underline">
            integritetspolicyn
          </Link>
          .
        </p>
      </div>
      {started ? <Challenge key={attempt} ready={setReady} /> : <div className="h-[90px]" />}
      {state.error && (
        <p role="alert" className="text-xs">
          {state.error}
        </p>
      )}
    </form>
  );
}
