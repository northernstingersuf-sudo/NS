import { getCategories } from "@/lib/products";
import StoreHeader from "./StoreHeader";

export default async function Header() {
  return <StoreHeader categories={await getCategories()} />;
}
