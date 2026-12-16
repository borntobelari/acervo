/*
  Tipos do banco (supabase/migrations). Mantidos à mão, no formato do `supabase gen types`.
  Os tipos de Insert/Update refletem só as colunas que o cliente pode enviar
  (privilégios por coluna em 20261209120100_acesso.sql): tombo, autoria de sistema,
  datas de sistema, desejo_origem_id e vivido_em vêm sempre do banco.
  Ao mudar uma migração, atualize este arquivo junto.
*/

export type Json = string | number | boolean | null | { [chave: string]: Json | undefined } | Json[];

type Enums = {
  categoria_memoria: "show" | "museu" | "restaurante" | "viagem" | "selfie" | "outros";
  precisao_data: "dia" | "mes" | "ano";
  tecnica_foto: "celular" | "analogica" | "print" | "outra";
  tipo_escrito: "poema" | "carta" | "letra" | "bilhete" | "texto";
  status_escrito: "rascunho" | "publicado";
  categoria_desejo: "objeto" | "experiencia";
  status_desejo: "desejado" | "planejando" | "vivido";
  status_restaurante: "a_provar" | "visitado";
  voltaria: "sim" | "talvez" | "nao";
};

type MemoriaRow = {
  id: string;
  tombo: string;
  titulo: string;
  data: string;
  data_precisao: Enums["precisao_data"];
  categoria: Enums["categoria_memoria"];
  local: string | null;
  musica_titulo: string | null;
  musica_artista: string | null;
  musica_url: string | null;
  desejo_origem_id: string | null;
  restaurante_origem_id: string | null;
  criado_por: string;
  criado_em: string;
  atualizado_em: string;
};

