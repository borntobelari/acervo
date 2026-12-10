# Acervo: Documento Técnico Definitivo

Guia principal para construir o app real no Claude Code. Consolida as Etapas 1, 2 e 3 e as correções feitas no protótipo.
Data de consolidação: 09/12/2026. Protótipo de referência: https://claude.ai/artifact/39tCDpwoTjy2ynYfYgL2YD

> Como usar: salve o HTML do protótipo em `prototype/acervo.html` como referência visual canônica e coloque este documento em `docs/ACERVO.md`. Peça ao Claude Code para resumir as regras da seção 5.3 em um `CLAUDE.md` na raiz.

---

## 1. Visão geral e direção de arte

### 1.1 Conceito

**Acervo** é um web app pessoal e privado, presente para a namorada (designer, estudante de museologia). É um museu cuja única coleção é o casal: um arquivo vivo da história e do que constroem juntas. O tom é **íntimo como um diário e sofisticado como um livro de arte**, com **museu como base e uma pegada mística discreta** (arcos, fases da lua, órbitas pontilhadas, estrela de pedra-chave). A estética conversa com o app de tarot que ela está fazendo, mas **não o copia**: vocabulário próprio (salas, tombo, marcas de corte, fases da lua).

Decisões fechadas:

- Linguagem museológica: nº de tombo, ficha, peça, catalogada, procedência, técnica, "futuras aquisições".
- **Apenas tema claro.** Não existe tema escuro. Não usar `prefers-color-scheme`, não usar `data-theme`. Declarar `color-scheme: light`.
- **Zero verde em qualquer lugar**, nem em sucesso, confirmação, status ou validação.
- **Todos os textos do app no feminino** e em português do Brasil. Exemplos: "Das duas", "catalogada", "incorporada", "registro dela".
- **Sem numerais romanos** em nenhuma parte da interface.
- Responsivo de verdade: celular Android (principal), tablet e desktop. No desktop, ocupar a tela com barra lateral, área principal e gaveta lateral.
- Nome do pilar: **Acervo** (nunca "Arquivo").

### 1.2 Paleta (tokens exatos)

```css
:root {
  color-scheme: light;
  --paper: #ECEEF1;                 /* papel cinza-pérola frio (fundo) */
  --ink:   #14141A;                 /* tinta, texto principal */
  --soft:  #53545E;                 /* texto secundário, metadados (≈6,5:1 sobre paper) */
  --mist:  #D8DCE1;                 /* cinza névoa, superfícies neutras */
  --ice:   #CFE3F5;                 /* azul-gelo (pastel) */
  --lav:   #D8CFEF;                 /* lavanda (pastel) */
  --rose:  #F3D9E2;                 /* rosa claro (pastel) */
  --stamp: #2B2F4A;                 /* azul-noite do carimbo e do foco */
  --glass: rgba(236, 238, 241, .78);/* vidro fosco (barras, gavetas, rótulos) */
  --line:  rgba(18, 18, 20, .18);   /* filetes e divisórias */
  --ease:   cubic-bezier(.23, 1, .32, 1);
  --drawer: cubic-bezier(.32, .72, 0, 1);
}
```

Regras de uso da cor:

- Base: `--paper`, `--ink`, `--soft` e `--line`. Pastéis (`--ice`, `--lav`, `--rose`) aparecem só como **vidro e brilho suave**: placeholders de foto (gradiente de 150°, sempre combinando dois pastéis), orbe atrás do título (gradiente radial `--ice` → `--lav` → transparente, opacidade .55, blur 30px), chip ativo (`--lav` com texto `#121214`) e o botão "+" (gradiente 135° `--ice` → `--lav`).
- Pares de gradiente dos placeholders: `[ice,lav] [rose,ice] [lav,rose] [ice,rose] [lav,ice] [rose,lav]`.
- Vidro fosco: `background: var(--glass); backdrop-filter: blur(14–24px)` em barra superior, barra inferior, gavetas e rótulos de tombo.
- Carimbo "vivemos isso": cor `--stamp`.
- Foco visível: `outline: 2px solid var(--stamp); outline-offset: 2px`.
- Proibido: verde (qualquer matiz esverdeado, inclusive em gradientes e misturas), neon, roxo saturado, brilhos artificiais.
- Contraste mínimo de 4,5:1 para texto. Nunca comunicar estado só por cor.

