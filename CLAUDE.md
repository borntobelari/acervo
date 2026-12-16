@AGENTS.md

# Acervo

Web app pessoal e privado: um museu cuja única coleção é o casal. Especificação completa em `docs/ACERVO.md`.
Referência visual canônica: `prototype/acervo.html` (comparar lado a lado antes de concluir qualquer mudança visual).

## Regras que não podem regredir (docs/ACERVO.md, 5.3)

1. **Só tema claro.** Sem `prefers-color-scheme`, sem modo escuro, `color-scheme: light`.
2. **Zero verde**, em qualquer componente, estado ou gradiente (inclusive sucesso, validação e erro).
3. **Textos no feminino**, pt-BR, com "Das duas"; **sem numerais romanos**. Nome do pilar: "Acervo" (nunca "Arquivo").
4. Tokens de cor (`src/styles/tokens.css`), três fontes (Instrument Serif, Newsreader, DM Mono via `next/font`) e ornamentos: moldura dupla, marcas de corte, arco com ✦, divisor de luas, órbitas, filete duplo, carimbo.
5. Navegação: Acervo, Escritos, Desejos, À mesa e Registrar (+). Barra inferior no celular (Acervo, Escritos, +, Desejos, À mesa); barra lateral (288px) + gaveta no desktop (≥1024px).
6. **Layout por container** (`.pg` é `container-type: inline-size`): índice compacto em áreas < 760px, completo em áreas largas; peças em destaque visíveis também no celular, em fluxo abaixo do título; 20px de folga entre o rótulo e a estrela dos arcos.
7. "Lembrança aleatória" **uma única vez por tamanho de tela** (barra lateral no desktop; topo do Acervo no celular).
8. **Edição** (lápis) em peça, texto e desejo, com permissão só de quem postou; notas por autora (uma por peça). Exceção: desejo **"das duas"** (`dono_id` nulo) as duas editam, mas só quem cadastrou muda o "de quem" e **apaga**.
9. Rascunhos de Escritos visíveis só para a autora.
10. "Vivemos isso!" gera peça vinculada ao desejo (`desejo_origem_id`), com carimbo e entrada em "Vividos".
11. Acessibilidade: alvos de 44px, foco visível (`--stamp`), `aria-label` nos ícones, estado nunca só por cor, `prefers-reduced-motion`, sem `alert()`/`confirm()`.
12. Textos longos sempre quebram (`overflow-wrap: anywhere`), nunca cortar.

## Convenções do código

- Código em `src/`; alias `@/*` → `src/*`. Nomes de domínio em português (memória, escrito, desejo, tombo).
- Estilos dos componentes visuais em `src/styles/acervo.css` (`@layer components`), com os valores **efetivos** do protótipo; utilitários Tailwind para ajustes pontuais (`text-soft`, `mt-*`, `flex`...).
- Hover só dentro de `@media (hover: hover) and (pointer: fine)`.
- `cacheComponents` está ativo: páginas ficam montadas (ocultas) ao navegar. Gavetas vivem na casca (`src/components/casca/Casca.tsx`), não nas páginas.
- Não chamar `new Date()`/`Math.random()` durante a renderização prerenderizada; só em handlers ou estado do cliente.
- Supabase: `src/lib/supabase/` (servidor, navegador, proxy, `banco.types.ts` mantido à mão junto das migrações). No Next 16 o middleware é `src/proxy.ts`.
- Sessão: `obterPerfil()`/`exigirPerfil()` em `src/lib/sessao.ts` (`use cache: private`); no cliente, `usePerfil()` dentro de `<Suspense>`. Autorização de verdade é o RLS; o proxy só redireciona.
- Mutações por server actions em `src/lib/acoes/`, validadas com zod; `redirect()` fora de `try/catch`.
- Fotos: preparadas no navegador (`src/lib/imagens/preparar.ts`: EXIF só para sugerir data, HEIC via `heic-to` sob demanda, 2000px + `_thumb` 480px em WebP/JPEG sem EXIF) e enviadas direto ao bucket privado `fotos` (`enviar.ts`, `{perfil}/{ano}/{uuid}`). A server action só grava a lista final pela função `salvar_fotos_memoria` (transação: apaga as que saíram, ordem, capa, novas) e remove do Storage os arquivos que saíram. Envios que não entram numa peça são apagados ao fechar o formulário.

