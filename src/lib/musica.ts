/*
  Música tema (docs/ACERVO.md, seção 2.2).
  - Tema global do Acervo: um arquivo de áudio em public/ (padrão /musica/tema.mp3).
    Enquanto o arquivo não existir, o mini player simplesmente não aparece.
  - Música de cada peça: título, artista e link. Se o link for um arquivo de áudio
    (.mp3, .m4a...), toca no mini player da ficha; senão, vira o link "ouvir ↗".
*/

export interface Faixa {
  /** Endereço do áudio (identifica a faixa no player). */
  src: string;
  titulo: string;
  artista?: string | null;
}

/** Tema global. Nome e arquivo podem mudar pelo ambiente sem mexer no código. */
export const TEMA: Faixa = {
  src: process.env.NEXT_PUBLIC_TEMA_ARQUIVO || "/musica/tema.mp3",
  titulo: process.env.NEXT_PUBLIC_TEMA_TITULO || "Tema do Acervo",
  artista: process.env.NEXT_PUBLIC_TEMA_ARTISTA || null,
};

const EXTENSOES_AUDIO = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|webm)$/i;

/** O link aponta direto para um arquivo de áudio (e dá para tocar aqui mesmo)? */
export function ehAudioDireto(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    return EXTENSOES_AUDIO.test(new URL(url).pathname);
  } catch {
    return false;
  }
}
