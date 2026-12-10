"use client";

import { CabecalhoPagina } from "@/components/ornamentos/CabecalhoPagina";

/**
 * Falha inesperada numa sala (as falhas de dados já têm "Tentar de novo" no lugar).
 * A casca continua de pé: dá para trocar de sala ou tentar de novo. Nunca mostra detalhes técnicos.
 */
export default function ErroSala({ retry }: { error: unknown; retry: () => void }) {
  return (
    <section className="pg">
      <CabecalhoPagina linha="reserva técnica ✦ imprevisto" titulo="Acervo" subtitulo="algo saiu do lugar nesta sala." />
      <div className="falha">
        <p className="alerta" role="alert">
          Não foi possível mostrar esta sala agora. Confira a conexão e tente de novo.
        </p>
        <button type="button" className="pill mt-4" onClick={() => retry()}>
          Tentar de novo
        </button>
      </div>
    </section>
  );
}