export type Database = {
  __InternalSupabase: { PostgrestVersion: "12" };
  public: {
    Tables: {
      perfis: {
        Row: { id: string; nome: string; cor_assinatura: string | null; criado_em: string; atualizado_em: string };
        Insert: never;
        Update: { nome?: string; cor_assinatura?: string | null };
        Relationships: [];
      };
      desejos: {
        Row: {
          id: string;
          tombo: string;
          titulo: string;
          dono_id: string | null;
          categoria: Enums["categoria_desejo"];
          tags: string[];
          por_que: string | null;
          link_url: string | null;
          imagem_caminho: string | null;
          quando: string | null;
          onde: string | null;
          status: Enums["status_desejo"];
          vivido_em: string | null;
          criado_por: string;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          titulo: string;
          dono_id?: string | null;
          categoria: Enums["categoria_desejo"];
          tags?: string[];
          por_que?: string | null;
          link_url?: string | null;
          imagem_caminho?: string | null;
          quando?: string | null;
          onde?: string | null;
          status?: Exclude<Enums["status_desejo"], "vivido">;
          criado_por?: string;
        };
        Update: {
          titulo?: string;
          dono_id?: string | null;
          categoria?: Enums["categoria_desejo"];
          tags?: string[];
          por_que?: string | null;
          link_url?: string | null;
          imagem_caminho?: string | null;
          quando?: string | null;
          onde?: string | null;
          status?: Exclude<Enums["status_desejo"], "vivido">;
        };
        Relationships: [
          { foreignKeyName: "desejos_dono_id_fkey"; columns: ["dono_id"]; isOneToOne: false; referencedRelation: "perfis"; referencedColumns: ["id"] },
          { foreignKeyName: "desejos_criado_por_fkey"; columns: ["criado_por"]; isOneToOne: false; referencedRelation: "perfis"; referencedColumns: ["id"] },
        ];
      };
      memorias: {
        Row: MemoriaRow;
        Insert: {
          id?: string;
          titulo: string;
          data: string;
          data_precisao?: Enums["precisao_data"];
          categoria: Enums["categoria_memoria"];
          local?: string | null;
          musica_titulo?: string | null;
          musica_artista?: string | null;
          musica_url?: string | null;
          /** "Levar para o Acervo": só na criação. */
          restaurante_origem_id?: string | null;
          criado_por?: string;
        };
        Update: {
          titulo?: string;
          data?: string;
          data_precisao?: Enums["precisao_data"];
          categoria?: Enums["categoria_memoria"];
          local?: string | null;
          musica_titulo?: string | null;
          musica_artista?: string | null;
          musica_url?: string | null;
        };
        Relationships: [
          { foreignKeyName: "memorias_desejo_origem_id_fkey"; columns: ["desejo_origem_id"]; isOneToOne: true; referencedRelation: "desejos"; referencedColumns: ["id"] },
          { foreignKeyName: "memorias_criado_por_fkey"; columns: ["criado_por"]; isOneToOne: false; referencedRelation: "perfis"; referencedColumns: ["id"] },
          { foreignKeyName: "memorias_restaurante_origem_id_fkey"; columns: ["restaurante_origem_id"]; isOneToOne: false; referencedRelation: "restaurantes"; referencedColumns: ["id"] },
        ];
      };
      memoria_fotos: {
        Row: {
          id: string;
          memoria_id: string;
          caminho: string;
          caminho_miniatura: string;
          largura: number | null;
          altura: number | null;
          legenda: string | null;
          ordem: number;
          capa: boolean;
          tecnica: Enums["tecnica_foto"];
          tecnica_obs: string | null;
          exif_data: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          memoria_id: string;
          caminho: string;
          caminho_miniatura: string;
          largura?: number | null;
          altura?: number | null;
          legenda?: string | null;
          ordem?: number;
          capa?: boolean;
          tecnica?: Enums["tecnica_foto"];
          tecnica_obs?: string | null;
          exif_data?: string | null;
        };
        Update: {
          legenda?: string | null;
          ordem?: number;
          capa?: boolean;
          tecnica?: Enums["tecnica_foto"];
          tecnica_obs?: string | null;
        };
        Relationships: [
          { foreignKeyName: "memoria_fotos_memoria_id_fkey"; columns: ["memoria_id"]; isOneToOne: false; referencedRelation: "memorias"; referencedColumns: ["id"] },
        ];
      };
      memoria_notas: {
        Row: { id: string; memoria_id: string; autora_id: string; texto: string; criado_em: string; atualizado_em: string };
        Insert: { id?: string; memoria_id: string; autora_id?: string; texto: string };
        Update: { texto?: string };
        Relationships: [
          { foreignKeyName: "memoria_notas_memoria_id_fkey"; columns: ["memoria_id"]; isOneToOne: false; referencedRelation: "memorias"; referencedColumns: ["id"] },
          { foreignKeyName: "memoria_notas_autora_id_fkey"; columns: ["autora_id"]; isOneToOne: false; referencedRelation: "perfis"; referencedColumns: ["id"] },
        ];
      };
      escritos: {
        Row: {
          id: string;
          tombo: string;
          titulo: string;
          tipo: Enums["tipo_escrito"];
          corpo: string;
          epigrafe: string | null;
          data_escrita: string | null;
          autora_id: string;
          status: Enums["status_escrito"];
          memoria_id: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          titulo: string;
          tipo: Enums["tipo_escrito"];
          corpo: string;
          epigrafe?: string | null;
          data_escrita?: string | null;
          autora_id?: string;
          status?: Enums["status_escrito"];
          memoria_id?: string | null;
        };
        Update: {
          titulo?: string;
          tipo?: Enums["tipo_escrito"];
          corpo?: string;
          epigrafe?: string | null;
          data_escrita?: string | null;
          status?: Enums["status_escrito"];
          memoria_id?: string | null;
        };
        Relationships: [
          { foreignKeyName: "escritos_autora_id_fkey"; columns: ["autora_id"]; isOneToOne: false; referencedRelation: "perfis"; referencedColumns: ["id"] },
          { foreignKeyName: "escritos_memoria_id_fkey"; columns: ["memoria_id"]; isOneToOne: false; referencedRelation: "memorias"; referencedColumns: ["id"] },
        ];
      };
      restaurantes: {
        Row: {
          id: string;
          tombo: string;
          nome: string;
          onde: string | null;
          link_url: string | null;
          cozinhas: string[];
          por_que: string | null;
          faixa_preco: number | null;
          aceita_vr: boolean | null;
          status: Enums["status_restaurante"];
          visitado_em: string | null;
          voltariamos: Enums["voltaria"] | null;
          criado_por: string;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          nome: string;
          onde?: string | null;
          link_url?: string | null;
          cozinhas?: string[];
          por_que?: string | null;
          faixa_preco?: number | null;
          aceita_vr?: boolean | null;
          criado_por?: string;
        };
        Update: {
          nome?: string;
          onde?: string | null;
          link_url?: string | null;
          cozinhas?: string[];
          por_que?: string | null;
          faixa_preco?: number | null;
          aceita_vr?: boolean | null;
          status?: Enums["status_restaurante"];
          visitado_em?: string | null;
          voltariamos?: Enums["voltaria"] | null;
        };
        Relationships: [
          { foreignKeyName: "restaurantes_criado_por_fkey"; columns: ["criado_por"]; isOneToOne: false; referencedRelation: "perfis"; referencedColumns: ["id"] },
        ];
      };
      restaurante_avaliacoes: {
        Row: {
          id: string;
          restaurante_id: string;
          autora_id: string;
          ambiente: number;
          comida: number;
          custo_beneficio: number;
          prato_preferido: string | null;
          nota: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          restaurante_id: string;
          autora_id?: string;
          ambiente: number;
          comida: number;
          custo_beneficio: number;
          prato_preferido?: string | null;
          nota?: string | null;
        };
        Update: { ambiente?: number; comida?: number; custo_beneficio?: number; prato_preferido?: string | null; nota?: string | null };
        Relationships: [
          { foreignKeyName: "restaurante_avaliacoes_restaurante_id_fkey"; columns: ["restaurante_id"]; isOneToOne: false; referencedRelation: "restaurantes"; referencedColumns: ["id"] },
          { foreignKeyName: "restaurante_avaliacoes_autora_id_fkey"; columns: ["autora_id"]; isOneToOne: false; referencedRelation: "perfis"; referencedColumns: ["id"] },
        ];
      };
      restaurante_fotos: {
        Row: {
          id: string;
          restaurante_id: string;
          caminho: string;
          caminho_miniatura: string;
          largura: number | null;
          altura: number | null;
          legenda: string | null;
          ordem: number;
          capa: boolean;
          tecnica: Enums["tecnica_foto"];
          tecnica_obs: string | null;
          exif_data: string | null;
          enviada_por: string;
          criado_em: string;
          atualizado_em: string;
        };
        /** As fotos entram pela função salvar_fotos_restaurante. */
        Insert: never;
        Update: { legenda?: string | null; ordem?: number; capa?: boolean; tecnica?: Enums["tecnica_foto"]; tecnica_obs?: string | null };
        Relationships: [
          { foreignKeyName: "restaurante_fotos_restaurante_id_fkey"; columns: ["restaurante_id"]; isOneToOne: false; referencedRelation: "restaurantes"; referencedColumns: ["id"] },
        ];
      };
      fotos_descartadas: {
        Row: { caminho: string; descartada_em: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      avisos_inscricoes: {
        Row: { id: string; perfil_id: string; endpoint: string; chave_p256dh: string; chave_auth: string; criado_em: string };
        /** As inscrições entram pela função inscrever_aviso. */
        Insert: never;
        Update: never;
        Relationships: [
          { foreignKeyName: "avisos_inscricoes_perfil_id_fkey"; columns: ["perfil_id"]; isOneToOne: false; referencedRelation: "perfis"; referencedColumns: ["id"] },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      marcar_vivido: {
        Args: {
          p_desejo_id: string;
          p_data: string;
          p_nota?: string | null;
          p_fotos?: Json;
          p_categoria?: Enums["categoria_memoria"] | null;
        };
        Returns: MemoriaRow;
      };
      salvar_fotos_memoria: {
        Args: { p_memoria_id: string; p_fotos: Json };
        /** Caminhos no Storage das fotos que saíram (principal e _thumb). */
        Returns: string[];
      };
      salvar_fotos_restaurante: {
        Args: { p_restaurante_id: string; p_fotos: Json };
        /** Caminhos no Storage das fotos que saíram (já na fila fotos_descartadas). */
        Returns: string[];
      };
      inscrever_aviso: {
        Args: { p_endpoint: string; p_p256dh: string; p_auth: string };
        Returns: undefined;
      };
      /** Aparelhos da outra (quem cria algo avisa a outra, nunca a si mesma). */
      destinos_aviso: {
        Args: Record<string, never>;
        Returns: { endpoint: string; chave_p256dh: string; chave_auth: string }[];
      };
      descartar_inscricao: {
        Args: { p_endpoint: string };
        Returns: undefined;
      };
    };
    Enums: Enums;
    CompositeTypes: { [_ in never]: never };
  };
};

export type Tabela<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
export type EnumBanco<T extends keyof Database["public"]["Enums"]> = Database["public"]["Enums"][T];
