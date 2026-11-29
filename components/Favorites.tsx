"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { loadFavorites, setFavorite } from "@/app/actions/favorites";

type Snapshot = NonNullable<Awaited<ReturnType<typeof loadFavorites>>>;
const FavoritesContext = createContext<{
  snapshot: Snapshot | null;
  failed: boolean;
  update: (id: string, value: Snapshot["products"][string]) => void;
  retry: () => void;
} | null>(null);

export function Favorites({ ids, children }: { ids: string[]; children: ReactNode }) {
  const [loaded, setLoaded] = useState<{ key: string; snapshot: Snapshot } | null>(null);
  const [failedKey, setFailedKey] = useState("");
  const [attempt, setAttempt] = useState(0);
  const key = ids.join(",");

  useEffect(() => {
    if (!key) return;
    let active = true;
    const ids = key.split(",");
    const batches = Array.from({ length: Math.ceil(ids.length / 40) }, (_, index) =>
      ids.slice(index * 40, index * 40 + 40)
    );
    Promise.all(batches.map(loadFavorites)).then(data => {
      if (!active) return;
      if (data.some(batch => !batch)) {
        setFailedKey(key);
        return;
      }
      setLoaded({ key, snapshot: {
        signedIn: data.some(batch => batch?.signedIn),
        products: Object.assign({}, ...data.map(batch => batch?.products)),
      } });
    }).catch(() => { if (active) setFailedKey(key); });
    return () => { active = false; };
  }, [key, attempt]);

  return (
    <FavoritesContext.Provider value={{
      snapshot: loaded?.key === key ? loaded.snapshot : null,
      failed: failedKey === key,
      update: (id, value) => setLoaded(current => current?.key === key ? {
        key,
        snapshot: { ...current.snapshot, products: { ...current.snapshot.products, [id]: value } },
      } : current),
      retry: () => { setFailedKey(""); setAttempt(value => value + 1); },
    }}>
      {children}
    </FavoritesContext.Provider>
  );
}

export function FavoriteButton({ id, name, slug, compact = false }: {
  id: string; name: string; slug: string; compact?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const favorites = useContext(FavoritesContext);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);
  if (!favorites) return null;
  const state = favorites.snapshot?.products[id];
  const liked = state?.saved ?? false;
  const target = pathname === "/favoriter" ? pathname : `/produkter/${slug}`;
  const login = `/logga-in?next=${encodeURIComponent(target)}`;
  const labels = liked ? "Ta bort från favoriter" : "Spara som favorit";
  const className = "favorite-control inline-flex min-h-11 min-w-11 items-center justify-center gap-2 px-3 text-sm";
  const content = (
    <>
      <Heart filled={liked} />
      {!compact && <span>Favorit</span>}
      <span className="min-w-[2ch] text-center tabular-nums">{state?.count ?? "–"}</span>
    </>
  );
  const countLabel = state?.count == null ? "" : `, ${state.count} sparade`;

  async function toggle() {
    if (!favorites || !state || pending) return;
    setPending(true);
    setError("");
    const saved = !liked;
    const count = state.count === null ? null : Math.max(0, state.count + (saved ? 1 : -1));
    favorites.update(id, { saved, count });
    try {
      const result = await setFavorite(id, saved);
      if (!result.ok) {
        if (result.signIn) setSessionExpired(true);
        throw new Error();
      }
      favorites.update(id, { saved: result.saved, count: result.count });
      if (pathname === "/favoriter" && !saved) router.refresh();
    } catch {
      favorites.update(id, state);
      setError("Kunde inte ändra favoriten. Försök igen.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={compact ? "relative" : ""}>
      {favorites.failed ? (
        <button type="button" className={className} onClick={favorites.retry} aria-label={`Försök ladda favoriter för ${name} igen`}>{content}</button>
      ) : sessionExpired || (state && !favorites.snapshot?.signedIn) ? (
        <Link href={login} className={className} aria-label={`Logga in för att spara ${name}${countLabel}`}>{content}</Link>
      ) : (
        <button type="button" className={className} onClick={toggle} aria-disabled={pending || !state}
          aria-label={`${labels}, ${name}${countLabel}`} aria-pressed={liked}>{content}</button>
      )}
      {error && <p role="alert" className={compact ? "absolute right-0 z-10 w-40 bg-paper p-2 text-xs text-red-700 shadow" : "mt-1 text-sm text-red-700"}>{error}</p>}
    </div>
  );
}

function Heart({ filled }: { filled: boolean }) {
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M20.8 8.6c0 4.3-8.8 9.4-8.8 9.4s-8.8-5.1-8.8-9.4A4.6 4.6 0 0 1 12 6.5a4.6 4.6 0 0 1 8.8 2.1Z" /></svg>;
}
