import { DesejosSala } from "@/components/desejos/DesejosSala";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Desejos · Acervo" };

export default function DesejosPage() {
  return <DesejosSala />;
}
