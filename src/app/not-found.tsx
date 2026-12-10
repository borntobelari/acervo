import { CabecalhoPagina } from "@/components/ornamentos/CabecalhoPagina";
import { DivisorLuas } from "@/components/ornamentos/DivisorLuas";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Sala não encontrada · Acervo" };

/** Endereço que não existe: no mesmo universo da entrada, com caminho de volta ao Acervo. */
export default function NaoEncontrada() {
  return (
    <main className="pg entrada">
      <div className="entrada-col">
        <CabecalhoPagina linha="reserva técnica ✦ sem registro" titulo="Acervo" subtitulo="esta sala não consta no catálogo." />
        <p>O endereço pode ter mudado, ou a peça foi retirada da coleção.</p>
        <Link href="/acervo" className="pill inline-flex items-center mt-4" style={{ minHeight: 44 }}>
          Voltar ao Acervo
        </Link>
        <DivisorLuas />
        <p className="mono text-soft text-center">uma coleção de duas</p>
      </div>
    </main>
  );
}