## Fases (docs/ACERVO.md, seção 6)

1. ✅ Base: Next.js + Tailwind + tokens + fontes + casca responsiva com dados fictícios.
2. ✅ Banco e login (Supabase, RLS, proxy).
3. Acervo: índice por ano/mês, ficha com rota interceptada.
4. ✅ Upload (compressão, HEIC, EXIF), várias fotos por peça (ordem, capa, legenda, técnica por foto) e apagar peça.
5. ✅ Escritos: dados reais, leitura em `/escritos/[tombo]` (rota interceptada como a ficha), rascunho/publicado, autora = quem está logada ("por mim" / "por {nome}"), editar e apagar texto.
6. ✅ Desejos: dados reais (`src/lib/dados/desejos.ts`, actions em `src/lib/acoes/desejos.ts`), filtros, cadastrar/editar (título, de quem, categoria, por quê, etiquetas, onde), apagar desejo no padrão "apagar" e o fluxo "Vivemos isso!" (folha `src/components/desejos/Vivemos.tsx` com `useFotos`/`CampoFotos`, data e nota; fotos em `p_fotos`, capa respeitada). Migrações `20261211120000_desejos_vivido.sql` e `20261211130000_desejos_das_duas.sql` (edição dos desejos "das duas" pelas duas; regra espelhada em `podeEditarDesejo`, `src/lib/categorias.ts`).
   **Vínculo desejo ↔ peça:** desejo `vivido` ⇔ existe peça com `desejo_origem_id` apontando para ele. Por isso **desejo vivido não se apaga** (política de delete com `status <> 'vivido'`; o formulário mostra "para desfazer, apague a peça"). A lista mostra carimbo + "ver peça"; a ficha mostra carimbo, "incorporada de um desejo" e "Desejo de origem".
   **Desfazer o "Vivemos isso!"** (proteção contra clique sem querer): apagar a peça nascida de um desejo (`desejo_origem_id`) devolve o desejo à lista, como se nunca tivesse sido vivido.
   - Banco: nova migração com gatilho `after delete on memorias` (`security definer`, `set search_path = ''`, porque quem apaga pode não ser quem criou o desejo e `vivido_em` não tem grant de update). Se `old.desejo_origem_id` não for nulo: `update desejos set status = 'desejado', vivido_em = null where id = old.desejo_origem_id and status = 'vivido'`. Mesma transação do delete; respeita o check `desejos_vivido_com_data`.
   - Status de volta: sempre `desejado` (só desejos não vividos podem ser marcados). `planejando` existe no enum mas não tem fluxo na interface (ver "Implementações futuras").
   - Quem desfaz: quem clicou, porque a peça fica em nome de quem marcou e só quem postou apaga (padrão "apagar").
   - Interface: quando a peça veio de um desejo, a pergunta do "Apagar peça" cita isso, ex.: "…e o desejo “{título}” volta para a lista, como se ainda não tivesse sido vivido."; aviso "AC-… apagada; o desejo voltou para a lista". A action chama `updateTag` das memórias **e** dos desejos. O tombo da peça apagada não volta; marcar de novo gera um AC novo.

**Padrão "apagar"** (`Apagar` em `src/components/registrar/Registro.tsx`, com pergunta, ação e aviso por tipo): link discreto no fim do formulário de edição, só para quem postou; confirmação dentro da gaveta ("Apagar" / "Manter", foco em "Manter"), sem `confirm()`; fecha o painel e avisa "AC-… apagada" / "ES-… apagado" / "DE-… apagado"; o tombo não é reaproveitado.