### 1.3 Tipografia (fontes finais)

| Papel | Fonte (Google Fonts) | Uso |
|---|---|---|
| Display | **Instrument Serif** (regular e itálico) | Títulos de página, nomes de peça, itens de lista, rótulos de navegação em itálico |
| Leitura | **Newsreader** (regular e itálico) | Corpo de texto, poemas, cartas, notas, subtítulos em itálico |
| Catálogo | **DM Mono** (regular) | Nº de tombo, datas, local, técnica, chips, botões, rótulos de ficha |

Escala e regras:

- Corpo: 17px/1.6 em Newsreader.
- Título de página (h1): Instrument Serif, peso 400, `line-height: 1`, `font-size: clamp(60px, 17cqw, 132px)` (unidade de container).
- Título de item de lista: 24px/1.1. Título de ficha: 38px. Título de leitura em Escritos: 48px.
- Mono: 12px/1.4 com `letter-spacing: .04em`. Nunca abaixo de 11px (somente o rótulo de tombo sobre a foto usa 11px).
- Navegação inferior: Instrument Serif itálico, 20px.
- Leitura de Escritos: tamanho ajustável de 16 a 26px (passo 2, padrão 19), `line-height: 1.75`, largura máxima `34ch`, `white-space: pre-line` (em produção, `pre-wrap`).
- Subtítulos (lede) em itálico Newsreader na cor `--soft`.
- Evitar rótulos em caixa-alta espaçada. Metadados usam mono em minúsculas.
- Usar aspas e apóstrofos tipográficos nos textos de interface: “ ” e ’.
- Quebra de texto: `overflow-wrap: anywhere` em títulos, `dd` e títulos de gaveta.
- Carregar fontes com `next/font` (sem Bodoni Moda, EB Garamond e IBM Plex Mono, que sobraram do tema escuro).

### 1.4 Composição, respiro e ornamentos

Respiro e ritmo:

- Padding de página: `28px 20px` no celular; `clamp(20px, 4vw, 64px)` na horizontal; `56px 64px 80px` no desktop.
- Cada página abre com: linha editorial em mono ("coleção ✦ 7 peças catalogadas", "biblioteca ✦ 3 textos", "lista ✦ futuras aquisições"), título grande, subtítulo em itálico e **filete duplo** (1px `--ink` + 1px `--line`, 5px de altura).
- Listas separadas por filetes de 1px `--line`, sem cards com sombra.
- Alvos de toque de no mínimo 44px.

Ornamentos (todos discretos, em traço fino):

- **Moldura dupla** em toda foto: borda externa 1px `--line` com padding de 8px e segunda borda interna a 3px.
- **Marcas de corte** (cantoneiras em L, 9px, cor `--soft`) nos quatro cantos externos da foto, como em chapa de catálogo (`::after` com `inset: -5px`).
- **Arco** com **estrela ✦ de pedra-chave** (12px, `--soft`, a 16px acima do topo do arco) em parte das peças: a cada três itens da galeria (`i % 3 === 1`), nas peças em destaque e na ficha. `border-radius: 999px 999px 0 0`.
- **Divisor de fases da lua** "— ☾ ✦ ☽ —" entre a ficha técnica e as notas.
- **Órbitas pontilhadas** (círculo de 440px, borda 1px pontilhada `--soft`, opacidade .55, com um segundo anel em `box-shadow`) atrás do cabeçalho de cada página, mais o orbe de vidro em pastel.
- **Rótulo de tombo** sobre a foto: mono 11px, fundo `--glass` com blur.
- **Carimbo circular** "vivemos isso": 68px, anel duplo em `--stamp`, texto mono 11px, rotação de -9°.

