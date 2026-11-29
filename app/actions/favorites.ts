"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

type FavoriteSnapshot = { signedIn: boolean; products: Record<string, { count: number | null; saved: boolean }> };

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

async function countFavorites(admin: ReturnType<typeof createAdminClient>, id: string) {
  const { count, error } = await admin.from("wishlists")
    .select("product_id", { count: "exact", head: true }).eq("product_id", id);
  return error ? null : count;
}

export async function loadFavorites(ids: string[]): Promise<FavoriteSnapshot | null> {
  if (!Array.isArray(ids) || ids.length > 40 || ids.some(id => typeof id !== "string" || !uuid.test(id))) {
    return null;
  }
  if (!ids.length) return { signedIn: false, products: {} };

  try {
    const sb = await createClient();
    const admin = createAdminClient();
    const [{ data: active, error }, { data: { user } }] = await Promise.all([
      sb.from("products").select("id").eq("active", true).in("id", ids),
      sb.auth.getUser(),
    ]);
    if (error) return null;
    const productIds = active.map(row => row.id);
    if (!productIds.length) return { signedIn: Boolean(user), products: {} };

    const [owned, counts] = await Promise.all([
      user ? sb.from("wishlists").select("product_id").eq("user_id", user.id).in("product_id", productIds) : null,
      Promise.all(productIds.map(async id => ({ id, count: await countFavorites(admin, id) }))),
    ]);
    if (owned?.error) return null;
    const saved = new Set(owned?.data?.map(row => row.product_id));
    return {
      signedIn: Boolean(user),
      products: Object.fromEntries(counts.map(({ id, count }) => [id, { count, saved: saved.has(id) }])),
    };
  } catch {
    return null;
  }
}

export async function setFavorite(id: string, saved: boolean) {
  if (typeof id !== "string" || !uuid.test(id) || typeof saved !== "boolean") {
    return { ok: false as const };
  }
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { ok: false as const, signIn: true };
  const { data: product, error: productError } = await sb.from("products")
    .select("id").eq("id", id).eq("active", true).maybeSingle();
  if (productError || !product) return { ok: false as const };

  const { error } = saved
    ? await sb.from("wishlists").upsert({ user_id: user.id, product_id: id }, { ignoreDuplicates: true })
    : await sb.from("wishlists").delete().eq("user_id", user.id).eq("product_id", id);
  if (error) return { ok: false as const };

  // The save has already succeeded even if the separate count read is unavailable.
  const count = await Promise.resolve().then(() => countFavorites(createAdminClient(), id)).catch(() => null);
  return { ok: true as const, count, saved };
}