**Estados de dados** (`src/components/ui/Estados.tsx`): promessas do servidor lidas com `use()` ficam dentro de `<ErroCarregar>` (`catchError` do `next/error`, com "Tentar de novo") e `<Suspense fallback={<Carregando …/>}>`; nas contagens, a variante `compacto`.
7. ✅ Música tema, PWA, polimento e preparação do deploy (o deploy em si fica com a usuária).
   - **Música:** um só `<audio>` no app (`src/lib/musica-contexto.tsx`, `MusicaProvider` no layout `(app)`), criado no primeiro toque; sem autoplay. `src/components/ui/MiniPlayer.tsx`: `PlayerTema` no topo do Acervo (só aparece se o arquivo de `TEMA`, `src/lib/musica.ts`, responder como áudio), `PlayerPeca` na ficha (link de arquivo de áudio toca; outros links e falhas viram "ouvir ↗") e `TocandoAgora` na barra superior para pausar de qualquer sala. Estado sempre escrito ("tocando", "pausada"...), ✦ pulsando parado com movimento reduzido.
   - **PWA:** `src/app/manifest.ts`, ícones por `scripts/gerar-icones.mjs`, `public/sw.js` (só `/_next/static`, ícones e `offline.html`; nunca páginas, RSC, POST nem outro domínio), registrado só em produção. Arquivos públicos (sw, manifesto, ícones, áudio, robots) ficam fora do matcher do `src/proxy.ts`.
   - **Deploy:** cabeçalhos de segurança e `noindex` em `next.config.ts`; `robots.ts` bloqueia tudo; `.env.example` e README com o passo a passo da Vercel.
   - **Estados:** Acervo e ficha seguem o padrão de `Estados.tsx` (a ficha abre a gaveta na hora e carrega dentro, como a leitura); `(app)/error.tsx` e `not-found.tsx` no universo visual.

