import Image from "next/image";
import { type Product, fromPrice, toPrice, inStock, variantsOf, productCover } from "@/lib/catalog";
import { sek } from "@/lib/money";
import { FavoriteButton } from "./Favorites";
import ProductLink from "./ProductLink";

export default function ProductCard({ p, heading: Heading = "h2" }: { p: Product; heading?: "h2" | "h3" }) {
  const img = productCover(p);
  const from = fromPrice(p);
  const range = toPrice(p) !== from;
  const first = variantsOf(p)[0];
  const compare = !range ? (first?.compare_price_ore ?? p.compare_price_ore) : null;
  const image = img ? (
    <Image src={img.url} alt={img.alt_sv?.trim() || p.name_sv} fill sizes="(min-width:1024px) 25vw, 50vw"
      className="object-contain p-4 transition-transform duration-300 ease-in-out group-hover:scale-[1.025]" />
  ) : (
    <Image src="/logo/n-black.webp" alt="" width={160} height={160} className="absolute inset-0 m-auto opacity-10" />
  );

  return (
    <article className="relative">
      <ProductLink slug={p.slug} image={image}>
        <div className="mt-3 flex min-h-11 items-start pr-14 sm:pr-16">
          <Heading className="font-medium leading-snug group-hover:underline underline-offset-4">{p.name_sv}</Heading>
        </div>
        <p className="mt-1 text-sm tabular-nums">
          {range && "Från "}{compare != null && compare > from && <s className="mr-2 text-mute">{sek(compare)}</s>}{sek(from)}
        </p>
        {!inStock(p) && <p className="mt-1 text-sm text-mute">Slutsåld</p>}
      </ProductLink>
      <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square">
        <div className="pointer-events-auto absolute right-0 top-[calc(100%+.25rem)]">
          <FavoriteButton id={p.id} name={p.name_sv} slug={p.slug} compact />
        </div>
      </div>
    </article>
  );
}
