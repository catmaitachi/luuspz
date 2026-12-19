# Estatísticas do GitHub em SVG — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `luuspz.dev/api/estatisticas` devolve um SVG com o cartaz dos commits e o céu do ano, para o README do perfil.

**Architecture:** a conta da `api/atividade` vira função pura (`api/_agregar.ts`), usada por ela e pela nova `api/estatisticas.ts`. O SVG sai de uma função pura (`api/_svg.ts`) que recebe `Atividade`, tema e idioma, com a IBM Plex Mono recortada e embutida em base64 (`api/_fonte.ts`, gerado). O README usa `<picture>` para o tema.

**Tech Stack:** TypeScript, funções Node da Vercel (`IncomingMessage`/`ServerResponse`), esbuild nos `check:*`, fonttools (`pyftsubset`) só para gerar a fonte.

**Spec:** `docs/superpowers/specs/2026-12-19-estatisticas-svg-design.md`

## Global Constraints

- Branch `feat/estatisticas-svg`, a partir da `main` (worktree `.claude/worktrees/estatisticas`).
- Sem dependência nova no `package.json`.
- A conta é sempre a do token (`viewer`); os únicos parâmetros aceitos são `tema` (`claro`|`escuro`, padrão `escuro`) e `lang` (`pt`|`en`, padrão `pt`). Qualquer outro valor cai no padrão.
- Sem `<script>`, sem `on*=`, sem recurso externo no SVG; animação só em CSS (`@keyframes`).
- Paleta monocromática do site (ver `.claude/rules/direcao-visual.md`); escuro: fundo `#0a0a0a`, texto claro; claro: fundo branco, texto `#0a0a0a`.
- Textos copiados de `src/content/{pt,en}.json → github` (`commits`, `rotulos.*`, `dias`).
- SVG final com menos de 100 KB.
- `api/` só importa de `src/data/` (o tipo), como diz `arquitetura.md`.

## Review Focus

- `?tema=` ou `?lang=` com valor estranho, maiúsculo ou repetido → padrão, nunca erro.
- GitHub fora do ar, `GITHUB_TOKEN` ausente ou resposta sem `viewer` → SVG reserva com 200, cache curto.
- Ano com a semana atual pela metade (`dias.length` não múltiplo de 7) → o céu não desenha dia a mais nem quebra.
- Números de 5+ dígitos (`12345` commits) → formatados (`12.345` / `12,345`) e dentro da caixa.
- Ano sem nenhuma contribuição (`max = 0`) → sem `NaN` no SVG.

---

### Task 1: A conta como função pura

**Files:**
- Create: `api/_agregar.ts`
- Modify: `api/atividade.ts` (o laço e o objeto `dados` saem para `agregar`)
- Create: `scripts/check-estatisticas.mjs` (no padrão de `scripts/check-sobre.mjs`: esbuild + `secao`)
- Modify: `package.json` (`"check:estatisticas": "node scripts/check-estatisticas.mjs"`)

**Interfaces:**
- Produces: `export interface Viewer` (a forma de `data.viewer` hoje em `atividade.ts`); `export function agregar(v: Viewer): Atividade`; `export const CONSULTA: string`; `export async function buscarViewer(token: string): Promise<Viewer>` (lança `Error('github:<status>')`, `'github:vazio'`).

- [ ] **Step 1:** `npm ci` no worktree. Esperado: termina sem erro.
- [ ] **Step 2: testes que falham**, seção `agregar` em `check-estatisticas.mjs`, com um `Viewer` de exemplo montado no teste:
  - `dias [[d1,0],[d2,3],[d3,5],[d4,0],[d5,1]]` → `diasAtivos === 3`, `maiorSequencia === 2`, `pico` `{ data: d3, contribuicoes: 5 }`;
  - ano vazio (tudo 0) → `maiorSequencia === 0`, `pico.contribuicoes === 0`, `diasAtivos === 0`;
  - `desde` é o ano de `createdAt` (`'2019-05-01T…'` → `'2019'`).
- [ ] **Step 3:** `npm run check:estatisticas` → FAIL (módulo não existe).
- [ ] **Step 4:** implementar `_agregar.ts` movendo a conta e a consulta; `atividade.ts` passa a ser `buscarViewer` + `agregar` + `json(res, dados, 3600)`.
- [ ] **Step 5:** `npm run check:estatisticas && npm run lint` → PASS.
- [ ] **Step 6:** commit `refactor(api): a conta da atividade vira função pura`.

### Task 2: A fonte recortada

**Files:**
- Create: `scripts/estatisticas-fonte.sh` (uma vez; documenta como refazer)
- Create: `api/_fonte.ts` (gerado: `export const PLEX_MONO_400 = '<base64 woff2>'`, idem `_300` se usado)

**Interfaces:**
- Produces: `PLEX_MONO_400: string` (base64 de woff2).

