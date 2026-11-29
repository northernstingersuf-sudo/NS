"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, type ReactNode } from "react";

let pendingImage: { slug: string; finish: (image?: HTMLDivElement) => void } | undefined;

export function matchProductImage(slug: string, image: HTMLDivElement | null) {
  if (image && pendingImage?.slug === slug) pendingImage.finish(image);
}

export default function ProductLink({ slug, image, children }: {
  slug: string; image: ReactNode; children: ReactNode;
}) {
  const href = `/produkter/${slug}`;
  const router = useRouter();
  const cover = useRef<HTMLDivElement>(null);

  return (
    <Link href={href} className="group block" onNavigate={event => {
      const source = cover.current;
      if (!source || pendingImage || !document.startViewTransition ||
        matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      event.preventDefault();
      source.style.viewTransitionName = "product-image";
      let destination: HTMLDivElement | undefined;
      const transition = document.startViewTransition(() => new Promise<void>(resolve => {
        const timeout = setTimeout(() => {
          pendingImage = undefined;
          transition.skipTransition();
          resolve();
        }, 350);
        pendingImage = {
          slug,
          finish(image) {
            clearTimeout(timeout);
            destination = image;
            source.style.viewTransitionName = "";
            if (destination) destination.style.viewTransitionName = "product-image";
            pendingImage = undefined;
            resolve();
          },
        };
        router.push(href);
      }));
      const cleanup = () => {
        source.style.viewTransitionName = "";
        if (destination) destination.style.viewTransitionName = "";
      };
      void transition.finished.then(cleanup, cleanup);
    }}>
      <div ref={cover} className="relative aspect-square overflow-hidden bg-fog">
        {image}
      </div>
      {children}
    </Link>
  );
}
