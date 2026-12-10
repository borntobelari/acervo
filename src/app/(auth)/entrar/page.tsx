import { FormEntrada } from "@/components/entrada/FormEntrada";
import { CabecalhoPagina } from "@/components/ornamentos/CabecalhoPagina";
import { DivisorLuas } from "@/components/ornamentos/DivisorLuas";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Entrar · Acervo" };

/** Entrada: só as duas contas têm acesso (cadastro público desativado no Supabase). */
export default function EntrarPage() {
  return (
    <main className="pg entrada">
      <div className="entrada-col">
        <CabecalhoPagina linha="reserva técnica ✦ acesso restrito" titulo="Acervo" subtitulo="uma coleção de duas, aberta só para as duas." />
        <FormEntrada />
        <DivisorLuas />
        <p className="mono text-soft text-center">uma coleção de duas</p>
      </div>
    </main>
  );
}
