"use client";

import type { EntradaFotoExistente, EntradaFotoNova } from "@/lib/acoes/fotos";
import { OPCOES_TECNICA } from "@/lib/categorias";
import { descartarFotos, enviarFoto, type FotoEnviada } from "@/lib/imagens/enviar";
import { ErroFoto, prepararFoto, type FotoPreparada } from "@/lib/imagens/preparar";
import type { FotoMemoria, Gradiente, TecnicaFoto } from "@/lib/tipos";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";

/** Mesmo limite da server action (src/lib/acoes/fotos.ts) e do banco. */
const MAX_FOTOS = 30;

type Estado = "salva" | "preparando" | "pronta" | "enviando" | "enviada" | "erro";

interface ItemFoto {
  /** Chave local (para foto já salva, o próprio id). */
  chave: string;
  /** Foto que já está na peça. */
  id?: string;
  /** Miniatura: URL assinada (salva) ou blob local (nova). */
  previa: string | null;
  legenda: string;
  tecnica: TecnicaFoto;
  tecnicaObs: string;
  estado: Estado;
  /** 0 a 1, durante o envio. */
  progresso: number;
  erro: string | null;
  /** Dia da foto pelo EXIF (yyyy-mm-dd), para sugerir a data da peça. */
  exifDia: string | null;
  preparada?: FotoPreparada;
  enviada?: FotoEnviada;
}

const daPeca = (f: FotoMemoria): ItemFoto => ({
  chave: f.id, id: f.id, previa: f.miniatura ?? f.imagem, legenda: f.legenda ?? "", tecnica: f.tecnica,
  tecnicaObs: f.tecnicaObs ?? "", estado: "salva", progresso: 1, erro: null, exifDia: null,
});

const caminhosDe = (e: FotoEnviada) => [e.caminho, e.caminhoMiniatura];

/**
 * Estado das fotos do formulário de memória: escolher (preparo imediato: EXIF, HEIC,
 * compressão), reordenar, capa, legenda e técnica por foto, e o envio ao Storage na hora
 * de guardar. Arquivos enviados que não entram numa peça são apagados ao fechar.
 */