Movimento (sutil e com propósito):

- Entrada do título: `rise .9s` com `--ease`. Orbe: `scale(.7)` para 1.
- Gaveta no desktop: desliza da direita em .45s com `--drawer`. No celular, folha que sobe de baixo em .45s.
- Carimbo: entra com `scale(2)` e rotação, .55s `cubic-bezier(.2, 1.4, .4, 1)`.
- Botões e chips: `:active { transform: scale(.97) }`. Hover apenas em `@media (hover: hover) and (pointer: fine)`.
- `prefers-reduced-motion`: reduzir durações para `.01ms`, sem remover estados finais.

---

## 2. Arquitetura de navegação e fluxos principais

### 2.1 Navegação

**Celular e tablet (< 1024px):**

- Barra inferior fixa de vidro com quatro posições: `Acervo`, `Escritos`, botão circular `+` (Registrar) no centro, `Desejos`. Item ativo em `--ink` com traço fino embaixo. Respeitar `env(safe-area-inset-bottom)`.
- Barra superior fixa e discreta. Respeitar `env(safe-area-inset-top)`.
- O botão "Lembrança aleatória" aparece **uma vez**, no topo do Acervo.

**Desktop (≥ 1024px):**

- **Barra lateral de 288px** (vidro, fixa): nome "Acervo" em itálico 52px, contagem de peças catalogadas, grupo "salas" em itálico com Acervo, Escritos e Desejos (linha pontilhada até a contagem de dois dígitos), botões "Registrar" e "Lembrança aleatória" (**só aqui no desktop**), e o rodapé "uma coleção de duas".
- Área principal fluida.
- **Gaveta lateral** à direita (largura `min(520px, 42vw)`, altura total, vidro) para ficha, leitura e formulários. Quando aberta, a área principal ganha `margin-right` igual à largura da gaveta, sem ser coberta.
- A barra inferior some no desktop.

**Responsividade por container (importante):** a página principal é `container-type: inline-size`, e o layout reage à **largura da área**, não só da janela.

- Área < 760px: índice compacto (data, miniatura, título; sem colunas extras), Desejos em 1 coluna, galeria em 2 colunas.
- Área ≥ 760px (e viewport ≥ 1024px): índice completo em 6 colunas (data, miniatura, título + tombo + trecho da nota, categoria + local, técnica, status), Desejos em 2 colunas, galeria em 3.
- Área ≥ 900px: as peças em destaque ficam à direita do título. Abaixo disso, ficam **em fluxo, abaixo do título**, inclusive no celular.

### 2.2 Acervo

- Cabeçalho com linha editorial, título, subtítulo "uma coleção de duas, catalogada à luz de vela." e filete duplo.
- **Peças em destaque** "últimas peças catalogadas": as duas mais recentes, em arco, a segunda deslocada 40px para baixo. A estrela de pedra-chave precisa de folga: **20px** entre o rótulo e o topo dos arcos.
- Alternância **Índice | Galeria** em pílula (ativo preto com texto `--paper`).
- Chips de categoria: Todas, Show, Museu, Restaurante, Viagem, Selfie, Outros. Mono, rolagem horizontal, ativo em `--lav`.
- **Índice:** linhas ordenadas da mais recente para a mais antiga. Em produção, **agrupar por ano e mês** com cabeçalho discreto.
- **Galeria:** colunas com proporções alternadas (`4/5`, `1/1`, `3/4`, `5/4`); arcos `3/4` a cada três itens. Legenda: título em serifa e data em mono.
- **Ficha da peça** (gaveta no desktop, folha no celular):
  - Topo: "ficha x de N", `‹`, "próxima ›", ícone de editar (lápis) e "Fechar".
  - Foto grande em arco com moldura e marcas de corte; título; carimbo se a peça nasceu de um desejo.
  - Ficha técnica (dl): Nº de tombo, Data, Local, Categoria, Técnica, Procedência ("registro meu", "registro dela", "registro nosso"), Status ("catalogada" ou "incorporada de um desejo").
  - Divisor de luas e **notas de duas vozes** em itálico com filete à esquerda, assinadas "nota minha", "nota dela" ou "nota nossa". Cada autora tem no máximo uma nota por peça.
  - Música tema (opcional), com mini player.
