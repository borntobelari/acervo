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
Estado atual: Fase 2 (banco, RLS e login). As salas ainda usam dados fictícios em memória; a leitura do banco entra na Fase 3.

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