- [ ] **Step 1:** o script baixa a IBM Plex Mono 400 (e 300) do repositório oficial `IBM/plex` para `assets-src/plex/` (fora do git) e roda `pyftsubset --flavor=woff2 --text="<glifos>"`, com os glifos = dígitos, `.,·%` e todas as letras dos textos pt/en de `github`. `fonttools`/`brotli` por `pip install --user`, fora do projeto.
- [ ] **Step 2:** rodar. Esperado: `api/_fonte.ts` com menos de 30 KB.
- [ ] **Step 3:** commit `feat(api): Plex Mono recortada para o SVG`.

### Task 3: O desenho

**Files:**
- Create: `api/_svg.ts`
- Modify: `scripts/check-estatisticas.mjs` (seção `svg`)

**Interfaces:**
- Consumes: `Atividade` (`src/data/types.ts`), `PLEX_MONO_400`.
- Produces: `type Tema = 'claro' | 'escuro'`; `type Lang = 'pt' | 'en'`; `export function desenhar(d: Atividade, tema: Tema, lang: Lang): string`; `export function reserva(tema: Tema, lang: Lang): string`.

- [ ] **Step 1: testes que falham**, seção `svg`:
  - começa com `<svg`, tem `viewBox` e `@font-face`;
  - não contém `<script`, `on[a-z]+=`, `href="http`, `NaN`, `undefined`;
  - o número de `<circle` do céu é `dias.length`, com `dias.length = 367` (semana pela metade);
  - `commits: 12345` → contém `12.345` em pt e `12,345` em en;
  - ano vazio → passa nas mesmas checagens;
  - `tema` escuro contém `#0a0a0a` no fundo; claro, fundo branco;
  - `Buffer.byteLength(svg) < 100_000`;
  - `reserva()` passa nas mesmas checagens e traz o rótulo de commits.
- [ ] **Step 2:** `npm run check:estatisticas` → FAIL.
- [ ] **Step 3:** implementar. Composição de `GithubSection.tsx` (cartaz: o número grande de commits e a ficha de 6 linhas `rotulos.*`) e `CeuDoAno.tsx` (53 × 7, raio e brilho pela raiz de `n / max`). O céu acende da esquerda para a direita com `@keyframes` e `animation-delay` por semana. Textos de `github` copiados num objeto `TEXTOS` por idioma.
- [ ] **Step 4:** `npm run check:estatisticas && npm run lint` → PASS.
- [ ] **Step 5:** gerar `scratchpad/estatisticas-{claro,escuro}.svg` com dados de exemplo, abrir num navegador e comparar com a seção do site (`impeccable` na revisão visual).
- [ ] **Step 6:** commit `feat(api): o SVG das estatísticas`.

### Task 4: O endpoint

**Files:**
- Create: `api/estatisticas.ts`
- Modify: `scripts/check-estatisticas.mjs` (seção `opcoes`)

**Interfaces:**
- Consumes: `buscarViewer`, `agregar`, `desenhar`, `reserva`, `ambiente`, `metodoInvalido` (`api/_resposta.ts`).
- Produces: `export function opcoes(url: string | undefined): { tema: Tema; lang: Lang }`; `export default handler`.

- [ ] **Step 1: testes que falham**, seção `opcoes`: `'/api/estatisticas'` → `{ escuro, pt }`; `'?tema=claro&lang=en'` → `{ claro, en }`; `'?tema=CLARO&lang=xx&usuario=x'` → `{ escuro, pt }`; `'?tema=claro&tema=escuro'` → o primeiro.
- [ ] **Step 2:** `npm run check:estatisticas` → FAIL.
- [ ] **Step 3:** implementar. Sucesso: `content-type: image/svg+xml; charset=utf-8`, `cache-control: public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=604800`. Falha (token ausente, rede, `github:*`): `reserva()` com 200 e `cache-control: public, max-age=300, s-maxage=300`.
- [ ] **Step 4:** `npm run check:estatisticas && npm run lint && npm run build` → PASS.
- [ ] **Step 5:** commit `feat(api): /api/estatisticas devolve o SVG`.

### Task 5: No ar e no README

**Files:**
- Modify: `Catmaitachi/README.md`, `Catmaitachi/README.en.md` (depois do seletor de idioma)
- Modify: `.claude/rules/dados.md` (linha da tabela de funções para `api/estatisticas.ts`)

- [ ] **Step 1:** atualizar `dados.md`; commit `docs: api/estatisticas`.
- [ ] **Step 2:** **perguntar ao Lucas** antes de enviar a branch e de mesclar na `main` (a `main` é o que a Vercel publica).
- [ ] **Step 3:** com o endpoint no ar: `curl -sI "https://luuspz.dev/api/estatisticas?tema=claro"` → `200`, `image/svg+xml`, o `cache-control` da Task 4.
- [ ] **Step 4:** no README, `<picture>` com `<source media="(prefers-color-scheme: dark)" srcset="https://luuspz.dev/api/estatisticas?tema=escuro">` e `<img src="https://luuspz.dev/api/estatisticas?tema=claro" width="100%" alt="…">`; no `README.en.md`, os mesmos com `&lang=en`.
- [ ] **Step 5:** enviar para a branch `readme-luuspz` e conferir no GitHub nos temas claro e escuro e no celular: imagem visível, fonte Plex (não a reserva), números dentro da caixa.
