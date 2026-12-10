/*
  Preparo das fotos no navegador, antes do envio (docs/ACERVO.md, seção 4.4):
  1. lê a data do EXIF (DateTimeOriginal) só para sugerir a data da peça;
  2. decodifica, convertendo HEIC/HEIF quando o navegador não sabe abrir;
  3. redimensiona (lado maior ~2000px e miniatura ~480px, sem ampliar) e comprime
     em WebP (ou JPEG, onde o navegador não codifica WebP), qualidade .82;
  4. a cópia sai do canvas, então nasce sem EXIF/GPS (privacidade).
  As bibliotecas (exifr, heic-to) são carregadas sob demanda: só pesam quando há foto.
*/

const LADO_PRINCIPAL = 2000;
const LADO_MINIATURA = 480;
const QUALIDADE = 0.82;
/** Limite do arquivo original (fotos de celular costumam ter 2 a 12 MB). */
const LIMITE_ORIGINAL = 40 * 1024 * 1024;

export interface FotoPreparada {
  principal: Blob;
  miniatura: Blob;
  /** "webp" ou "jpg", conforme o que o navegador conseguiu codificar. */
  extensao: "webp" | "jpg";
  largura: number;
  altura: number;
  /** Data e hora da foto lidas do EXIF (ISO), ou null (prints, fotos sem EXIF). */
  exifData: string | null;
  /** Mesma data, como dia local yyyy-mm-dd, para sugerir a data da peça. */
  exifDia: string | null;
}

export class ErroFoto extends Error {}

const ehHeic = (f: File) => /^image\/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name);

/** Aceita imagens e HEIC/HEIF (que alguns aparelhos entregam sem tipo). */
export const pareceImagem = (f: File) => f.type.startsWith("image/") || ehHeic(f);

async function lerDataExif(arquivo: File): Promise<Date | null> {
  try {
    const { default: exifr } = await import("exifr");
    const exif = (await exifr.parse(arquivo, { pick: ["DateTimeOriginal", "CreateDate"] })) as
      | { DateTimeOriginal?: unknown; CreateDate?: unknown }
      | undefined;
    const d = exif?.DateTimeOriginal ?? exif?.CreateDate;
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
  } catch {
    return null;
  }
}

async function decodificar(arquivo: File): Promise<ImageBitmap> {
  // Primeiro o decodificador do navegador (Safari abre HEIC; Chrome/Android, não).
  if (!ehHeic(arquivo)) {
    try {
      return await createImageBitmap(arquivo, { imageOrientation: "from-image" });
    } catch {
      // Pode ser um HEIC sem extensão nem tipo: tenta a conversão abaixo.
    }
  }
  try {
    const { heicTo, isHeic } = await import("heic-to");
    if (ehHeic(arquivo) || (await isHeic(arquivo))) return await heicTo({ blob: arquivo, type: "bitmap" });
  } catch {
    // segue para a última tentativa
  }
  try {
    return await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  } catch {
    throw new ErroFoto("Não foi possível abrir esta foto. Tente outro arquivo.");
  }
}

type Tela = OffscreenCanvas | HTMLCanvasElement;

function novaTela(largura: number, altura: number): Tela {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(largura, altura);
  const c = document.createElement("canvas");
  c.width = largura;
  c.height = altura;
  return c;
}

/** Desenha a imagem com o lado maior limitado a `lado` (nunca amplia). */
function desenhar(origem: CanvasImageSource & { width: number; height: number }, lado: number): Tela {
  const escala = Math.min(1, lado / Math.max(origem.width, origem.height));
  const largura = Math.max(1, Math.round(origem.width * escala));
  const altura = Math.max(1, Math.round(origem.height * escala));
  const tela = novaTela(largura, altura);
  const ctx = tela.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) throw new ErroFoto("Este navegador não conseguiu preparar a foto.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(origem, 0, 0, largura, altura);
  return tela;
}

async function codificar(tela: Tela, tipo: "image/webp" | "image/jpeg"): Promise<Blob | null> {
  if ("convertToBlob" in tela) {
    try {
      return await tela.convertToBlob({ type: tipo, quality: QUALIDADE });
    } catch {
      return null;
    }
  }
  return new Promise((ok) => tela.toBlob(ok, tipo, QUALIDADE));
}

/** WebP quando o navegador codifica; senão JPEG (os dois são aceitos pelo bucket). */
async function comprimir(tela: Tela, preferido: "image/webp" | "image/jpeg") {
  const webp = preferido === "image/webp" ? await codificar(tela, "image/webp") : null;
  if (webp?.type === "image/webp") return webp;
  const jpeg = await codificar(tela, "image/jpeg");
  if (!jpeg) throw new ErroFoto("Este navegador não conseguiu comprimir a foto.");
  return jpeg;
}

const diaLocal = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export async function prepararFoto(arquivo: File): Promise<FotoPreparada> {
  if (!pareceImagem(arquivo)) throw new ErroFoto("Este arquivo não parece uma foto.");
  if (arquivo.size > LIMITE_ORIGINAL) throw new ErroFoto("A foto passou de 40 MB. Tente uma versão menor.");

  const [data, bitmap] = await Promise.all([lerDataExif(arquivo), decodificar(arquivo)]);
  try {
    const principal = desenhar(bitmap, LADO_PRINCIPAL);
    // A miniatura sai da versão principal: reduzir em dois passos fica mais nítido.
    const miniatura = desenhar(principal, LADO_MINIATURA);
    const blobPrincipal = await comprimir(principal, "image/webp");
    // Mesmo formato nas duas versões.
    const blobMiniatura = await comprimir(miniatura, blobPrincipal.type === "image/webp" ? "image/webp" : "image/jpeg");
    return {
      principal: blobPrincipal,
      miniatura: blobMiniatura,
      extensao: blobPrincipal.type === "image/webp" ? "webp" : "jpg",
      largura: principal.width,
      altura: principal.height,
      exifData: data ? data.toISOString() : null,
      exifDia: data ? diaLocal(data) : null,
    };
  } finally {
    bitmap.close();
  }
}