export function useFotos(iniciais: readonly FotoMemoria[], aoLerData: (dia: string) => void) {
  const [itens, setItens] = useState<ItemFoto[]>(() => iniciais.map(daPeca));
  const [capa, setCapa] = useState<string | null>(() => (iniciais.find((f) => f.capa) ?? iniciais[0])?.id ?? null);
  const [envio, setEnvio] = useState<{ atual: number; total: number } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  // Fonte da verdade para o código assíncrono (o estado do React chega atrasado nas closures).
  const ref = useRef(itens);
  const capaRef = useRef(capa);
  const preparos = useRef(new Map<string, Promise<void>>());
  /** Envios já gravados numa peça: não podem ser apagados ao fechar. */
  const gravadas = useRef(new Set<string>());
  /** Gravação em curso ou sem resposta clara: na dúvida, não apaga nada ao fechar. */
  const incerto = useRef(false);
  /** O formulário fechou: um envio ainda em andamento para e não segue para a gravação. */
  const encerrado = useRef(false);
  const blobs = useRef(new Set<string>());
  const aoLerDataRef = useRef(aoLerData);
  useEffect(() => {
    aoLerDataRef.current = aoLerData;
  });

  const commit = useCallback((fn: (xs: ItemFoto[]) => ItemFoto[]) => {
    ref.current = fn(ref.current);
    setItens(ref.current);
  }, []);
  const atualizar = useCallback(
    (chave: string, patch: Partial<ItemFoto>) => commit((xs) => xs.map((x) => (x.chave === chave ? { ...x, ...patch } : x))),
    [commit],
  );
  const escolherCapa = useCallback((chave: string | null) => {
    capaRef.current = chave;
    setCapa(chave);
  }, []);

  // Ao fechar o formulário: solta as prévias e apaga do bucket o que foi enviado e não entrou numa peça.
  useEffect(() => {
    const urls = blobs.current;
    const jaGravadas = gravadas.current;
    encerrado.current = false;
    return () => {
      encerrado.current = true;
      for (const u of urls) URL.revokeObjectURL(u);
      urls.clear();
      if (incerto.current) return;
      const soltas = ref.current.flatMap((x) => (x.enviada && !jaGravadas.has(x.enviada.caminho) ? caminhosDe(x.enviada) : []));
      void descartarFotos(soltas);
    };
  }, []);

  const adicionar = useCallback(
    (arquivos: File[]) => {
      setAviso(null);
      const vagas = MAX_FOTOS - ref.current.length;
      if (vagas <= 0) {
        setAviso(`Uma peça guarda até ${MAX_FOTOS} fotos.`);
        return;
      }
      if (arquivos.length > vagas) setAviso(`Só cabem mais ${vagas} fotos nesta peça; as outras ficaram de fora.`);

      for (const arquivo of arquivos.slice(0, vagas)) {
        const chave = crypto.randomUUID();
        commit((xs) => [
          ...xs,
          { chave, previa: null, legenda: "", tecnica: "celular", tecnicaObs: "", estado: "preparando", progresso: 0, erro: null, exifDia: null },
        ]);
        if (capaRef.current === null) escolherCapa(chave);

        const preparo = prepararFoto(arquivo).then(
          (p) => {
            const previa = URL.createObjectURL(p.miniatura);
            blobs.current.add(previa);
            // Prints não têm EXIF; o padrão "celular" muda para "print" quando o nome entrega.
            const ehPrint = !p.exifDia && /screenshot|captura|print/i.test(arquivo.name);
            atualizar(chave, { estado: "pronta", previa, preparada: p, exifDia: p.exifDia, ...(ehPrint && { tecnica: "print" as const }) });
            if (p.exifDia) aoLerDataRef.current(p.exifDia);
          },
          (e: unknown) => {
            atualizar(chave, {
              estado: "erro",
              erro: e instanceof ErroFoto ? e.message : "Não foi possível preparar esta foto. Tente outro arquivo.",
            });
          },
        );
        preparos.current.set(chave, preparo);
      }
    },
    [atualizar, commit, escolherCapa],
  );

  const remover = useCallback(
    (chave: string) => {
      const item = ref.current.find((x) => x.chave === chave);
      if (!item) return;
      if (item.previa && blobs.current.has(item.previa)) {
        URL.revokeObjectURL(item.previa);
        blobs.current.delete(item.previa);
      }
      if (item.enviada && !gravadas.current.has(item.enviada.caminho)) void descartarFotos(caminhosDe(item.enviada));
      commit((xs) => xs.filter((x) => x.chave !== chave));
      preparos.current.delete(chave);
      if (capaRef.current === chave) escolherCapa(ref.current[0]?.chave ?? null);
      setAviso(null);
    },
    [commit, escolherCapa],
  );

  const mover = useCallback(
    (chave: string, delta: -1 | 1) =>
      commit((xs) => {
        const i = xs.findIndex((x) => x.chave === chave);
        const j = i + delta;
        if (i < 0 || j < 0 || j >= xs.length) return xs;
        const copia = [...xs];
        [copia[i], copia[j]] = [copia[j], copia[i]];
        return copia;
      }),
    [commit],
  );

  /**
   * Espera o preparo e envia as fotos novas, uma por vez (progresso por foto).
   * Devolve a lista para a server action, ou uma mensagem de erro.
   */
  const enviar = useCallback(async (): Promise<{ ok: true; fotos: (EntradaFotoExistente | EntradaFotoNova)[] } | { ok: false; erro: string }> => {
    await Promise.allSettled(ref.current.map((x) => preparos.current.get(x.chave)));
    if (ref.current.some((x) => x.estado === "erro" && !x.preparada)) {
      return { ok: false, erro: "Uma das fotos não deu certo. Tire-a da lista ou escolha outra." };
    }

    const pendentes = ref.current.filter((x) => x.preparada && !x.enviada);
    try {
      for (const [n, item] of pendentes.entries()) {
        setEnvio({ atual: n + 1, total: pendentes.length });
        atualizar(item.chave, { estado: "enviando", progresso: 0, erro: null });
        try {
          const enviada = await enviarFoto(item.preparada!, (progresso) => atualizar(item.chave, { progresso }));
          if (encerrado.current) {
            void descartarFotos(caminhosDe(enviada));
            return { ok: false, erro: "O formulário foi fechado antes de guardar." };
          }
          // A foto pode ter saído da lista durante o envio.
          if (!ref.current.some((x) => x.chave === item.chave)) {
            void descartarFotos(caminhosDe(enviada));
            continue;
          }
          atualizar(item.chave, { estado: "enviada", progresso: 1, enviada });
        } catch (e) {
          const erro = e instanceof Error ? e.message : "O envio da foto não deu certo. Tente de novo.";
          // Erro à vista, mas a foto preparada continua: tentar de novo reenvia só o que faltou.
          atualizar(item.chave, { estado: "erro", progresso: 0, erro });
          return { ok: false, erro };
        }
      }
    } finally {
      setEnvio(null);
    }

    const capaAtual = capaRef.current ?? ref.current[0]?.chave;
    return {
      ok: true,
      fotos: ref.current.map((x) => {
        const comum = { legenda: x.legenda, tecnica: x.tecnica, tecnicaObs: x.tecnicaObs, capa: x.chave === capaAtual };
        if (x.id) return { id: x.id, ...comum };
        const p = x.preparada!;
        const e = x.enviada!;
        return {
          caminho: e.caminho, caminhoMiniatura: e.caminhoMiniatura, largura: p.largura, altura: p.altura,
          exifData: p.exifData, ...comum,
        };
      }),
    };
  }, [atualizar]);

  /**
   * Situação da gravação na server action: "incerto" antes de chamar (e se a chamada cair sem
   * resposta); depois, "gravou" (os envios passam a pertencer à peça) ou "falhou".
   */
  const registrarGravacao = useCallback((resultado: "gravou" | "falhou" | "incerto") => {
    if (resultado === "gravou") {
      for (const x of ref.current) if (x.enviada) gravadas.current.add(x.enviada.caminho);
      incerto.current = false;
    } else {
      incerto.current = resultado === "incerto";
    }
  }, []);

  /** Primeira foto (na ordem) com data no EXIF. */
  const sugestaoData = itens.find((x) => x.exifDia)?.exifDia ?? null;
  const ocupada = itens.some((x) => x.estado === "preparando");

  return {
    itens, capa, envio, aviso, sugestaoData, ocupada,
    adicionar, remover, mover, atualizar, escolherCapa, enviar, registrarGravacao,
  };
}

