import { EscritosSala } from "@/components/escritos/EscritosSala";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Escritos · Acervo" };

export default function EscritosPage() {
  return <EscritosSala />;
}