8. ✅ À mesa (restaurantes), ideia das duas, decidida em 2026-12-10. Não incorpora ao Acervo automaticamente.
   - **Onde está:** migração `20261212120000_restaurantes.sql`; dados em `src/lib/dados/restaurantes.ts`; actions em `src/lib/acoes/restaurantes.ts` (`salvarRestaurante`, `comemosAqui`, `apagarRestaurante`, `levarParaAcervo`); telas em `src/components/mesa/` (`MesaSala`, `FichaRestaurante`, `Comemos`, `Levar`, `campos.tsx` com `Estrelas`, `NotaGeral` e `CamposVisita`). O cadastro e a edição ficam no `Registro` (aba "Restaurante"); num visitado, a edição traz a visita junto.
   - **Ficha, "Comemos aqui!" e "Levar" são painéis da casca** (`painel.tipo` = `restaurante` / `comemos` / `levar`), sem URL própria; a ficha lê pelo id para mostrar sempre os dados atuais.
   - **Fotos das duas:** cada arquivo fica na pasta de quem enviou (`enviada_por`), mas as duas tiram fotos de qualquer restaurante. Ao sair, um gatilho põe os arquivos em `fotos_descartadas`, e a política "fotos: apagar descartadas" do Storage deixa qualquer uma apagar o que está na fila. As actions limpam a fila depois de remover do bucket.
   - "Comemos aqui!" acrescenta as fotos novas às que já existem (a outra pode ter posto fotos nesse meio-tempo) e mantém a capa que já havia.
   - **Sala "À mesa"**, com o mesmo rótulo na barra lateral, na barra inferior e no título da sala ("Restaurantes" não cabe no celular: cada coluna tem uns 74px em 375px). Rota `/mesa`. A barra inferior passa a ser Acervo, Escritos, +, Desejos, À mesa (`grid-template-columns: 1fr 1fr 64px 1fr 1fr`). **A regra 5 passa a incluir À mesa.** A contagem na barra lateral mostra os "a provar". Cabeçalho no padrão de Desejos, ex.: linha "roteiro ✦ à mesa", subtítulo "onde queremos comer e onde já comemos juntas.".
   - **Item "restaurante"**, tombo **RE-AAAA.NNN** (incluir `RE` no check de `tombo_contadores` e o gatilho `definir_tombo('RE')`). O Registrar (+) ganha o tipo "Restaurante". Sempre "das duas" (sem "de quem"): as duas editam e só quem cadastrou apaga (padrão "apagar", aviso "RE-… apagado").
   - **Cadastro:** nome, onde, link opcional (Maps/Instagram), tipo de cozinha (etiquetas livres), por quê/quem indicou, **faixa de preço** ($ a $$$$, informativa, fora da média) e **aceita VR** (sim / não / não sabemos; nulo = não sabemos). Faixa e VR ficam no restaurante (dá para saber antes de ir) e podem ser editadas a qualquer momento.
   - **Status:** `a_provar` / `visitado`, com `visitado_em` (check no estilo de `desejos_vivido_com_data`). A lista mostra "A provar" e, abaixo, **"Visitados"** com carimbo, como os Vividos.
   - **"Comemos aqui!"** abre uma folha (como `Vivemos.tsx`): data da visita, fotos (opcionais; mesmo pipeline de `useFotos`/`CampoFotos`, tabela `restaurante_fotos` e função `salvar_fotos_restaurante` no padrão de `salvar_fotos_memoria`), a avaliação de quem está logada e "Voltaríamos?" (sim / talvez / não). Nada muda até "Salvar", por isso não há fluxo de desfazer; tudo se corrige pelo lápis.
   - **Avaliação por autora** (`restaurante_avaliacoes`, `unique (restaurante_id, autora_id)`, cada uma edita só a sua, como `memoria_notas`): **Ambiente**, **Comida** e **Custo-benefício** ("valeu o que pagamos?"), de 1 a 5 em ✦, as três obrigatórias ao avaliar; mais prato preferido e nota em texto. A outra avalia depois, pelo lápis.
   - **Nota geral:** média das três categorias de cada autora e depois média entre as autoras que avaliaram (se só uma avaliou, vale só a dela). Exibir sempre o número escrito com uma casa e vírgula ("✦ 4,3"), nunca só estrelas; o cartão mostra também as duas vozes.
   - **Filtros:** Todos / A provar / Visitados, mais o chip "Aceita VR". Visitados ordenados pela nota geral.
   - **"Levar para o Acervo"** (opcional, só em visitados): abre o Registrar de peça preenchido (categoria `restaurante`, título = nome, local = onde, data = visita). Escolhem-se quais fotos do restaurante vão junto (copiadas no Storage, arquivos independentes) e dá para adicionar outras. Vínculo em `memorias.restaurante_origem_id` (`on delete set null`); o cartão mostra "ver peça" e a ficha mostra "do caderno À mesa". Apagar a peça não mexe no restaurante.
   - Restaurantes **não** entram na "Lembrança aleatória".
   - **Deploy:** aplicar a migração **antes** de publicar o código (a leitura das memórias já pede `restaurante_origem_id`).

