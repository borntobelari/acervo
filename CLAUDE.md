@AGENTS.md

# Acervo

Web app pessoal e privado: um museu cuja única coleção é o casal. Especificação completa em `docs/ACERVO.md`.
Referência visual canônica: `prototype/acervo.html` (comparar lado a lado antes de concluir qualquer mudança visual).

## Regras que não podem regredir (docs/ACERVO.md, 5.3)

1. **Só tema claro.** Sem `prefers-color-scheme`, sem modo escuro, `color-scheme: light`.
2. **Zero verde**, em qualquer componente, estado ou gradiente (inclusive sucesso, validação e erro).
3. **Textos no feminino**, pt-BR, com "Das duas"; **sem numerais romanos**. Nome do pilar: "Acervo" (nunca "Arquivo").
4. Tokens de cor (`src/styles/tokens.css`), três fontes (Instrument Serif, Newsreader, DM Mono via `next/font`) e ornamentos: moldura dupla, marcas de corte, arco com ✦, divisor de luas, órbitas, filete duplo, carimbo.
5. Navegação: Acervo, Escritos, Desejos e Registrar (+). Barra inferior no celular; barra lateral (288px) + gaveta no desktop (≥1024px).
6. **Layout por container** (`.pg` é `container-type: inline-size`): índice compacto em áreas < 760px, completo em áreas largas; peças em destaque visíveis também no celular, em fluxo abaixo do título; 20px de folga entre o rótulo e a estrela dos arcos.
7. "Lembrança aleatória" **uma única vez por tamanho de tela** (barra lateral no desktop; topo do Acervo no celular).
8. **Edição** (lápis) em peça, texto e desejo, com permissão só de quem postou; notas por autora (uma por peça).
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

## Fases (docs/ACERVO.md, seção 6)

1. ✅ Base: Next.js + Tailwind + tokens + fontes + casca responsiva com dados fictícios.
2. ✅ Banco e login (Supabase, RLS, proxy).
3. Acervo: índice por ano/mês, ficha com rota interceptada.
4. Upload (compressão, HEIC, EXIF).
   - Incluir **apagar peça** (adiado da Fase 3 para remover também as fotos do Storage, principal e `_thumb`): link discreto "Apagar peça" no fim do formulário de edição, só para quem postou; confirmação dentro da gaveta ("Apagar" / "Manter"), sem `confirm()`; fecha a ficha e avisa "AC-… apagada"; o tombo não é reaproveitado. Mesmo padrão depois em Escritos e Desejos.
5. Escritos (rascunho/publicado).
6. Desejos (`marcar_vivido` e fluxo completo).
7. Música tema, PWA, polimento e deploy.