- **Lembrança aleatória:** sorteia uma peça diferente da atual e abre a ficha. A ficha aberta por sorteio mostra "Sortear outra".
- **Música tema** (ainda **não implementada no protótipo**): opcional por memória (título, artista, link) e uma música tema global do Acervo nos ajustes. Mini player discreto no topo do Acervo e na ficha.

### 2.3 Escritos

- Índice só de texto, sem cards. Cada linha: tombo `ES-` + tipo (mono), título (serifa), "por mim, 02 mai" ou "por ela, …", primeira linha em itálico e, em área larga, "N linhas".
- **Leitura:** gaveta no desktop e tela cheia no celular. Controles `A-` e `A+`, lápis de editar e "Fechar". Mostra tombo e tipo, título, epígrafe em itálico, corpo com quebras e estrofes preservadas e rodapé "escrito por mim/ela, data".
- **Autoria dupla:** as duas escrevem e publicam (poemas, cartas, letras de música, bilhetes). Em produção, trocar "mim/ela" pelo nome de cada uma conforme quem está logada.
- **Status:** `rascunho` ou `publicado`. **Rascunho só a autora vê** (protege a surpresa até a entrega). O protótipo ainda não tem o campo.
- Formulário: título, tipo (Poema, Carta, Letra de música, Bilhete, Texto), autora, corpo com **pauta de caderno** (linhas de 32px).

### 2.4 Desejos ("Futuras aquisições")

- Filtros de pessoa: **Todos, Meus, Dela, Das duas** (relativos a quem está logada). Filtros de categoria: **Todas, Presentes e objetos, Experiências**.
- Linha do desejo: tombo `DE-`, "objeto" ou "experiência", status ("desejado" ou "vivido"), título, motivo em itálico, "meu / dela / das duas" + tags, lápis de editar e o botão pílula **"Vivemos isso!"**.
- Seção **"Vividos"** abaixo, com o carimbo e o link "ver peça".

### 2.5 Fluxo completo do "Vivemos isso!"

1. Na linha do desejo, toque em **"Vivemos isso!"**.
2. Abre uma folha **já preenchida** com título, categoria mapeada e vínculo com o desejo. As duas só informam **data, fotos (opcional) e uma nota**.
3. Mapeamento de categoria pela primeira tag: `show` → Show, `museu` → Museu, `viagem` → Viagem, `restaurante` → Restaurante. Para qualquer outra, **perguntar**; o protótipo usa "Outros".
4. Ao confirmar, o sistema cria a **memória** (`AC-` novo) com `desejo_origem_id` apontando para o desejo, e marca o desejo como `vivido` (com data).
5. O desejo ganha o **carimbo**, vai para "Vividos" e aponta para a ficha. A ficha da memória mostra o carimbo e "incorporada de um desejo".
6. Aviso (toast) de vidro: "Incorporado ao acervo: AC-2026.007". Não usar `alert()`.

No protótipo o passo 2 foi simplificado: a memória é criada de uma vez com a data de hoje. A versão real segue o fluxo acima.

### 2.6 Registrar (+) e edição

- **Registrar** abre uma folha/gaveta com seletor em pílula **Memória | Texto | Desejo**.
- Memória: foto(s)*, título*, data*, categoria*, nota. Texto: título*, tipo*, corpo*, autora. Desejo: título*, de quem* (Meu, Dela, Das duas), categoria* (Experiência, show ou lugar / Presente ou objeto).
- **Edição:** ícone de lápis na ficha da peça, na leitura de um texto e em cada desejo. Abre o mesmo formulário preenchido ("Editar" / "Salvar alterações"). **Quem postou edita e apaga o que é seu** (regra garantida no banco, ver seção 3). A outra pessoa só pode adicionar sua própria nota nas peças. Exceção: desejo **das duas** as duas editam; só quem cadastrou muda o "de quem" e apaga.

