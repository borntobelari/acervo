"use client";

import { ErroCarregar } from "@/components/ui/Estados";
import { Gaveta } from "@/components/ui/Gaveta";
import { Segmentado } from "@/components/ui/Segmentado";
import type { ResultadoApagar } from "@/lib/acoes/comum";
import { apagarDesejo, salvarDesejo } from "@/lib/acoes/desejos";
import { apagarEscrito, salvarEscrito } from "@/lib/acoes/escritos";
import { apagarMemoria, salvarMemoria } from "@/lib/acoes/memorias";
import { apagarRestaurante, salvarRestaurante } from "@/lib/acoes/restaurantes";
import { CamposVisita } from "@/components/mesa/campos";
import { useAcervo, useDesejos, type FormRegistro, type FormVisita, type TipoRegistro } from "@/lib/acervo-store";
import { CATEGORIAS_MEMORIA, OPCOES_FAIXA, TIPOS_ESCRITO } from "@/lib/categorias";
import { hojeISO } from "@/lib/datas";
import type { Gradiente, StatusEscrito } from "@/lib/tipos";
import { Suspense, useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { CampoFotos, useFotos } from "./CampoFotos";
import { Campo, DicaData } from "./campos";

const TIPOS_REGISTRO = [
  { valor: "memoria", rotulo: "Memória" },
  { valor: "texto", rotulo: "Texto" },
  { valor: "desejo", rotulo: "Desejo" },
  { valor: "restaurante", rotulo: "Restaurante" },
] as const satisfies readonly { valor: TipoRegistro; rotulo: string }[];

const OPCOES_VR = [
  { valor: "", rotulo: "não sabemos" },
  { valor: "sim", rotulo: "aceita" },
  { valor: "nao", rotulo: "não aceita" },
] as const;

const STATUS_ESCRITO = [
  { valor: "rascunho", rotulo: "Rascunho" },
  { valor: "publicado", rotulo: "Publicado" },
] as const satisfies readonly { valor: StatusEscrito; rotulo: string }[];

/** Placeholder das prévias enquanto a foto é preparada. */
const GRADIENTE_PREVIA: Gradiente = ["ice", "lav"];

type CampoComErro =
  | "titulo" | "data" | "nota" | "musicaTitulo" | "musicaArtista" | "musicaUrl" | "fotos"
  | "corpo" | "epigrafe" | "dataEscrita"
  | "tags" | "porQue" | "onde"
  | "nome" | "link" | "cozinhas" | "avaliacao" | "pratoPreferido";

/** Registrar (+) e edição: Memória | Texto | Desejo | Restaurante. `inicial` escolhe a aba de um registro novo. */
export function Registro({ edicao, inicial }: { edicao: Partial<FormRegistro> | null; inicial?: TipoRegistro }) {
  const { fechar, concluirMemoria, concluirEscrito, concluirDesejo, concluirRestaurante } = useAcervo();
  const [hoje] = useState(hojeISO);
  const [f, setF] = useState<FormRegistro>(() => ({
    tipoRegistro: inicial ?? "memoria", titulo: "", fotos: [], categoria: "show", data: hoje, local: "", nota: "", soNota: false,
    musicaTitulo: "", musicaArtista: "", musicaUrl: "",
    tipo: "poema", status: "rascunho", epigrafe: "", dataEscrita: hoje, corpo: "",
    dono: "duas", categoriaDesejo: "experiencia", tags: "", porQue: "", onde: "",
    link: "", cozinhas: "", faixaPreco: "", aceitaVr: "",
    ...edicao,
  }));
  const [erro, setErro] = useState<{ texto: string; campo: CampoComErro | null } | null>(null);
  const [guardando, iniciar] = useTransition();
  const idAlerta = useId();
  const idDicaTags = useId();
  const idDicaDono = useId();
  const idDicaCozinhas = useId();
  const idDicaFaixa = useId();
  const editando = Boolean(edicao);
  const soNota = f.tipoRegistro === "memoria" && f.soNota;
  const ok = soNota || (f.titulo.trim() !== "" && (f.tipoRegistro !== "texto" || f.corpo.trim() !== ""));
  const set = <K extends keyof FormRegistro>(k: K, v: FormRegistro[K]) => setF((x) => ({ ...x, [k]: v }));
  const invalido = (c: CampoComErro) => (erro?.campo === c ? { "aria-invalid": true, "aria-describedby": idAlerta } : {});

  // Data sugerida pelo EXIF: num registro novo, a primeira foto com data preenche o campo
  // enquanto ninguém mexeu nele. Depois disso (ou na edição), vira só uma sugestão.
  const dataMexida = useRef(editando);
  const fotos = useFotos(f.fotos, (dia) => {
    if (dataMexida.current) return;
    dataMexida.current = true;
    set("data", dia);
  });

  const mudarVisita = (patch: Partial<FormVisita>) => setF((x) => (x.visita ? { ...x, visita: { ...x.visita, ...patch } } : x));

  const titulo = soNota ? "Minha nota" : editando ? "Editar" : "Registrar";
  const rotuloEnviar = fotos.envio
    ? fotos.envio.total > 1
      ? `Enviando fotos, ${fotos.envio.atual} de ${fotos.envio.total}…`
      : "Enviando foto…"
    : guardando
      ? "Guardando…"
      : soNota
        ? "Guardar nota"
        : editando
          ? "Salvar alterações"
          : f.tipoRegistro === "memoria"
            ? "Guardar no acervo"
            : f.tipoRegistro === "texto"
              ? f.status === "publicado"
                ? "Publicar texto"
                : "Guardar rascunho"
              : f.tipoRegistro === "restaurante"
                ? "Guardar restaurante"
                : "Guardar desejo";

  const enviarMemoria = () =>
    iniciar(async () => {
      setErro(null);
      let listaFotos: Parameters<typeof salvarMemoria>[0]["fotos"] = [];
      if (!soNota) {
        if (!editando && fotos.itens.length === 0) {
          setErro({ texto: "Escolha pelo menos uma foto para a peça.", campo: "fotos" });
          return;
        }
        const envio = await fotos.enviar();
        if (!envio.ok) {
          setErro({ texto: envio.erro, campo: "fotos" });
          return;
        }
        listaFotos = envio.fotos;
      }

      // Enquanto a gravação corre, fechar o formulário não apaga os arquivos enviados.
      fotos.registrarGravacao("incerto");
      let r: Awaited<ReturnType<typeof salvarMemoria>>;
      try {
        r = await salvarMemoria({
          id: f.id, soNota: f.soNota, titulo: f.titulo, data: f.data, categoria: f.categoria, local: f.local, nota: f.nota,
          musicaTitulo: f.musicaTitulo, musicaArtista: f.musicaArtista, musicaUrl: f.musicaUrl, fotos: listaFotos,
        });
      } catch {
        // Sem resposta: talvez tenha gravado. As fotos enviadas ficam no bucket por segurança
        // (registrarGravacao continua "incerto").
        setErro({ texto: "Não foi possível guardar agora. Confira a conexão e tente de novo.", campo: null });
        return;
      }
      fotos.registrarGravacao(r.ok ? "gravou" : "falhou");
      if (r.ok) concluirMemoria(r);
      else setErro({ texto: r.erro, campo: r.campo });
    });

  const enviarEscrito = () =>
    iniciar(async () => {
      setErro(null);
      try {
        const r = await salvarEscrito({
          id: f.id, titulo: f.titulo, tipo: f.tipo, status: f.status, epigrafe: f.epigrafe, dataEscrita: f.dataEscrita, corpo: f.corpo,
        });
        if (r.ok) concluirEscrito(r);
        else setErro({ texto: r.erro, campo: r.campo });
      } catch {
        setErro({ texto: "Não foi possível guardar agora. Confira a conexão e tente de novo.", campo: null });
      }
    });

  const enviarDesejo = () =>
    iniciar(async () => {
      setErro(null);
      try {
        const r = await salvarDesejo({
          id: f.id, titulo: f.titulo, dono: f.dono, categoria: f.categoriaDesejo, tags: f.tags, porQue: f.porQue, onde: f.onde,
        });
        if (r.ok) concluirDesejo(r);
        else setErro({ texto: r.erro, campo: r.campo });
      } catch {
        setErro({ texto: "Não foi possível guardar agora. Confira a conexão e tente de novo.", campo: null });
      }
    });

  const enviarRestaurante = () =>
    iniciar(async () => {
      setErro(null);
      // Visitado: as fotos vão junto com a visita (como numa peça).
      let visita: Parameters<typeof salvarRestaurante>[0]["visita"];
      if (f.visita) {
        const envio = await fotos.enviar();
        if (!envio.ok) {
          setErro({ texto: envio.erro, campo: "fotos" });
          return;
        }
        visita = { ...f.visita, fotos: envio.fotos };
        fotos.registrarGravacao("incerto");
      }
      let r: Awaited<ReturnType<typeof salvarRestaurante>>;
      try {
        r = await salvarRestaurante({
          id: f.id, nome: f.titulo, onde: f.onde, link: f.link, cozinhas: f.cozinhas, porQue: f.porQue,
          faixaPreco: f.faixaPreco, aceitaVr: f.aceitaVr, visita,
        });
      } catch {
        setErro({ texto: "Não foi possível guardar agora. Confira a conexão e tente de novo.", campo: null });
        return;
      }
      if (f.visita) fotos.registrarGravacao(r.ok ? "gravou" : "falhou");
      if (r.ok) concluirRestaurante(r);
      else setErro({ texto: r.erro, campo: r.campo === "nome" ? "titulo" : r.campo });
    });

  return (
    <Gaveta
      aoFechar={fechar}
      rotulo={titulo}
      aoEnviar={(e) => {
        e.preventDefault();
        if (!ok || guardando) return;
        if (f.tipoRegistro === "memoria") enviarMemoria();
        else if (f.tipoRegistro === "texto") enviarEscrito();
        else if (f.tipoRegistro === "restaurante") enviarRestaurante();
        else enviarDesejo();
      }}
    >
      <div className="sheet-topo flex justify-between items-center">
        <h2 className="disp" style={{ fontSize: 34 }}>
          {titulo}
        </h2>
        <button type="button" className="mono px-2" onClick={fechar}>
          Fechar
        </button>
      </div>
      {!editando && (
        <div className="seg-tipos">
          <Segmentado rotulo="Tipo de registro" opcoes={TIPOS_REGISTRO} valor={f.tipoRegistro} aoMudar={(v) => set("tipoRegistro", v)} />
        </div>
      )}

      {soNota ? (
        // Peça registrada pela outra: cada uma escreve só a própria nota (uma por peça).
        <p className="lede mt-3">
          Nota sobre “{f.titulo}”. A peça é dela; a nota é sua.
        </p>
      ) : (
        <Campo rotulo={f.tipoRegistro === "restaurante" ? "Nome" : "Título"}>
          <input className="in" value={f.titulo} onChange={(e) => set("titulo", e.target.value)} {...invalido("titulo")} />
        </Campo>
      )}

      {f.tipoRegistro === "memoria" && (
        <div>
          {!soNota && (
            <>
              <CampoFotos fotos={fotos} gradiente={GRADIENTE_PREVIA} invalido={invalido("fotos")} />
              <Campo rotulo="Categoria">
                <select className="in" value={f.categoria} onChange={(e) => set("categoria", e.target.value as FormRegistro["categoria"])}>
                  {CATEGORIAS_MEMORIA.map((c) => (
                    <option key={c.valor} value={c.valor}>
                      {c.rotulo}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo rotulo="Data">
                <input
                  className="in"
                  type="date"
                  value={f.data}
                  onChange={(e) => {
                    dataMexida.current = true;
                    set("data", e.target.value);
                  }}
                  {...invalido("data")}
                />
              </Campo>
              <DicaData sugestao={fotos.sugestaoData} data={f.data} usar={(dia) => set("data", dia)} />
              <Campo rotulo="Local">
                <input className="in" value={f.local} placeholder="ex.: Allianz Parque, São Paulo" onChange={(e) => set("local", e.target.value)} />
              </Campo>
            </>
          )}
          {!soNota && (
            // Música tema (opcional): mesmo traço dos outros campos, agrupada sob um rótulo em itálico.
            <fieldset className="musica-campos">
              <legend className="grp">música tema, se houver</legend>
              <Campo rotulo="Música">
                <input className="in" value={f.musicaTitulo} placeholder="ex.: Misery Business" onChange={(e) => set("musicaTitulo", e.target.value)} {...invalido("musicaTitulo")} />
              </Campo>
              <Campo rotulo="Artista">
                <input className="in" value={f.musicaArtista} placeholder="ex.: Paramore" onChange={(e) => set("musicaArtista", e.target.value)} {...invalido("musicaArtista")} />
              </Campo>
              <Campo rotulo="Link para ouvir">
                <input
                  className="in"
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  value={f.musicaUrl}
                  placeholder="https://"
                  onChange={(e) => set("musicaUrl", e.target.value)}
                  {...invalido("musicaUrl")}
                />
              </Campo>
            </fieldset>
          )}
          <Campo rotulo={soNota ? "Minha nota" : "Nota"}>
            <textarea className="in" value={f.nota} onChange={(e) => set("nota", e.target.value)} {...invalido("nota")} />
          </Campo>
        </div>
      )}

      {f.tipoRegistro === "texto" && (
        // A autora é sempre quem está logada: cada uma escreve e publica os próprios textos.
        <div>
          <Campo rotulo="Tipo">
            <select className="in" value={f.tipo} onChange={(e) => set("tipo", e.target.value as FormRegistro["tipo"])}>
              {TIPOS_ESCRITO.map((t) => (
                <option key={t.valor} value={t.valor}>
                  {t.rotulo}
                </option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Epígrafe, se houver">
            <input className="in" value={f.epigrafe} placeholder="ex.: para ela, depois do show" onChange={(e) => set("epigrafe", e.target.value)} {...invalido("epigrafe")} />
          </Campo>
          <Campo rotulo="Data">
            <input className="in" type="date" value={f.dataEscrita} onChange={(e) => set("dataEscrita", e.target.value)} {...invalido("dataEscrita")} />
          </Campo>
          <Campo rotulo="Texto">
            {/* Pauta de caderno (linhas de 32px); quebras, recuos e estrofes ficam como escritos. */}
            <textarea className="in caderno" value={f.corpo} onChange={(e) => set("corpo", e.target.value)} {...invalido("corpo")} />
          </Campo>
          <div className="campo-status">
            <span className="lbl">Quem vê</span>
            <Segmentado rotulo="Quem vê o texto" opcoes={STATUS_ESCRITO} valor={f.status} aoMudar={(v) => set("status", v)} />
            <p className="mono text-soft dica">
              {f.status === "rascunho" ? "só você vê, até publicar." : "publicado: ela também vê, nos Escritos."}
            </p>
          </div>
        </div>
      )}

      {f.tipoRegistro === "desejo" && (
        <div>
          {f.desejoDaOutra ? (
            // Desejo das duas cadastrado pela outra: as duas editam, mas ele continua das duas.
            <>
              <Campo rotulo="De quem">
                <input className="in" value="Das duas" readOnly aria-describedby={idDicaDono} />
              </Campo>
              <p id={idDicaDono} className="mono text-soft dica-data">
                só quem cadastrou muda de quem é.
              </p>
            </>
          ) : (
            <Campo rotulo="De quem">
              <select className="in" value={f.dono} onChange={(e) => set("dono", e.target.value as FormRegistro["dono"])}>
                <option value="eu">Meu</option>
                <option value="ela">Dela</option>
                <option value="duas">Das duas</option>
              </select>
            </Campo>
          )}
          <Campo rotulo="Categoria">
            <select className="in" value={f.categoriaDesejo} onChange={(e) => set("categoriaDesejo", e.target.value as FormRegistro["categoriaDesejo"])}>
              <option value="experiencia">Experiência, show ou lugar</option>
              <option value="objeto">Presente ou objeto</option>
            </select>
          </Campo>
          <Campo rotulo="Por quê, se quiser">
            <textarea className="in" value={f.porQue} placeholder="ex.: cantar junto, de perto." onChange={(e) => set("porQue", e.target.value)} {...invalido("porQue")} />
          </Campo>
          <Campo rotulo="Etiquetas">
            <input
              className="in"
              value={f.tags}
              placeholder="ex.: show, são paulo"
              autoComplete="off"
              aria-describedby={idDicaTags}
              onChange={(e) => set("tags", e.target.value)}
              {...invalido("tags")}
            />
          </Campo>
          <p id={idDicaTags} className="mono text-soft dica-data">
            separe por vírgula; a primeira (show, museu, viagem, restaurante) vira a sala da peça quando vocês viverem.
          </p>
          {f.categoriaDesejo === "experiencia" && (
            <Campo rotulo="Onde, se souber">
              <input className="in" value={f.onde} placeholder="ex.: Allianz Parque, São Paulo" onChange={(e) => set("onde", e.target.value)} {...invalido("onde")} />
            </Campo>
          )}
        </div>
      )}

      {f.tipoRegistro === "restaurante" && (
        // Sempre das duas: sem "de quem". As duas editam; só quem cadastrou apaga.
        <div>
          <Campo rotulo="Onde, se souber">
            <input className="in" value={f.onde} placeholder="ex.: Rua Augusta, São Paulo" onChange={(e) => set("onde", e.target.value)} {...invalido("onde")} />
          </Campo>
          <Campo rotulo="Link, se houver">
            <input
              className="in"
              type="url"
              inputMode="url"
              autoComplete="off"
              value={f.link}
              placeholder="Maps, Instagram… https://"
              onChange={(e) => set("link", e.target.value)}
              {...invalido("link")}
            />
          </Campo>
          <Campo rotulo="Cozinha">
            <input
              className="in"
              value={f.cozinhas}
              placeholder="ex.: japonesa, ramen"
              autoComplete="off"
              aria-describedby={idDicaCozinhas}
              onChange={(e) => set("cozinhas", e.target.value)}
              {...invalido("cozinhas")}
            />
          </Campo>
          <p id={idDicaCozinhas} className="mono text-soft dica-data">
            separe por vírgula.
          </p>
          <Campo rotulo="Por quê, ou quem indicou">
            <textarea className="in" value={f.porQue} placeholder="ex.: a Ju disse que o gyoza é o melhor da vida." onChange={(e) => set("porQue", e.target.value)} {...invalido("porQue")} />
          </Campo>
          <Campo rotulo="Faixa de preço">
            <select className="in" value={f.faixaPreco} onChange={(e) => set("faixaPreco", e.target.value)} aria-describedby={idDicaFaixa}>
              {OPCOES_FAIXA.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.rotulo}
                </option>
              ))}
            </select>
          </Campo>
          <p id={idDicaFaixa} className="mono text-soft dica-data">
            só para saber; não entra na nota.
          </p>
          <div className="campo-status">
            <span className="lbl">Vale-refeição</span>
            <Segmentado rotulo="Aceita vale-refeição?" opcoes={OPCOES_VR} valor={f.aceitaVr as (typeof OPCOES_VR)[number]["valor"]} aoMudar={(v) => set("aceitaVr", v)} />
          </div>

          {f.visita && (
            // Restaurante visitado: a visita vem junto (data, voltaríamos, fotos e a minha avaliação).
            <fieldset className="musica-campos">
              <legend className="grp">a visita</legend>
              <CamposVisita
                v={f.visita}
                mudar={mudarVisita}
                hoje={hoje}
                sugestaoData={fotos.sugestaoData}
                aoMexerNaData={() => (dataMexida.current = true)}
                invalido={(c) => invalido(c)}
              />
              <CampoFotos fotos={fotos} gradiente={GRADIENTE_PREVIA} invalido={invalido("fotos")} contexto="restaurante" />
            </fieldset>
          )}
        </div>
      )}

      <p id={idAlerta} className="alerta" role="alert" hidden={!erro}>
        {erro?.texto}
      </p>

      <button type="submit" className="pill mt-6" style={{ opacity: ok && !guardando ? 1 : 0.45 }} aria-disabled={!ok || guardando}>
        {rotuloEnviar}
      </button>

      {editando && f.tipoRegistro === "memoria" && !soNota && f.id && (
        <Apagar
          rotuloLink="Apagar peça"
          pergunta={
            f.desejoOrigemId ? (
              // Desfazer o "Vivemos isso!": o gatilho do banco devolve o desejo à lista.
              <>
                Apagar “{f.titulo}” do acervo? As fotos e as notas saem junto, o nº {f.tombo ?? ""} não volta a ser usado e o desejo{" "}
                <ErroCarregar mensagem="de origem" compacto>
                  <Suspense fallback="de origem">
                    <TituloDesejo id={f.desejoOrigemId} />
                  </Suspense>
                </ErroCarregar>{" "}
                volta para a lista, como se ainda não tivesse sido vivido.
              </>
            ) : (
              `Apagar “${f.titulo}” do acervo? As fotos e as notas saem junto, e o nº ${f.tombo ?? ""} não volta a ser usado.`
            )
          }
          apagar={() => apagarMemoria(f.id ?? "")}
          aviso={(r) => (r.desejoVoltou ? `${r.tombo} apagada; o desejo voltou para a lista` : `${r.tombo} apagada`)}
          ocupada={guardando}
        />
      )}
      {editando && f.tipoRegistro === "texto" && f.id && (
        <Apagar
          rotuloLink="Apagar texto"
          pergunta={`Apagar “${f.titulo}” dos Escritos? O texto sai para as duas, e o nº ${f.tombo ?? ""} não volta a ser usado.`}
          apagar={() => apagarEscrito(f.id ?? "")}
          aviso={(r) => `${r.tombo} apagado`}
          ocupada={guardando}
        />
      )}
      {editando && f.tipoRegistro === "desejo" && f.id &&
        (f.vivido ? (
          // Desejo vivido não se apaga (o banco também barra): quem desfaz é a peça.
          <p className="mono text-soft apagar">já vivido: para desfazer, apague a peça no Acervo; o desejo volta para a lista.</p>
        ) : f.desejoDaOutra ? (
          // Desejo das duas: as duas editam, mas só quem cadastrou apaga (o RLS garante).
          <p className="mono text-soft apagar">só quem cadastrou apaga este desejo.</p>
        ) : (
          <Apagar
            rotuloLink="Apagar desejo"
            pergunta={`Apagar “${f.titulo}” dos Desejos? Ele sai da lista para as duas, e o nº ${f.tombo ?? ""} não volta a ser usado.`}
            apagar={() => apagarDesejo(f.id ?? "")}
            aviso={(r) => `${r.tombo} apagado`}
            ocupada={guardando}
          />
        ))}
      {editando && f.tipoRegistro === "restaurante" && f.id &&
        (f.restauranteDaOutra ? (
          <p className="mono text-soft apagar">só quem cadastrou apaga este restaurante.</p>
        ) : (
          <Apagar
            rotuloLink="Apagar restaurante"
            pergunta={`Apagar “${f.titulo}” de “À mesa”? As fotos e as avaliações das duas saem junto, e o nº ${f.tombo ?? ""} não volta a ser usado. Peças levadas ao Acervo continuam lá.`}
            apagar={() => apagarRestaurante(f.id ?? "")}
            aviso={(r) => `${r.tombo} apagado`}
            ocupada={guardando}
          />
        ))}
    </Gaveta>
  );
}

/** “Título” do desejo de origem de uma peça (para a pergunta de apagar). */
function TituloDesejo({ id }: { id: string }) {
  const d = useDesejos().find((x) => x.id === id);
  return d ? `“${d.titulo}”` : "de origem";
}

/**
 * "Apagar peça" / "Apagar texto" / "Apagar desejo": link discreto no fim do formulário de edição (só para
 * quem postou, também nos desejos das duas). A confirmação acontece dentro da gaveta (sem confirm()); o foco vai para
 * "Manter". Ao apagar, o painel fecha e o aviso diz o tombo (que não é reaproveitado).
 */
function Apagar({
  rotuloLink,
  pergunta,
  apagar: acao,
  aviso,
  ocupada,
}: {
  rotuloLink: string;
  pergunta: ReactNode;
  apagar: () => Promise<ResultadoApagar>;
  aviso: (r: Extract<ResultadoApagar, { ok: true }>) => string;
  ocupada: boolean;
}) {
  const { concluirApagar } = useAcervo();
  const [confirmando, setConfirmando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [apagando, iniciar] = useTransition();
  const idPergunta = useId();
  const manterRef = useRef<HTMLButtonElement>(null);
  const linkRef = useRef<HTMLButtonElement>(null);
  const jaAbriu = useRef(false);

  useEffect(() => {
    if (confirmando) {
      jaAbriu.current = true;
      manterRef.current?.focus();
      manterRef.current?.scrollIntoView({ block: "nearest" });
    } else if (jaAbriu.current) {
      linkRef.current?.focus();
    }
  }, [confirmando]);

  const apagar = () =>
    iniciar(async () => {
      setErro(null);
      try {
        const r = await acao();
        if (r.ok) concluirApagar(aviso(r));
        else setErro(r.erro);
      } catch {
        setErro("Não foi possível apagar agora. Confira a conexão e tente de novo.");
      }
    });

  if (!confirmando) {
    return (
      <div className="apagar">
        <button ref={linkRef} type="button" className="mono apagar-link" disabled={ocupada} onClick={() => setConfirmando(true)}>
          {rotuloLink}
        </button>
      </div>
    );
  }

  return (
    <div className="apagar apagar-confirma" role="group" aria-labelledby={idPergunta}>
      <p id={idPergunta} className="apagar-pergunta">
        {pergunta}
      </p>
      <div className="apagar-botoes">
        <button type="button" className="pill" aria-disabled={apagando} style={{ opacity: apagando ? 0.45 : 1 }} onClick={() => !apagando && apagar()}>
          {apagando ? "Apagando…" : "Apagar"}
        </button>
        <button ref={manterRef} type="button" className="pill" disabled={apagando} onClick={() => setConfirmando(false)}>
          Manter
        </button>
      </div>
      <p className="alerta" role="alert" hidden={!erro}>
        {erro}
      </p>
    </div>
  );
}
