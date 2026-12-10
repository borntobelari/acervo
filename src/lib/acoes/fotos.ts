import { z } from "zod";
import { texto } from "./comum";

/*
  Fotos de uma peça nas server actions (este módulo não é "use server": só exporta ajudantes).
  Usado ao registrar/editar uma peça e no "Vivemos isso!".
*/

/** Campos de cada foto que o formulário edita (técnica por foto). */
interface CamposFoto {
  legenda: string;
  tecnica: string;
  tecnicaObs: string;
  capa: boolean;
}

/** Foto que já está na peça: só legenda, técnica, ordem e capa mudam. */
export interface EntradaFotoExistente extends CamposFoto {
  id: string;
}

/** Foto nova, já enviada ao Storage pelo navegador (src/lib/imagens). */
export interface EntradaFotoNova extends CamposFoto {
  caminho: string;
  caminhoMiniatura: string;
  largura: number;
  altura: number;
  exifData: string | null;
}

/** Mesmo limite do formulário e do banco. */
export const MAX_FOTOS = 30;

const camposFoto = {
  legenda: texto(300, "A legenda"),
  tecnica: z.enum(["celular", "analogica", "print", "outra"], { error: "Escolha a técnica da foto." }),
  tecnicaObs: texto(200, "A observação da técnica"),
  capa: z.boolean(),
};

const medida = z.int().positive().max(20000);

export const esquemaFotoNova = z.object({
  caminho: z.string().max(200),
  caminhoMiniatura: z.string().max(200),
  largura: medida,
  altura: medida,
  exifData: z.iso.datetime({ offset: true }).nullable(),
  ...camposFoto,
});

export const esquemaFoto = z.union([z.object({ id: z.uuid({ error: "Foto não encontrada." }), ...camposFoto }), esquemaFotoNova]);

export type FotoValidada = z.infer<typeof esquemaFoto>;

/**
 * Fotos novas só podem apontar para arquivos da própria pasta, no formato que o
 * navegador gera ({perfil}/{ano}/{uuid}.webp + _thumb). O RLS também confere a pasta.
 */
export function caminhosValidos(fotos: FotoValidada[], perfilId: string) {
  const principal = new RegExp(`^${perfilId}/\\d{4}/([0-9a-f-]{36})\\.(webp|jpg)$`);
  const miniatura = new RegExp(`^${perfilId}/\\d{4}/([0-9a-f-]{36})_thumb\\.(webp|jpg)$`);
  return fotos.every((f) => {
    if ("id" in f) return true;
    const a = principal.exec(f.caminho);
    const b = miniatura.exec(f.caminhoMiniatura);
    return Boolean(a && b && a[1] === b[1]);
  });
}

/** Formato das funções salvar_fotos_memoria e marcar_vivido (supabase/migrations). */
export const fotoParaBanco = (f: FotoValidada) => {
  const comum = { legenda: f.legenda, tecnica: f.tecnica, tecnica_obs: f.tecnicaObs, capa: f.capa };
  return "id" in f
    ? { id: f.id, ...comum }
    : { caminho: f.caminho, caminho_miniatura: f.caminhoMiniatura, largura: f.largura, altura: f.altura, exif_data: f.exifData, ...comum };
};