9. ✅ Avisos no aparelho (push), ideia das duas, decidida em 2026-12-15. Só push (sem marca "novo" dentro do app), textos completos na tela de bloqueio.
   - **Quem recebe:** sempre e só a **outra** (quem fez nunca é avisada). Cada uma liga no próprio aparelho, pelo botão "avisos" na barra superior (em `Conta`, ao lado do "sair"), com o estado escrito: "avisos ligados" / "avisos desligados" / "avisos bloqueados" (`aria-pressed`). Só aparece em produção (precisa do service worker) e com as chaves VAPID.
   - **Onde está:** migração `20261215120000_avisos.sql` (`avisos_inscricoes`, uma linha por aparelho; funções `inscrever_aviso`, `destinos_aviso` e `descartar_inscricao`, `security definer`); textos em `src/lib/avisos/textos.ts`; envio em `src/lib/avisos/enviar.ts` (`avisarOutra`, com `web-push` dentro de `after()`: guardar nunca espera nem falha por causa do push; 404/410 descartam a inscrição); ligar/desligar em `src/lib/acoes/avisos.ts`; botão e `AbrirRestaurantePorAviso` em `src/components/casca/Avisos.tsx`; `push` e `notificationclick` em `public/sw.js`; selo monocromático `public/icones/badge-96.png` (gerado por `scripts/gerar-icones.mjs`).
   - **Eventos e textos** (`{nome}` = quem fez):
     - Peça nova (inclui "Levar para o Acervo"): "Nova peça no Acervo" / "{nome} incorporou “{título}” ao Acervo · AC-…".
     - "Vivemos isso!": "Um desejo foi vivido ✦" / "{nome} marcou “{desejo}” como vivido. A peça AC-… já está no Acervo."
     - Escrito **publicado** (ao criar publicado ou ao passar de rascunho a publicado; rascunho nunca avisa): "Um escrito novo para você" / "{nome} publicou “{título}” nos Escritos."
     - Desejo novo: das duas, "Um desejo das duas" / "{nome} anotou: “…”."; senão "Um desejo novo" / "{nome} anotou um desejo dela: “…”." ou "…um desejo seu: “…”." (visto por quem recebe).
     - Restaurante novo: "Mais um para provar" / "{nome} anotou {restaurante}, em {onde}, no À mesa."
     - Avaliação nova (no "Comemos aqui!" ou depois, pelo lápis): "{nome} avaliou {restaurante}" / "✦ 4,3 pela {nome}. Falta a sua avaliação." ou, se a outra já avaliou, "…A nota geral ficou ✦ 4,2."
     - "Comemos aqui!" sem avaliação: "{restaurante} em “Visitados”" / "{nome} marcou a visita. Que tal deixar a sua avaliação?"
     - Nota nova numa peça da outra (só ao criar a nota): "Uma nota nova" / "{nome} deixou uma nota em “{título}”."
   - **Edições e exclusões não avisam.**
   - **Vários seguidos** do mesmo tipo (peças, desejos, restaurantes) viram um aviso só com a contagem ("{nome} incorporou 3 peças ao Acervo."): mesma `tag` e o service worker soma pelo `data.n`.
   - **Ao tocar:** abre o item (`/acervo/AC-…`, `/escritos/ES-…`, `/desejos`); restaurante abre `/mesa?r={id}` e a casca abre a ficha (painel) e limpa o endereço. O service worker só aceita caminhos internos.
   - **Deploy:** aplicar a migração e criar `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT` na Vercel (`npx web-push generate-vapid-keys`). Trocar as chaves desliga os avisos de todos os aparelhos.

## Implementações futuras (ainda não decididas; não implementar sem combinar)

- **Revisitas em "À mesa"**: hoje é uma visita por restaurante. Ideia: nos visitados, um botão "Voltamos!" que soma uma visita e atualiza a data da última ("fomos 3 vezes, a última em out/2026"). Pode evoluir para uma tabela de visitas (data e fotos por visita) se fizer falta.

- **Desejo "planejando"**: o enum `status_desejo` já tem `planejando`, mas nenhuma tela usa. Seria o meio-termo entre sonhar e viver: o desejo que virou plano concreto (data marcada, ingresso comprado, viagem reservada).
  - Marcar: no formulário do desejo, um segmentado "Desejado / Planejando", como "Rascunho / Publicado" nos Escritos; dá para voltar a qualquer momento.
  - Exibir: marca escrita no cartão ("✦ planejando"), nunca só por cor; talvez um grupo próprio no topo da lista, como os rascunhos nos Escritos.
  - "Vivemos isso!" continua disponível nos dois estados.
  - Impacto no desfazer: guardar o status anterior em `marcar_vivido` (ex.: coluna `status_antes_vivido`); o gatilho de apagar a peça devolve o desejo a esse status, em vez de sempre `desejado`.
