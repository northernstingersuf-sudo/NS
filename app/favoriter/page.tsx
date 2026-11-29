import type { Metadata } from "next";
import Link from "next/link";
import { Favorites } from "@/components/Favorites";
import ProductCard from "@/components/ProductCard";
import { getProducts } from "@/lib/products";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Favoriter", robots: { index: false } };

export default async function FavoriteProducts() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  const { data, error } = user
    ? await sb.from("wishlists").select("product_id").eq("user_id", user.id)
    : { data: null, error: null };
  const products = data?.length ? await getProducts({ ids: data.map(row => row.product_id) }) : [];

  return (
    <div className="mx-auto max-w-7xl px-5 pt-12 sm:px-8 sm:pt-16">
      <h1 className="text-4xl font-semibold">Favoriter</h1>
      {!user ? (
        <Link href="/logga-in?next=%2Ffavoriter" className="mt-6 inline-flex min-h-11 items-center bg-ink px-5 text-sm text-paper">Logga in för att se dina favoriter</Link>
      ) : error ? (
        <p role="alert" className="mt-6 text-sm text-red-700">Kunde inte hämta dina favoriter. Ladda om sidan och försök igen.</p>
      ) : products.length ? (
        <Favorites ids={products.map(product => product.id)}>
          <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4">
            {products.map(product => <ProductCard p={product} key={product.id} />)}
          </div>
        </Favorites>
      ) : (
        <p className="mt-6 text-mute">Dina sparade produkter visas här. <Link href="/produkter" className="text-ink underline">Se alla produkter</Link></p>
      )}
    </div>
  );
}
