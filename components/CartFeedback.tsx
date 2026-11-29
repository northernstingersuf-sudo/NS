"use client";

import Link from "next/link";
import { Toast } from "@base-ui/react/toast";
import type { ReactNode } from "react";

const cartToasts = Toast.createToastManager();

export function showCartFeedback(name: string) {
  cartToasts.add({ id: "cart-added", title: "Tillagd i varukorgen", description: name, timeout: 4500 });
}

export default function CartFeedback({ children }: { children: ReactNode }) {
  return (
    <Toast.Provider toastManager={cartToasts} limit={1}>
      {children}
      <CartFeedbackViewport />
    </Toast.Provider>
  );
}

function CartFeedbackViewport() {
  const { toasts } = Toast.useToastManager();
  return (
    <Toast.Portal>
      <Toast.Viewport className="cart-feedback-viewport fixed z-50 w-[min(22rem,calc(100vw-2rem))]">
        {toasts.map(toast => (
          <Toast.Root key={toast.id} toast={toast} className="cart-feedback border border-line bg-paper p-4 text-ink shadow-lg">
            <Toast.Content>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Toast.Title className="font-semibold" />
                  <Toast.Description className="mt-1 text-sm text-mute" />
                </div>
                <Toast.Close aria-hidden={false} aria-label="Stäng varukorgsmeddelandet" className="-mr-2 -mt-2 h-11 w-11 shrink-0 text-xl hover:bg-fog">×</Toast.Close>
              </div>
              <Link href="/varukorg" onClick={() => cartToasts.close(toast.id)} className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">Visa varukorg</Link>
            </Toast.Content>
          </Toast.Root>
        ))}
      </Toast.Viewport>
    </Toast.Portal>
  );
}
