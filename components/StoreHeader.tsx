"use client";

import Image from "next/image";
import Link from "next/link";
import { Popover } from "@base-ui/react/popover";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Category } from "@/lib/catalog";
import CartLink from "./CartLink";

const nav = "inline-flex min-h-11 items-center text-sm font-medium hover:underline underline-offset-4";

export default function StoreHeader({ categories }: { categories: Category[] }) {
  const pathname = usePathname();
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let previous = Math.max(window.scrollY, 0);
    let frame = 0;
    function update() {
      const current = Math.max(window.scrollY, 0);
      if (current <= 64 || current < previous - 5) {
        setHidden(false);
        previous = current;
      } else if (current > previous + 8) {
        setHidden(true);
        previous = current;
      }
      frame = 0;
    }
    function onScroll() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    setHidden(false);
    setOpen(false);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [pathname]);

  return (
    <header className="store-header sticky top-0 z-20 border-b border-line bg-paper" data-hidden={hidden && !open}>
      <div className="mx-auto grid h-16 max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 sm:gap-4 sm:px-8">
        <nav aria-label="Handla" className="flex items-center gap-5">
          <Popover.Root open={open} onOpenChange={setOpen}>
            <Popover.Trigger className={`${nav} gap-2`}>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
              <span>Meny</span>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner align="start" sideOffset={6} className="z-40">
                <Popover.Popup className="store-menu w-60 max-w-[calc(100vw-2rem)] border border-line bg-paper p-2 shadow-lg">
                  <Popover.Title className="sr-only">Butiksmeny</Popover.Title>
                  <nav aria-label="Butiksmeny">
                    <ul>
                      {[
                        { href: "/produkter", name: "Alla produkter" },
                        ...categories.map(c => ({ href: `/produkter?kategori=${c.slug}`, name: c.name_sv })),
                        { href: "/favoriter", name: "Favoriter" },
                        { href: "/konto", name: "Mitt konto" },
                        { href: "/frakt-och-leverans", name: "Frakt och leverans" },
                        { href: "/kontakt", name: "Kontakt" },
                      ].map(({ href, name }, index) => (
                        <li key={href} style={{ "--row-delay": `${Math.min(index, 4) * 50}ms` } as React.CSSProperties}>
                          <Link href={href} onClick={() => setOpen(false)}
                            className="flex min-h-11 items-center px-3 text-sm hover:bg-fog focus-visible:bg-fog">
                            {name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </nav>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
          <Link href="/produkter" className={`${nav} hidden md:inline-flex`}>Alla produkter</Link>
        </nav>
        <Link href="/" aria-label="Northern Stingers – startsida" className="inline-flex min-h-11 items-center">
          <Image src="/logo/norst-black.webp" alt="" width={96} height={96} priority className="h-12 w-auto sm:h-14" />
        </Link>
        <nav aria-label="Sök och varukorg" className="flex items-center justify-end gap-1 sm:gap-4">
          <Link href="/favoriter" className={`${nav} hidden md:inline-flex`}>Favoriter</Link>
          <Link href="/sok" aria-label="Sök" className={`${nav} min-w-10 justify-center sm:min-w-11`}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" /></svg>
          </Link>
          <CartLink />
        </nav>
      </div>
    </header>
  );
}