---

## 3. Modelo de dados (Supabase / Postgres)

Convenções: `uuid` como chave primária, `criado_em` e `atualizado_em` em todas as tabelas, nomes em português, enums em minúsculas sem acento.

### 3.1 Entidades e campos

`*` = obrigatório no cadastro. O resto é opcional, para registrar rápido.

**`perfis`**: `id` (= `auth.users.id`)*, `nome`*, `cor_assinatura` (opcional, só para uso interno, nunca verde).

**`memorias`** (peças do Acervo, tombo `AC-`)

| Campo | Tipo | Notas |
|---|---|---|
| `id`* | uuid | |
| `tombo`* | text único | Gerado: `AC-AAAA.NNN`, por ordem de cadastro (ano de registro) |
| `titulo`* | text | |
| `data`* | date | Pode ser aproximada |
| `data_precisao`* | enum `dia`/`mes`/`ano` | Padrão `dia` |
| `categoria`* | enum `show`/`museu`/`restaurante`/`viagem`/`selfie`/`outros` | |
| `local` | text | Lugar e cidade |
| `musica_titulo`, `musica_artista`, `musica_url` | text | Música tema opcional |
| `desejo_origem_id` | uuid único, nulo | Preenchido pelo "Vivemos isso!" |
| `criado_por`* | uuid → `perfis` | |

**`memoria_fotos`** (1 a N por memória)

| Campo | Tipo | Notas |
|---|---|---|
| `memoria_id`* | uuid | `on delete cascade` |
| `caminho`*, `caminho_miniatura`* | text | Caminhos no Storage |
| `largura`, `altura` | int | |
| `legenda` | text | |
| `ordem`* | int | |
| `capa`* | bool | Uma por memória (índice único parcial) |
| `tecnica`* | enum `celular`/`analogica`/`print`/`outra` | |
| `tecnica_obs` | text | Ex.: "luz de palco, tremida (com carinho)" |
| `exif_data` | timestamptz | Data lida do EXIF, só para sugerir |

**`memoria_notas`** (duas vozes): `memoria_id`*, `autora_id`*, `texto`*; único por (`memoria_id`, `autora_id`).

**`escritos`** (tombo `ES-`)

| Campo | Tipo | Notas |
|---|---|---|
| `id`*, `tombo`* | uuid, text único | `ES-AAAA.NNN` |
| `titulo`* | text | |
| `tipo`* | enum `poema`/`carta`/`letra`/`bilhete`/`texto` | |
| `corpo`* | text | Preserva quebras e estrofes; renderizar com `white-space: pre-wrap` |
| `epigrafe` | text | Ex.: "depois do show" |
| `data_escrita` | date | |
| `autora_id`* | uuid → `perfis` | |
| `status`* | enum `rascunho`/`publicado` | Padrão `rascunho` |
| `memoria_id` | uuid, nulo | Memória relacionada |

**`desejos`** (tombo `DE-`)

| Campo | Tipo | Notas |
|---|---|---|
| `id`*, `tombo`* | uuid, text único | `DE-AAAA.NNN` |
| `titulo`* | text | |
| `dono_id` | uuid, nulo | Nulo = **das duas**. A UI mostra "meu/dela/das duas" relativo a quem vê |
| `categoria`* | enum `objeto`/`experiencia` | |
| `tags` | text[] | show, museu, viagem, livro, teatro... |
| `por_que` | text | Uma ou duas frases |
| `link_url`, `imagem_caminho` | text | Referência |
| `quando`, `onde` | date, text | Para experiências com data prevista |
| `status`* | enum `desejado`/`planejando`/`vivido` | |
| `vivido_em` | timestamptz | |
| `criado_por`* | uuid | |

A "memória gerada" de um desejo é **derivada** (`memorias.desejo_origem_id`), sem chave estrangeira circular.

**`tombo_contadores`**: (`serie`, `ano`, `ultimo`), chave (`serie`, `ano`). Séries: `AC`, `ES`, `DE`.

