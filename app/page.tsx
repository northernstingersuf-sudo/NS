import DeliveryNotice from "@/components/DeliveryNotice";
import { Favorites } from "@/components/Favorites";
import Link from "next/link";
import ProductCard from "@/components/ProductCard";
import { getCategories, getProducts } from "@/lib/products";

export const revalidate = 60;

export default async function Home() {
  const [products, categories] = await Promise.all([getProducts({ limit: 8 }), getCategories()]);
  return (
    <>
      <DeliveryNotice />
      <section className="mx-auto max-w-7xl px-5 pb-14 pt-16 sm:px-8 sm:pb-20 sm:pt-28">
        <h1 className="max-w-[14ch] text-balance text-[clamp(3rem,8vw,7rem)] font-semibold leading-[0.96]">
          Gjort för vattnet
        </h1>
        <p className="mt-8 max-w-[44ch] text-lg text-mute">
          Fiskeprodukter och kläder från Northern Stingers. Egna designer för dagar vid vattnet.
        </p>
        <Link href="/produkter" className="tactile mt-10 inline-block bg-ink px-8 py-4 text-sm text-paper transition-colors hover:bg-ink/80">
          Se alla produkter
        </Link>
      </section>

      {categories.length > 0 && (
        <nav aria-label="Kategorier" className="mx-auto flex max-w-7xl flex-wrap gap-3 px-5 sm:px-8">
          {categories.map((c) => (
            <Link key={c.slug} href={`/produkter?kategori=${c.slug}`}
              className="tactile inline-flex min-h-11 items-center border border-line px-5 text-sm transition-colors hover:border-ink">{c.name_sv}</Link>
          ))}
        </nav>
      )}

      <section className="mx-auto mt-16 max-w-7xl px-5 sm:px-8">
        <h2 className="mb-10 text-2xl font-semibold">Produkter</h2>
        {products.length ? (
          <Favorites ids={products.map(p => p.id)}>
            <div className="grid grid-cols-2 gap-x-5 gap-y-12 lg:grid-cols-4">
              {products.map((p) => <ProductCard key={p.id} p={p} heading="h3" />)}
            </div>
          </Favorites>
        ) : (
          <p className="text-mute">Inga produkter visas just nu.</p>
        )}
        {products.length > 0 && <div className="mt-12 text-center"><Link href="/produkter" className="inline-block bg-ink px-10 py-3 text-sm font-medium text-paper">Visa alla</Link></div>}
      </section>
    </>
  );
}