export type Fotos = ReturnType<typeof useFotos>;

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="lbl">{rotulo}</span>
      {children}
    </label>
  );
}

function rotuloEstado(x: ItemFoto, contexto: "peca" | "restaurante") {
  switch (x.estado) {
    case "salva":
      return contexto === "restaurante" ? "guardada" : "no acervo";
    case "preparando":
      return "preparando…";
    case "pronta":
      return "pronta";
    case "enviando":
      return `enviando ${Math.round(x.progresso * 100)}%`;
    case "enviada":
      return "enviada";
    case "erro":
      return x.preparada ? "envio pendente" : "não deu certo";
  }
}

/**
 * Fotos da peça: pílula "Escolher fotos" no estilo do app e, para cada foto, a chapa
 * em miniatura, capa, ordem, legenda e técnica (com observação).
 */
export function CampoFotos({
  fotos,
  gradiente,
  invalido,
  contexto = "peca",
}: {
  fotos: Fotos;
  gradiente: Gradiente;
  invalido: Record<string, unknown>;
  /** Fotos de uma peça (padrão) ou de um restaurante de "À mesa". */
  contexto?: "peca" | "restaurante";
}) {
  const idRotulo = useId();
  const idResumo = useId();
  const { itens, capa, aviso } = fotos;
  const [a, b] = gradiente;
  const placeholder = `linear-gradient(150deg, var(--${a}), var(--${b}))`;
  const resumo =
    itens.length === 0 ? "nenhuma foto escolhida" : itens.length === 1 ? "1 foto" : `${itens.length} fotos`;

  return (
    <div className="fotos-campo">
      <span className="lbl" id={idRotulo}>
        Fotos
      </span>
      <label className="arquivo">
        <input
          className="sr-only"
          type="file"
          multiple
          accept="image/*,.heic,.heif"
          aria-labelledby={idRotulo}
          aria-describedby={idResumo}
          {...invalido}
          onChange={(e) => {
            const lista = Array.from(e.target.files ?? []);
            // Limpa o input: escolher o mesmo arquivo de novo precisa disparar onChange.
            e.target.value = "";
            if (lista.length > 0) fotos.adicionar(lista);
          }}
        />
        <span className="pill" aria-hidden="true">
          {itens.length > 0 ? "Mais fotos" : "Escolher fotos"}
        </span>
        <span id={idResumo} className="mono text-soft arquivo-nome" aria-live="polite">
          {resumo}
        </span>
      </label>
      {aviso && <p className="alerta">{aviso}</p>}

      {itens.length > 0 && (
        <ol className="fotos-lista" aria-label={`Fotos ${contexto === "restaurante" ? "do restaurante" : "da peça"}, na ordem de exibição`}>
          {itens.map((x, i) => {
            const ehCapa = x.chave === capa;
            const n = i + 1;
            const fundo = x.previa ? `center / cover no-repeat url(${JSON.stringify(x.previa)}), ${placeholder}` : placeholder;
            return (
              <li key={x.chave} className="foto-item">
                <div className="plate mini" style={{ aspectRatio: "4/5" }}>
                  <div className="img" style={{ background: fundo }} role={x.previa ? "img" : undefined} aria-label={x.previa ? `Prévia da foto ${n}` : undefined}>
                    {!x.previa && (
                      <span className="ph" aria-hidden="true">
                        ✦
                      </span>
                    )}
                  </div>
                </div>

                <div className="foto-dados">
                  <p className="foto-topo">
                    <span className="mono">
                      foto {n}
                      {ehCapa && " · capa"}
                    </span>
                    <span className="mono text-soft">{rotuloEstado(x, contexto)}</span>
                  </p>
                  {x.estado === "enviando" && (
                    <div
                      className="foto-progresso"
                      role="progressbar"
                      aria-label={`Envio da foto ${n}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(x.progresso * 100)}
                    >
                      <span style={{ width: `${x.progresso * 100}%` }} />
                    </div>
                  )}
                  {x.erro && <p className="alerta foto-erro">{x.erro}</p>}

                  <div className="foto-acoes">
                    <button
                      type="button"
                      className="mono"
                      aria-pressed={ehCapa}
                      aria-label={ehCapa ? `Foto ${n} é a capa` : `Usar a foto ${n} como capa`}
                      onClick={() => fotos.escolherCapa(x.chave)}
                    >
                      {ehCapa ? "✦ capa" : "usar como capa"}
                    </button>
                    <button type="button" className="mono" aria-label={`Subir a foto ${n}`} disabled={i === 0} onClick={() => fotos.mover(x.chave, -1)}>
                      ↑
                    </button>
                    <button
                      type="button"
                      className="mono"
                      aria-label={`Descer a foto ${n}`}
                      disabled={i === itens.length - 1}
                      onClick={() => fotos.mover(x.chave, 1)}
                    >
                      ↓
                    </button>
                    <button type="button" className="mono foto-tirar" aria-label={`Tirar a foto ${n}`} onClick={() => fotos.remover(x.chave)}>
                      tirar
                    </button>
                  </div>

                  <Campo rotulo="Legenda">
                    <input className="in" value={x.legenda} onChange={(e) => fotos.atualizar(x.chave, { legenda: e.target.value })} />
                  </Campo>
                  <Campo rotulo="Técnica">
                    <select className="in" value={x.tecnica} onChange={(e) => fotos.atualizar(x.chave, { tecnica: e.target.value as TecnicaFoto })}>
                      {OPCOES_TECNICA.map((t) => (
                        <option key={t.valor} value={t.valor}>
                          {t.rotulo}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo rotulo="Sobre a técnica">
                    <input
                      className="in"
                      value={x.tecnicaObs}
                      placeholder="ex.: luz de palco, tremida (com carinho)"
                      onChange={(e) => fotos.atualizar(x.chave, { tecnicaObs: e.target.value })}
                    />
                  </Campo>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