### 3.2 Esboço de DDL e regras de acesso

```sql
create type categoria_memoria as enum ('show','museu','restaurante','viagem','selfie','outros');
create type precisao_data as enum ('dia','mes','ano');
create type tecnica_foto as enum ('celular','analogica','print','outra');
create type tipo_escrito as enum ('poema','carta','letra','bilhete','texto');
create type status_escrito as enum ('rascunho','publicado');
create type categoria_desejo as enum ('objeto','experiencia');
create type status_desejo as enum ('desejado','planejando','vivido');

create table tombo_contadores (
  serie text, ano int, ultimo int not null default 0, primary key (serie, ano)
);

create function proximo_tombo(p_serie text) returns text
language plpgsql security definer as $$
declare v_ano int := extract(year from now()); v_n int;
begin
  insert into tombo_contadores (serie, ano, ultimo) values (p_serie, v_ano, 1)
  on conflict (serie, ano) do update set ultimo = tombo_contadores.ultimo + 1
  returning ultimo into v_n;
  return p_serie || '-' || v_ano || '.' || lpad(v_n::text, 3, '0');
end $$;

-- memorias, memoria_fotos, memoria_notas, escritos, desejos: criar conforme a seção 3.1,
-- com default de tombo = proximo_tombo('AC' | 'ES' | 'DE').
create unique index on memoria_fotos (memoria_id) where capa;
```

Row Level Security (ligar em todas as tabelas):

- **Leitura:** qualquer usuária autenticada lê tudo, exceto `escritos` em rascunho (`status = 'publicado' or autora_id = auth.uid()`).
- **Escrita:** inserir só com `criado_por = auth.uid()` (ou `autora_id`). **Atualizar e apagar só o que é seu.** Desejos das duas (`dono_id` nulo): as duas atualizam, desde que continuem das duas; apagar segue só com quem cadastrou.
- **Notas:** cada uma insere e edita só a própria nota, mesmo em peça postada pela outra.
- **"Vivemos isso!":** função `security definer` (`marcar_vivido(desejo_id, data, nota, fotos)`) que cria a memória e atualiza o desejo numa transação. Qualquer uma das duas pode chamá-la.
- Só existem **duas contas**: cadastre as duas no painel e **desative o cadastro público**.

---

## 4. Stack recomendada e requisitos técnicos

### 4.1 Stack

- **Next.js** (App Router) + **TypeScript**.
- **Tailwind CSS** compilado (o protótipo usa o CDN apenas para prototipar) com os tokens da seção 1.2 em `tailwind.config` e em CSS variables. Usar **container queries** (`@container`), como no protótipo.
- **Supabase**: Auth (e-mail com senha ou link mágico), Postgres com RLS e Storage privado.
- **Vercel** para deploy. Variáveis: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` (somente servidor). Escolher região de banco próxima do Brasil.
- Validação com **zod**; mutações por **server actions**; `next/font` para as três fontes.
- **PWA** para instalar no Android (manifest com ícone e cores `--paper` e `--ink`, service worker simples para casca do app e fontes).
- Testes: **Playwright** nos fluxos principais.
- Verificar os limites do plano gratuito do Supabase e da Vercel (principalmente armazenamento de fotos) antes de subir o acervo completo.

### 4.2 Estrutura de pastas sugerida

```
acervo/
├─ CLAUDE.md                      # regras curtas (ver 5.3)
├─ docs/ACERVO.md                 # este documento
├─ prototype/acervo.html          # referência visual canônica
├─ supabase/
│  ├─ migrations/                 # enums, tabelas, funções, RLS
│  └─ seed.sql                    # 10 a 12 memórias, textos e desejos iniciais
├─ public/                        # ícones PWA, manifest
└─ src/
   ├─ app/
   │  ├─ (auth)/entrar/page.tsx
   │  └─ (app)/
   │     ├─ layout.tsx            # casca: barra lateral (desktop) e barra inferior (celular)
   │     ├─ acervo/page.tsx
   │     ├─ acervo/[tombo]/page.tsx   # ficha (rota paralela/interceptada vira gaveta)
   │     ├─ escritos/page.tsx e [tombo]/page.tsx
   │     ├─ desejos/page.tsx
   │     └─ registrar/            # folha ou gaveta (rota interceptada)
   ├─ components/
   │  ├─ ui/                      # Pilula, Chips, Gaveta, Folha, Toast, Carimbo
   │  ├─ ornamentos/              # Arco, MarcasDeCorte, DivisorLuas, Orbitas
   │  ├─ acervo/  escritos/  desejos/
   ├─ lib/
   │  ├─ supabase/                # clientes de servidor e navegador
   │  ├─ imagens/                 # compressão, HEIC, EXIF
   │  ├─ tombo.ts  datas.ts  categorias.ts
   └─ styles/tokens.css
