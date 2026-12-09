import { AcervoSala } from "@/components/acervo/AcervoSala";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Acervo" };

export default function AcervoPage() {
  return <AcervoSala />;
}
