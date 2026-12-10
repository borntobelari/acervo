import { MesaSala } from "@/components/mesa/MesaSala";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "À mesa · Acervo" };

export default function MesaPage() {
  return <MesaSala />;
}
