# Acervo

Uma coleção de duas: memórias catalogadas, escritos e futuras aquisições.

- Especificação: [docs/ACERVO.md](docs/ACERVO.md)
- Referência visual: [prototype/acervo.html](prototype/acervo.html)
- Regras para agentes: [CLAUDE.md](CLAUDE.md)

## Desenvolvimento

```bash
npm install
cp .env.example .env.local   # preencher com os dados do Supabase
npm run dev      # http://localhost:3000 (sem sessão, leva a /entrar)
npm run build
npm run lint
```

Stack: Next.js 16 (App Router, Cache Components, proxy), React 19, Tailwind CSS 4, TypeScript, Supabase (`@supabase/ssr`), zod.
Estado atual: Fase 7 (música tema, PWA, polimento e preparação para o deploy). Todas as salas leem o Supabase.

## Música tema

- **Tema do Acervo:** coloque o arquivo em `public/musica/tema.mp3` (ou aponte outro caminho em `NEXT_PUBLIC_TEMA_ARQUIVO`)
  e, se quiser, `NEXT_PUBLIC_TEMA_TITULO` / `NEXT_PUBLIC_TEMA_ARTISTA`. Sem o arquivo, o mini player não aparece.
  Atenção: tudo em `public/` é acessível sem login (o arquivo de áudio é público para quem tiver o endereço).
- **Música de cada peça:** no formulário da memória (título, artista, link). Link direto para um arquivo de áudio
  (`.mp3`, `.m4a`, `.ogg`...) toca na ficha; outros links (Spotify, YouTube) abrem em outra aba.
- Nada toca sozinho. Um só player para o app: a música continua ao trocar de sala e pode ser pausada pela barra de cima.

## PWA

- Manifesto em `src/app/manifest.ts` (nome "Acervo", `standalone`, cores `--paper`), ícones em `public/icones/`
  e `src/app/apple-icon.png`, gerados por `node scripts/gerar-icones.mjs` a partir do desenho de `src/app/icon.svg`.
- Service worker `public/sw.js`, registrado só em produção: guarda apenas `/_next/static` (JS, CSS e fontes com hash),
  ícones e `public/offline.html`. Páginas, RSC, server actions e tudo do Supabase passam direto pela rede.
  Ao mudar o `sw.js`, troque a constante `VERSAO`.
- Para testar a instalação localmente: `npm run build && npm start` (o service worker não roda no `next dev`).

## Avisos (push)

- Quem cria algo avisa a outra no celular: peça nova, "Vivemos isso!", escrito publicado (rascunho nunca),
  desejo novo, restaurante novo, "Comemos aqui!"/avaliação nova e nota nova numa peça. Edições não avisam.
- Cada uma liga no próprio aparelho, pelo botão "avisos" na barra de cima (ao lado do "sair").
  Precisa do app instalado (Android: Chrome; iPhone: iOS 16.4+ e adicionado à tela de início).
- Chaves: `npx web-push generate-vapid-keys` uma vez; a pública em `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, a privada em
  `VAPID_PRIVATE_KEY` e um contato em `VAPID_SUBJECT` (`mailto:...` ou o endereço do app). Trocar as chaves depois
  desliga os avisos dos aparelhos: cada uma liga de novo.
- O envio sai das server actions depois da resposta (`after`), por `src/lib/avisos/enviar.ts`; os textos ficam em
  `src/lib/avisos/textos.ts`. O botão só aparece em produção (`npm run build && npm start`).

## Deploy (Vercel)

1. Importe o repositório na Vercel (framework Next.js, comandos padrão).
2. **Environment Variables** (Production e Preview): `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   `SUPABASE_SERVICE_ROLE_KEY` só se algum script de servidor precisar (o app não usa). Avisos: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`,
   `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT` (ver "Avisos"). Opcionais: `NEXT_PUBLIC_TEMA_*`.
3. Região das funções perto do banco (ex.: `gru1`, São Paulo) em Project Settings → Functions.
4. No Supabase, **Authentication → URL Configuration**: `Site URL` com o domínio da Vercel (e os domínios de preview em "Redirect URLs", se usar).
5. Checklist (docs/ACERVO.md, 4.5): RLS em todas as tabelas, cadastro público desligado, bucket `fotos` privado,
   `service_role` só no servidor, PWA instalável (Chrome DevTools → Application → Manifest) e Lighthouse no celular.

`next.config.ts` já envia cabeçalhos de segurança (sem iframe de fora, `nosniff`, `noindex`), libera o host do
Supabase para `next/image` e serve o `sw.js` sem cache.

## Supabase

1. Crie o projeto (região perto do Brasil, ex.: São Paulo) e copie URL e chave `anon` para o `.env.local`.
2. Aplique as migrações de `supabase/migrations/` (em ordem):
   - com a CLI: `npx supabase login`, `npx supabase link --project-ref <ref>` e `npx supabase db push`;
   - ou cole cada arquivo no SQL Editor do painel.
3. **Authentication → Sign In / Providers**: desative "Allow new users to sign up" (cadastro público).
4. **Authentication → Users → Add user**: crie as duas contas (e-mail e senha, "Auto Confirm User").
   O perfil é criado sozinho; para definir o nome, rode no SQL Editor:
   `update perfis set nome = 'Nome' where id = '<uuid da conta>';`

O que o banco garante (RLS + privilégios por coluna): só usuárias autenticadas leem; cada uma edita e apaga
só o que é seu; notas são por autora (uma por peça); rascunhos de Escritos só a autora vê; tombo `AC-`/`ES-`/`DE-`
é sempre gerado pelo banco; "vivido" só pela função `marcar_vivido`; fotos no bucket privado `fotos`, cada uma na própria pasta.