```

Dica: use rotas paralelas e interceptadas para a ficha, a leitura e o registro, assim cada peça tem **URL própria e compartilhável** (`/acervo/AC-2026.004`) e continua abrindo como gaveta.

### 4.3 Autenticação

- Duas contas fixas (as duas autoras), cadastro público desativado.
- Sessão por cookie (`@supabase/ssr`), proteção por middleware, redirecionando para `/entrar`.
- Tela de entrada no mesmo universo visual (papel, filete duplo, ornamento de luas). Sem texto em verde, inclusive em mensagens de erro e sucesso.

### 4.4 Imagens: upload, compressão, HEIC e EXIF

Fluxo no navegador, antes do envio:

1. **Ler o EXIF** (por exemplo com `exifr`, que também lê HEIC) para obter `DateTimeOriginal` e **sugerir a data** da memória, sempre editável. Prints e fotos sem EXIF ficam sem sugestão.
2. **Converter HEIC/HEIF para JPEG ou WebP** no cliente (por exemplo `heic2any` ou `heic-to`), mesmo que os dois celulares sejam Android, porque fotos recebidas de iPhone são comuns.
3. **Comprimir e redimensionar**: lado maior de ~2000px para a versão principal e ~480px para a miniatura, em WebP ou JPEG (qualidade ~.82). Não ampliar fotos pequenas.
4. **Remover o EXIF/GPS** da cópia armazenada (privacidade). Guardar só `exif_data` (data).
5. Enviar para um **bucket privado** do Storage em `fotos/{perfil}/{ano}/{uuid}.webp` (+ `_thumb`), com URLs assinadas de curta duração.
6. Mostrar **progresso** e permitir **reordenar**, escolher a **capa**, preencher legenda e técnica por foto.

Tratamento visual das fotos: cor natural, sem filtro. Fotos de show escuras e tremidas entram normalmente, com a observação de técnica (ex.: "celular, luz de palco, tremida (com carinho)"). Enquanto a foto carrega, mostrar o placeholder em gradiente pastel com ✦.

### 4.5 Deploy

- Repositório no GitHub, projeto na Vercel com ambientes de preview e produção.
- Migrações via CLI do Supabase (`supabase db push`) e seed inicial.
- Domínio próprio opcional.
- Checklist: RLS ativo em todas as tabelas, cadastro público desligado, bucket privado, chave `service_role` só no servidor, PWA instalável, auditoria de acessibilidade e Lighthouse no celular.

---

## 5. Estado do protótipo e o que não pode regredir

### 5.1 O que o protótipo já faz

Arquivo único (React 18 + htm + Tailwind via CDN), só tema claro, com dados de exemplo:

- Navegação responsiva (barra inferior no celular, barra lateral + gaveta no desktop).
- Acervo com Índice/Galeria, filtros, peças em destaque, ficha com paginação, Lembrança aleatória.
- Escritos com índice, leitura com ajuste de fonte e autoria dupla ("mim/ela").
- Desejos com filtros (Todos, Meus, Dela, Das duas), "Vivemos isso!" criando uma peça no Acervo, seção "Vividos" com carimbo.
- Registrar (Memória, Texto, Desejo) e **edição** dos três tipos pelo ícone de lápis.

### 5.2 Lacunas (a construir no app real)

Persistência e login; upload real de várias fotos; EXIF e HEIC; música tema e mini player; campo `status` (rascunho/publicado) em Escritos; permissões por autora; agrupamento do índice por ano e mês; folha do "Vivemos isso!" com data, fotos e nota; nomes reais no lugar de "Eu/Ela"; tombo pelo ano de registro (o protótipo fixa 2026); página de entrada (login); remover a faixa "protótipo, dados de exemplo".

Limpeza obrigatória: remover o CSS morto do tema escuro (regras `.never-dark`), as fontes não usadas (Bodoni Moda, EB Garamond, IBM Plex Mono) e a função de alternar tema.

### 5.3 Regras que não podem regredir

1. **Só tema claro.** Sem `prefers-color-scheme`, sem modo escuro, `color-scheme: light`.
2. **Zero verde**, em qualquer componente, estado ou gradiente.
3. **Todos os textos no feminino**, em pt-BR, com "Das duas" e sem numerais romanos.
4. Tokens de cor, três fontes e ornamentos da seção 1 (moldura dupla, marcas de corte, arco com ✦, divisor de luas, órbitas, filete duplo, carimbo).
5. Navegação: Acervo, Escritos, Desejos e Registrar (+). Barra inferior no celular; barra lateral + gaveta no desktop.
6. **Layout por container**: índice compacto em áreas estreitas, completo em áreas largas; peças em destaque **visíveis também no celular**, em fluxo abaixo do título; 20px de folga entre o rótulo e a estrela dos arcos.
7. **Lembrança aleatória uma única vez por tamanho de tela** (barra lateral no desktop; topo do Acervo no celular).
8. **Edição** (lápis) em peça, texto e desejo, com permissão só de quem postou; notas por autora.
9. Rascunhos de Escritos visíveis só para a autora.
10. "Vivemos isso!" gera peça vinculada ao desejo, com carimbo e entrada em "Vividos".
11. Acessibilidade: alvos de 44px, foco visível, `aria-label` nos ícones, texto sem depender só de cor, `prefers-reduced-motion` respeitado, sem `alert()`/`confirm()`.
12. Textos longos sempre quebram corretamente (nunca cortar ou espremer a formatação).

---

## 6. Plano de implementação sugerido para o Claude Code

1. **Base:** projeto Next.js + Tailwind + tokens + fontes + casca responsiva (barras, gaveta) com dados fictícios, replicando o protótipo.
2. **Banco e login:** migrações, RLS, contas das duas, middleware.
3. **Acervo:** índice por ano/mês, galeria, filtros, ficha com rota interceptada, Lembrança aleatória.
4. **Upload:** compressão, HEIC, EXIF, várias fotos, capa, legenda, técnica.
5. **Escritos:** leitura, rascunho/publicado, autoria dupla, edição.
6. **Desejos:** filtros, edição, função `marcar_vivido` e fluxo completo do "Vivemos isso!".
7. **Música tema, PWA, polimento** (movimento, acessibilidade) e **deploy** na Vercel.

Critério de aceite: abrir no Android e no desktop, comparar lado a lado com `prototype/acervo.html` e conferir a lista da seção 5.3.

---

### Apêndice: conteúdo inicial (seed)

Meta: **12 memórias, 3 a 5 textos e 5 a 6 desejos**. Distribuição sugerida das memórias: 1 começo da história, 2 a 3 shows (CPM22, Hayley Williams e Aespa são de 2026), 2 museus ou exposições, 2 restaurantes, 1 a 2 viagens, 2 selfies ou cotidiano e 1 marco. Cada memória: título, data aproximada, local, categoria, 1 a 3 fotos, nota de 2 a 3 frases e música opcional. Textos: um poema curto como abertura, uma carta mais longa e, se houver, uma letra de música. Desejos iniciais: 5 ou 6 do usuário, deixando o espaço dela vazio para ela inaugurar os seus.
