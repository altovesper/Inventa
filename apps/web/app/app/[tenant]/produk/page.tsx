import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductsScreen } from "@/components/products";

export const metadata: Metadata = { title: "Produk" };

export default function Page() {
  return (
    <Suspense>
      <ProductsScreen />
    </Suspense>
  );
}
