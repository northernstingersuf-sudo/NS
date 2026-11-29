"use client";

import Link from "next/link";
import { useCart } from "./CartProvider";

export default function CartLink() {
  const { count } = useCart();
  return (
    <Link href="/varukorg" aria-label={`Varukorg, ${count} ${count === 1 ? "vara" : "varor"}`}
      className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 text-sm font-medium tabular-nums hover:underline underline-offset-4">
      <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M5 8h14l1.5 12h-17L5 8Z" /><path d="M9 10V6a3 3 0 0 1 6 0v4" /></svg>
      <span className="min-w-[1ch] text-center">{count}</span>
    </Link>
  );
}
