/*
  Envio das fotos já preparadas para o bucket privado `fotos` (docs/ACERVO.md, seção 4.4).
  Caminho: {perfil}/{ano}/{uuid}.webp (+ {uuid}_thumb.webp). O RLS do Storage só deixa
  cada uma gravar e apagar na própria pasta.

  O upload vai direto do navegador ao Storage (as fotos não passam pelo servidor do app).
  Usa XMLHttpRequest em vez do supabase-js para ter o progresso em bytes.
*/
import { criarClienteNavegador } from "@/lib/supabase/navegador";
import { envSupabase } from "@/lib/supabase/env";
import type { FotoPreparada } from "./preparar";

export interface FotoEnviada {
  caminho: string;
  caminhoMiniatura: string;
}

export class ErroEnvio extends Error {}

const extensao = (b: Blob) => (b.type === "image/webp" ? "webp" : "jpg");

async function sessao() {
  const { data } = await criarClienteNavegador().auth.getSession();
  if (!data.session) throw new ErroEnvio("A sessão expirou. Entre de novo para enviar as fotos.");
  return data.session;
}

function subir(caminho: string, blob: Blob, token: string, aoProgredir: (enviados: number) => void): Promise<void> {
  const { url, chaveAnonima } = envSupabase();
  const destino = `${url}/storage/v1/object/fotos/${caminho.split("/").map(encodeURIComponent).join("/")}`;
  return new Promise((ok, falha) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", destino);
    xhr.setRequestHeader("authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", chaveAnonima);
    xhr.setRequestHeader("content-type", blob.type);
    xhr.setRequestHeader("cache-control", "max-age=3600");
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => aoProgredir(e.loaded);
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? ok()
        : falha(new ErroEnvio(xhr.status === 413 ? "A foto ficou grande demais para o acervo." : "O envio da foto não deu certo. Tente de novo."));
    xhr.onerror = () => falha(new ErroEnvio("Sem conexão para enviar a foto. Confira a internet e tente de novo."));
    xhr.send(blob);
  });
}

/**
 * Envia a versão principal e a miniatura. `aoProgredir` recebe de 0 a 1.
 * Se a miniatura falhar, a principal é apagada para não deixar arquivo solto.
 */
export async function enviarFoto(foto: FotoPreparada, aoProgredir: (fracao: number) => void): Promise<FotoEnviada> {
  const s = await sessao();
  const base = `${s.user.id}/${new Date().getFullYear()}/${crypto.randomUUID()}`;
  const caminho = `${base}.${extensao(foto.principal)}`;
  const caminhoMiniatura = `${base}_thumb.${extensao(foto.miniatura)}`;
  const total = foto.principal.size + foto.miniatura.size;

  await subir(caminho, foto.principal, s.access_token, (n) => aoProgredir(n / total));
  try {
    await subir(caminhoMiniatura, foto.miniatura, s.access_token, (n) => aoProgredir((foto.principal.size + n) / total));
  } catch (e) {
    void descartarFotos([caminho]);
    throw e;
  }
  aoProgredir(1);
  return { caminho, caminhoMiniatura };
}

/** Apaga arquivos enviados que não chegaram a entrar numa peça (formulário fechado sem salvar). */
export async function descartarFotos(caminhos: string[]): Promise<void> {
  if (caminhos.length === 0) return;
  try {
    await criarClienteNavegador().storage.from("fotos").remove(caminhos);
  } catch {
    // Sem rede: o arquivo fica solto no bucket, mas fora de qualquer peça (e privado).
  }
}
