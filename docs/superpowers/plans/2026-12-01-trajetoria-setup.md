# Trajetória: o setup 3D — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a seção Projetos da Trajetória vira as estatísticas gerais do GitHub no alto e, embaixo, um setup 3D (mesa, dois monitores e PC) cujas telas mostram, em HTML encaixado em perspectiva, o projeto rodando e as estatísticas dele; clicar numa tela aproxima a câmera. Carreira e Estatísticas saem.

**Architecture:** o modelo passa pelo pipeline com uma fatia nova (`tela_<nome>`) que mantém cada tela como malha própria. O motor (`src/motor3d/`) ganha `acompanharTela` (os 4 cantos projetados) e a homografia pura `matrizDoQuad`. A cena mora em `src/setup/` (componente `Setup` e `RigSetup`, com dois estados: `setup` e `perto`), e a ponte React em `src/scene/Setup.tsx` posiciona o HTML de cada tela com `matrix3d`, como o `Rodape` faz com o banner.

**Tech Stack:** React 19, TypeScript, Vite, three.js, gltf-transform (pipeline), `scripts/check-banner.mjs` (esbuild + `node:assert`).

**Spec:** `docs/superpowers/specs/2026-12-01-trajetoria-setup-design.md`

## Global Constraints

- `src/motor3d/` e `src/setup/` só importam `three`, os addons e (o `setup`) `~/motor3d`; nunca React nem o resto de `src/`. A seção "motor3d isolado" do `check:banner` ganha `src/setup/`.
- A cena é o traço `luz` (`ARTE` de `src/scene/Rodape.tsx`), preto e branco; só as telas passam em cor (exceção do traço).
- Tudo o que se lê ou se clica é DOM. O canvas é `role="img"` com nome.
- Enquadramento aprovado (coordenadas do original, telas olhando para +X): câmera **(1,75; 1,78; 0,78)**, alvo **(−0,25; 1,08; −0,12)**, **fov 44°**. Parallax: até 3 cm em Y e 6 cm em Z, τ = 0,3 s, só com `(pointer: fine)` e sem movimento reduzido.
- Perto: a tela ocupa ~90% do quadro, câmera na normal dela; ida e volta em ~0,8 s; seco com movimento reduzido.
- Os freios do site ao vivo continuam: só com a seção em cena; régua do site abaixo de 0,5 (`NIVEL_MINIMO`), 30 quadros ou movimento reduzido → chega pausado com a foto de `api/preview`.
- Caixa do site na tela 1: **1280 × 720** de CSS. No setup, `pointer-events: none` nas telas; perto, o site é interativo.
- Orçamento da cena: 50 calls, 250 mil triângulos. Créditos: "Gaming Setup (low-poly)", LagzDesign, CC-BY-4.0, https://sketchfab.com/3d-models/gaming-setup-low-poly-caffb0d42a594ac2b67970af07d10a5f.
- Texto de a11y passa pelo i18n (`pt.json` e `en.json`), nunca literal; `npm run check:i18n` verde.
- Interface nova (Tarefas 5): `hallmark` + `ui-ux-pro-max` antes de escrever, `impeccable` (critique/polish) depois, dentro de `.claude/rules/direcao-visual.md` (nada entra deslizando; vem da profundidade).
- Cada tarefa termina com `npm run lint`, `npm run check:banner`, `npm run check:i18n` e `npm run build` passando.

## Review Focus

1. **O foco dentro do `iframe` engole o Esc** (o teclado de um site de outro domínio não sobe para a página): perto da tela 1, voltar tem de funcionar sempre pelo botão "voltar ao setup", fora do `iframe` e na tabulação. Prova na Tarefa 4, passo 8.
2. **Sair da seção ou trocar de tela com a câmera perto**: ao voltar, a cena está no setup (o estado `perto` não sobrevive à saída). Prova na Tarefa 4, passo 8.
3. **Redimensionar a janela perto da tela**: a pose `perto` é recalculada para o novo aspecto, e a tela continua em ~90%. Prova na Tarefa 4, passo 8.
4. **Clicar de novo no meio do travelling** (ou trocar de canal): o rig muda de alvo a partir da pose em que está, sem salto e sem empilhar animações. Prova na Tarefa 3 (teste de `interpolar`) e na Tarefa 4, passo 8.
5. **`api/github` sem resposta** (sem `GITHUB_TOKEN`): a cena sobe, e as duas telas mostram o `EstadoRemoto`, sem quebrar o encaixe. Prova na Tarefa 5, passo 7.

---

### Task 1: O modelo pelo pipeline (fatia `tela`, `destino`, contrato)

**Files:**
- Modify: `scripts/banner/contrato.mjs` (`FATIAS`, `nomeValido`, `validarContrato` aceita `destino`)
- Modify: `scripts/banner-modelos.mjs` (fatia `tela_<nome>`: material próprio preto, só `POSITION` e `NORMAL`, fora da simplificação; `SAIDA` por contrato)
- Create: `scripts/banner/contratos/gaming-setup.json`
- Create: `src/setup/modelos/gaming-setup.glb` (gerado)
- Modify: `scripts/check-banner.mjs`

**Interfaces:**
- Produces: `src/setup/modelos/gaming-setup.glb` com os materiais `tela_projeto` e `tela_estatisticas` (uma primitiva de 4 vértices cada, normal ≈ +Z), sem a cadeira, frente em +Z, origem no chão no centro da caixa, `asset.extras.credito`.
- Produces: `contrato.destino?: string` (pasta do `.glb`; padrão `src/banner/modelos`).

- [ ] **Step 1: Escrever os testes que falham** em `check-banner.mjs`:
  - `nomeValido('tela_projeto')` e `nomeValido('tela_estatisticas')` são `true`; `nomeValido('tela_')` é `false`;
  - `validarContrato` do `gaming-setup.json` devolve `[]`;
  - seção `gaming-setup.glb` (lida como os `.glb` prontos de hoje): existem os materiais `tela_projeto` e `tela_estatisticas`, cada um em uma primitiva com 4 vértices; a normal de cada (produto vetorial de dois lados) tem `z > 0,9`; o total de triângulos é menor que 4.000 (sem a cadeira, ~3,7 mil); a caixa tem `min.y ≈ 0` (±1 cm).
- [ ] **Step 2: Rodar `npm run check:banner`.** O esperado é falhar: o `.glb` ainda não existe e o nome ainda não é válido.
- [ ] **Step 3: O pipeline.**
  - `nomeValido` aceita `/^tela_[a-z]+$/`.
  - Na vestimenta, uma fatia `tela_*` vira um material com esse nome, cor `[0, 0, 0, 1]`, sem textura.
  - Na limpeza de atributos, `tela_*` guarda só `POSITION` e `NORMAL`.
  - Na simplificação, `poupada` também poupa `tela_*`.
  - O `join` já separa por material, então as duas telas continuam primitivas próprias.
  - `principal` grava em `contrato.destino ?? SAIDA`, criando a pasta.
- [ ] **Step 4: O contrato** `gaming-setup.json`:
  - `tipo: "cenario"`, `origem: "assets-src/gaming-setup/scene.gltf"`, `modo: "cor"`, `destino: "src/setup/modelos"`;
  - `remover: ["Cube_Cube.001_10"]` (a cadeira; confira o nome com `node scripts/banner-modelos.mjs --nomes assets-src/gaming-setup/scene.gltf`);
  - `mapa.porMalha`: `{ "Object_18": "tela_projeto", "Object_13": "tela_estatisticas" }` (a da esquerda de quem senta é a 18, em z 0,5);
  - `ajuste.rotacao: [0, -90, 0]` (as telas, que olham para +X, passam a olhar para +Z), e `comprimento` igual à profundidade da mesa no original (o lado em x, ~1,05), para manter a escala real (o tampo a 0,88 m);
  - `credito` (ver *Global Constraints*);
  - `orcamento: { triangulos: 8000, primitivas: 12, bytes: 400000 }`.
- [ ] **Step 5: Gerar** com `npm run banner:modelos -- gaming-setup`. O esperado é `✓ gaming-setup: ~3700 triângulos`. Se a altura do tampo não der ~0,88 m, corrija o `comprimento`.
- [ ] **Step 6: Rodar `npm run check:banner`.** O esperado é tudo verde.
- [ ] **Step 7: Medir e registrar a conversão da câmera.** Os números aprovados são do original. Carregue o `.glb` no teste `spike/setup/` (troque a URL do modelo) com `?debug`, leia o centro das duas telas em `__motor.cena` e compare com o original: tela_projeto em (−0,20; 1,31; 0,50) e tela_estatisticas em (−0,27; 1,31; −0,35). Deduza a escala `s` e a translação `c` da transformação final, `p' = s · Ry(−90°) · p + c` (com Ry(−90°): `x' = −z`, `z' = x`). Converta a câmera e o alvo aprovados e anote o resultado no topo de `src/setup/enquadramento.ts` (Tarefa 3) como `POSE_APROVADA`.
- [ ] **Step 8: Commit**

```bash
git add scripts/banner scripts/banner-modelos.mjs scripts/check-banner.mjs src/setup/modelos
git commit -m "feat(setup): o Gaming Setup pelo pipeline, com as telas como malhas próprias"
```

---

### Task 2: O motor encaixa HTML numa tela (`acompanharTela`, `matrizDoQuad`)

**Files:**
- Modify: `src/motor3d/projetar.ts`
- Modify: `src/motor3d/index.ts`
- Modify: `scripts/check-banner.mjs`

**Interfaces:**
- Produces (em `projetar.ts`):

```ts
type Ponto = readonly [number, number];
/** os 4 cantos de um quad convexo na ordem cima-esquerda, cima-direita, baixo-direita, baixo-esquerda (pixels, y para baixo) */
function ordenarQuad(p: readonly Ponto[]): [Ponto, Ponto, Ponto, Ponto];
/** a homografia que leva o retângulo 0,0 → largura,altura aos cantos (na ordem acima), como `matrix3d(...)` do CSS */
function matrizDoQuad(largura: number, altura: number, cantos: readonly Ponto[]): string;
```

- Produces (em `Motor`): `acompanharTela(malha: Mesh, aoMudar: (cantos: [Ponto, Ponto, Ponto, Ponto] | null) => void): () => void`. São os 4 vértices da malha no mundo, projetados em pixels relativos ao canvas e ordenados por `ordenarQuad`; `null` com algum `w ≤ 0`. Mesmas regras do `acompanhar`: depois do desenho e do resize, só quando um canto anda mais de 0,5 px, e uma vez ao assinar.

- [ ] **Step 1: Escrever os testes que falham** (seção `projetar`):
  - `ordenarQuad([[10,0],[0,0],[0,10],[10,10]])` dá `[[0,0],[10,0],[10,10],[0,10]]`;
  - `ordenarQuad` de um trapézio girado 10° devolve o canto de menor `x + y` primeiro e segue no sentido horário;
  - `matrizDoQuad(100, 50, [[0,0],[100,0],[100,50],[0,50]])` dá a identidade (`matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)`, a menos de 1e-9);
  - com os cantos deslocados por (20, 30), só a translação muda (`m41 = 20`, `m42 = 30`);
  - num trapézio `[[0,0],[100,10],[90,60],[5,50]]`, aplicar a matriz (com divisão por `w`) a cada canto do retângulo dá o canto alvo, a menos de 1e-6.
- [ ] **Step 2: Rodar `npm run check:banner`.** O esperado é falhar: `ordenarQuad is not a function`.
- [ ] **Step 3: Implementar** `ordenarQuad` (ordenar pelo ângulo em volta do centroide e girar a lista para começar no de menor `x + y`) e `matrizDoQuad`. A homografia é a de 4 pontos: resolver o sistema 8×8, ou a forma fechada por quadrado → quad, composta com retângulo → quadrado. O resultado vai para o `matrix3d` coluna a coluna, com `m33 = 1` e a terceira linha e coluna da identidade.
- [ ] **Step 4: Rodar `npm run check:banner`.** O esperado é verde.
- [ ] **Step 5: `acompanharTela` em `index.ts`.** Os vértices vêm de `geometry.attributes.position`, levados pelo `matrixWorld` da malha e projetados como no `acompanhar` (vetores pré-alocados). **Na mesma tarefa**, resolva o adiado da revisão anterior: guarde `largura`/`altura` do canvas no `redimensionar` e use os valores guardados nos dois acompanhamentos, sem ler `clientWidth` a cada quadro. `destruir` limpa as assinaturas. No `?debug`, exponha `__motor.acompanharTela`.
- [ ] **Step 6: Rodar `npm run lint && npm run check:banner && npm run build`.** O esperado é verde.
- [ ] **Step 7: Commit**

```bash
git add src/motor3d scripts/check-banner.mjs
git commit -m "feat(motor3d): acompanharTela e a homografia que encaixa HTML num quad"
```

---

### Task 3: A cena do setup (`src/setup/`)

**Files:**
- Create: `src/setup/enquadramento.ts` (puro)
- Create: `src/setup/rig.ts` (`RigSetup`)
- Create: `src/setup/setup.ts` (componente `Setup`)
- Modify: `scripts/check-banner.mjs` (seção `enquadramento`; o "isolado" passa a ler `src/setup/` também)

**Interfaces:**
- Consumes: `Motor`, `Rig`, `Componente`, `acompanharTela` (Tarefa 2); `gaming-setup.glb` (Tarefa 1).
- Produces:

```ts
// enquadramento.ts
type V3 = readonly [number, number, number];
interface Pose { posicao: V3; alvo: V3; fov: number }
export const POSE_APROVADA: Pose;            // os números da Tarefa 1, passo 7
/** a distância ao longo de alvo→câmera que faz a caixa caber em 80% × 55% do quadro (o mais restritivo) */
export function poseSetup(aspecto: number, caixa: { min: V3; max: V3 }): Pose;
/** de frente para a tela (na normal), à distância que a faz ocupar 90% do quadro */
export function posePerto(centro: V3, normal: V3, largura: number, altura: number, aspecto: number, fov: number): Pose;
/** mistura de duas poses, t de 0 a 1 (a posição e o alvo em linha, o fov junto) */
export function interpolar(a: Pose, b: Pose, t: number): Pose;
/** retrato: o aspecto abaixo de 1 */
export const retrato = (aspecto: number) => aspecto < 1;

// rig.ts
export interface RigSetup extends Rig {
  /** `null` volta ao setup; com movimento reduzido, ou parado, é seco */
  aproximar(tela: { centro: V3; normal: V3; largura: number; altura: number } | null): void;
  readonly perto: boolean;
}
export function RigSetup(o: { reduzido: boolean; caixa: () => { min: V3; max: V3 } | null }): RigSetup;

// setup.ts
export interface Telas { projeto: Mesh; estatisticas: Mesh }
export function Setup(url: string, aoMontar: (telas: Telas) => void): Componente;
```

- [ ] **Step 1: Escrever os testes que falham** (seção `enquadramento`):
  - `poseSetup(1.4, caixa)` mantém a direção `alvo → posição` de `POSE_APROVADA` (cosseno > 0,9999);
  - com aspecto 2,0, a distância é **menor ou igual** à de 1,4, e com 1,0 é maior;
  - `posePerto` põe a posição em `centro + normal · d`, com o alvo no centro;
  - numa tela de 0,8 m de largura, fov 44 e aspecto 1,6, a largura projetada fica entre 88% e 92% do quadro;
  - `interpolar(a, b, 0)` é `a`, `interpolar(a, b, 1)` é `b`, e `interpolar(a, b, 0.5)` tem a posição no meio;
  - `retrato(0.9)` é `true` e `retrato(1)` é `false`.
- [ ] **Step 2: Rodar `npm run check:banner`.** O esperado é a seção `enquadramento` falhar com "não carregou".
- [ ] **Step 3: Implementar `enquadramento.ts`.** No retrato, `poseSetup` enquadra só a caixa da tela do projeto (o rig passa essa caixa).
- [ ] **Step 4: Rodar `npm run check:banner`.** O esperado é verde.
- [ ] **Step 5: `RigSetup`.**
  - Guarda a pose atual, a de partida e a alvo, e um `t` que anda no `atualizar` (0,8 s, curva suave de entrada e saída).
  - `aproximar` parte **da pose atual** (pode ser no meio de outro travelling: Review Focus 4).
  - `redimensionar` recalcula a pose alvo do estado atual (`setup` ou `perto`) e, parada, aplica na hora (Review Focus 3).
  - O parallax é somado à pose depois (só translação, os limites dos *Global Constraints*) e fica desligado perto.
  - `parar` leva ao alvo. O listener de `pointermove` entra no `ligar` e sai no `descartar`.
  - Seco com `reduzido` ou com `!motor.rodando()`, chamando `motor.redesenhar()`.
- [ ] **Step 6: `Setup(url, aoMontar)`.**
  - Carrega com `GLTFLoader` e `MeshoptDecoder`, como o `Cenario`.
  - Troca os materiais de cor por `materialAnime({ arte: ctx.arte !== 'nenhum', borda: '#7a8cff', ... })` (a borda do teste; ajuste no navegador).
  - Marca `tela_projeto` e `tela_estatisticas` com `excecao` e cor preta.
  - Chama `ctx.creditar(gltf.parser.json.asset.extras, gltf.scene)` e entrega as duas malhas a `aoMontar`.
- [ ] **Step 7: Rodar `npm run lint && npm run check:banner && npm run build`.** O esperado é verde, e "motor3d isolado" cobrindo `src/setup/`.
- [ ] **Step 8: Commit**

```bash
git add src/setup scripts/check-banner.mjs
git commit -m "feat(setup): a cena do setup, com o rig de dois estados"
```

---

### Task 4: A ponte React (`src/scene/Setup.tsx`) e os créditos por cena

**Files:**
- Create: `src/scene/setupCena.ts` (o único módulo do site que importa `~/setup/*`, por `import()`)
- Create: `src/scene/Setup.tsx`, `src/scene/Setup.module.css`
- Modify: `src/scene/creditos.ts` (uma lista por cena e a cena em vista)
- Modify: `src/scene/Rodape.tsx` (passa a cena `rodape`), `src/hud/Opcoes.tsx` (lê a lista da cena em vista)

**Interfaces:**
- Consumes: `Setup`, `RigSetup` (Tarefa 3); `criarMotor`, `acompanharTela`, `matrizDoQuad` (Tarefa 2).
- Produces:

```ts
// setupCena.ts
export interface CenaSetup {
  destruir(): void;
  pausar(sim: boolean): void;
  aproximar(tela: 'projeto' | 'estatisticas' | null): void;
  creditos(abertos: boolean): void;
  realcar(url: string | null): void;
}
export function montarSetup(canvas: HTMLCanvasElement, o: {
  reduzido: boolean; pausado: boolean; sinal: AbortSignal;
  aoTela(tela: 'projeto' | 'estatisticas', cantos: [Ponto, Ponto, Ponto, Ponto] | null): void;
  aoCreditar(c: Credito): void; aoApontar(url: string | null): void; aoAbrir(url: string): void;
}): Promise<CenaSetup>;

// Setup.tsx
type Estado = 'carregando' | '3d' | 'plano';
export function PalcoSetup(p: {
  ativo: boolean;
  projeto: React.ReactNode;        // o HTML da tela 1 (caixa 1280×720)
  estatisticas: React.ReactNode;   // o HTML da tela 2
  perto: 'projeto' | 'estatisticas' | null;
  aoPerto(tela: 'projeto' | 'estatisticas' | null): void;
  aoEstado?(e: Estado): void;
}): JSX.Element;

// creditos.ts
type CenaCreditos = 'rodape' | 'setup';
creditos.creditar(cena: CenaCreditos, c: Credito): void;
creditos.emVista(cena: CenaCreditos | null): void;   // quem está na tela avisa
// `ler()` devolve `lista` já filtrada pela cena em vista
```

- [ ] **Step 1: `creditos.ts`.** `estado.listas: Record<CenaCreditos, readonly Credito[]>`, mais `estado.cena`; `ler().lista` é `listas[cena] ?? []`. O `Rodape` chama `creditos.emVista('rodape')` quando `ativa` e `creditar('rodape', c)`. O `Opcoes` continua lendo `lista`, sem mudança de forma.
- [ ] **Step 2: `setupCena.ts`.** Monta `criarMotor(canvas, [Luz(NOITE), Setup(urlGlb, telas => …)], RigSetup(…), { arte: ARTE, transparente: true, … })`. Nos `aoMontar`, assina `acompanharTela` das duas malhas e repassa a `aoTela`. `aproximar(tela)` calcula o centro, a normal, a largura e a altura da malha no mundo e chama o rig.
- [ ] **Step 3: `PalcoSetup`.**
  - Um contêiner `position: relative` com a altura da área visível da `Tela`. Dentro, o canvas (`role="img"`, `a11y.setup`) e duas camadas absolutas, uma por tela.
  - Cada camada tem a caixa fixa (1280×720 a do projeto, a da tela 2 no tamanho que a Tarefa 5 definir), `transform-origin: 0 0` e o `transform` escrito **direto no estilo** a cada `aoTela` (`matrizDoQuad`), sem render do React.
  - **Estados**:
    - `carregando`: as telas escondidas, com a moldura apagada e o feixe;
    - `3d`: as telas entram da profundidade depois da opacidade 1 do motor;
    - `plano`: faixa 0 da régua do site, sem WebGL, falha na montagem ou contexto perdido, com as telas como dois quadros lado a lado (empilhados no retrato) e sem canvas.
  - Carregamento por `IntersectionObserver` a uma tela de distância, como no `Rodape`. `pausar(!ativo)`. `qualidade.suspender` como no `Rodape`.
- [ ] **Step 4: Perto.**
  - No setup, as camadas têm `pointer-events: none`, e um clique dentro do quadrilátero de uma tela (teste de ponto no polígono, nos cantos atuais) chama `aoPerto(tela)`.
  - Perto: só a camada da tela escolhida recebe ponteiro, e um clique fora dela volta (`aoPerto(null)`).
  - Esc volta quando o foco não está dentro do `iframe`.
  - Ao `ativo` virar `false`, `aoPerto(null)` seco (Review Focus 2).
- [ ] **Step 5: Créditos na cena do setup.** O mesmo padrão do `Rodape`: o switch vale com `ativo`, o rótulo junto do ponteiro, `realcar` pela linha. O `Setup` chama `creditos.emVista('setup')` quando `ativo`.
- [ ] **Step 6: Rodar `npm run lint && npm run check:banner && npm run check:i18n && npm run build`.** O esperado é verde (a chave `a11y.setup` entra nos dois dicionários).
- [ ] **Step 7: Montar provisoriamente.** Ponha o `PalcoSetup` com conteúdo de teste (dois `<div>` com borda de 1 px e um texto) no fim da `ProjectsSection` de hoje, só para conferir. A Tarefa 5 o substitui.
- [ ] **Step 8: Conferir no navegador** (`/#journey/projects`, 1440×900 e 1280×800):
  1. a borda de 1 px dos dois `<div>` bate com as bordas das telas, inclusive no parallax;
  2. clicar numa tela aproxima e Esc volta; clicar de novo no meio do travelling muda de alvo sem salto (Review Focus 4);
  3. perto, redimensionar mantém a tela em ~90% (Review Focus 3);
  4. perto, trocar para outra tela e voltar à Trajetória: a cena está no setup (Review Focus 2);
  5. com um `iframe` de teste na tela 1 e o foco dentro dele, o botão de voltar (Tarefa 5 o desenha; aqui um `<button>` provisório) funciona pela tabulação (Review Focus 1);
  6. com `portfolio.qualidade = 0`, o layout plano;
  7. créditos: o menu mostra só o "Gaming Setup" na Trajetória e só os do deserto na Identidade.
  Registre no ledger que Safari e Firefox não foram conferidos (clique e rolagem do `iframe` em `matrix3d`), para o Lucas.
- [ ] **Step 9: Commit**

```bash
git add src/scene src/hud/Opcoes.tsx src/content src/sections/projects/ProjectsSection.tsx
git commit -m "feat(setup): a ponte React encaixa o HTML nas telas e aproxima no clique"
```

---

### Task 5: A seção Projetos nova (gerais, tela 1, tela 2, controles)

**Files:**
- Rewrite: `src/sections/projects/ProjectsSection.tsx`, `ProjectsSection.module.css`
- Modify: `src/sections/projects/Projeto.tsx` (a `Sessao` vira `TelaProjeto`: caixa 1280×720, sem abas; saem `Gaveta`, `GavetaMolde` e as abas)
- Create: `src/sections/projects/TelaEstatisticas.tsx` (+ `.module.css`)
- Create: `src/sections/projects/Gerais.tsx` (+ `.module.css`), com o `Cartaz` e a ficha de `GithubSection.tsx`
- Move: `src/sections/github/CeuDoAno.tsx` → `src/sections/projects/CeuDoAno.tsx`
- Modify: `src/content/pt.json`, `src/content/en.json`, `src/content/types.ts`

**Interfaces:**
- Consumes: `PalcoSetup` (Tarefa 4); `useRemoto('api/atividade')` e `useRemoto('api/github?repos=…')`.
- Produces: a seção com as gerais no alto, o `PalcoSetup` com `projeto={<TelaProjeto …/>}` e `estatisticas={<TelaEstatisticas repo=… />}`, e os controles.

- [ ] **Step 1: Direção.** Chame `hallmark` + `ui-ux-pro-max` para a tela 2 e os controles, com a direção visual do projeto como contrato:
  - mono IBM Plex, linhas de 1 px, `--tx-*`/`--linha-*`, chanfros;
  - a tela 2 desenhada **para ler no setup**: na caixa dela, a escala efetiva fica em ~0,45×, então a letra precisa render ≥ 11 px efetivos (corpo de ~26 px na caixa de 1280×720, ou uma caixa menor, de 640×360, com 13 px; decida e anote).
- [ ] **Step 2: `Gerais`.** O cartaz dos commits (que se enche ao contar), o `CeuDoAno` e a ficha (contribuições, dias com código, maior sequência, dia mais cheio, repositórios com commits, desde), sem linguagens. Os estados de dado remoto são os de hoje (`EstadoRemoto`).
- [ ] **Step 3: `TelaProjeto`.** O `iframe` com a caixa 1280×720 (sem `--zoom`), a foto pausada, o feixe de carregando e os três freios de hoje. A barra de estado da `Sessao` vai para os controles.
- [ ] **Step 4: `TelaEstatisticas`.** Nome, descrição, as linguagens do projeto (`Linguagens`), `commits` (total) com a régua das `datasRecentes` (`CodigoDeBarras`), estrelas e forks (`Dados`), tópicos, criado e atualizado, e os links. Texto de verdade, `aria-label` com o nome.
- [ ] **Step 5: Controles** (fora das telas, embaixo do palco):
  - ◀ ▶ (os `.passo`, `disabled` nas pontas, sem ◀ ▶ com um canal só) e a posição "2/2";
  - a lista dos canais como botões `aria-pressed`;
  - "ver de perto" (um por tela) e "voltar ao setup", sempre na tabulação;
  - a barra do site (rodando ao vivo / pausado, o endereço, pausar);
  - ←/→ com `useArrowKeys` enquanto a seção está ativa;
  - a troca anunciada num `aria-live="polite"` com o nome do projeto.

  Chaves novas em `projetos.*` e `a11y.*`, nos dois dicionários.
- [ ] **Step 6: Retrato.** Com o aspecto abaixo de 1, a tela 2 sai do `PalcoSetup` e é renderizada logo abaixo, plana. A cena enquadra só o monitor do projeto (Tarefa 3).
- [ ] **Step 7: Conferir no navegador.**
  - 1440×900, 1280×800 e 390×844;
  - os dois canais (`kittens`, `financeiro`) por clique, setas e lista;
  - de perto, o site rola e clica;
  - sem `GITHUB_TOKEN`, as telas mostram o `EstadoRemoto` e a cena sobe (Review Focus 5);
  - leitor de tela: o VoiceOver lê as gerais, as duas telas e os controles sem o canvas.

  Depois, `impeccable` (critique e polish) na seção.
- [ ] **Step 8: Rodar `npm run lint && npm run check:banner && npm run check:i18n && npm run build`.** O esperado é verde.
- [ ] **Step 9: Commit**

```bash
git add src/sections/projects src/content
git commit -m "feat(projetos): estatísticas gerais e o setup com o projeto rodando e as estatísticas dele"
```

---

### Task 6: O que sai (Carreira, Estatísticas, linguagens, gavetas)

**Files:**
- Delete: `src/sections/journey/`, `src/sections/github/`
- Modify: `src/App.tsx` (`MONTAR` sem `experiencia` e `github`), `src/content/types.ts` (`SectionKey`, `Experiencia`, e os tipos só deles), `src/content/shared.json` (`secoes`, `telas.trajetoria.partes = ["projetos"]`, `projetos.outros` sai), `src/content/pt.json` e `en.json` (chaves de `experiencia`, `github` e `nav`), `src/scene/scenePlan.ts` (`CEUS` das duas)
- Modify: `api/atividade.ts` (sem `linguagens` nem Iconify), `src/data/types.ts` (`Atividade.linguagens` sai)
- Modify: `src/content/assets.ts` (as marcas da Carreira saem de `LOGOS`, se só ela as usa; a ClinPlaY, por exemplo)

- [ ] **Step 1: Apagar e ajustar** a lista acima. Para cada símbolo apagado, rode `grep -rn` para achar quem ainda importa.
- [ ] **Step 2: Rodar `npm run lint && npm run check:i18n && npm run check:banner && npm run build`.** O esperado é verde.
- [ ] **Step 3: Conferir no navegador.**
  - o cabeçalho da Trajetória mostra só "Projetos pessoais";
  - `#journey/experience` e `#journey/github` caem na tela certa, sem erro;
  - o céu da Trajetória tem uma figura só.
- [ ] **Step 4: Commit**

```bash
git add -A src api
git commit -m "refactor(trajetoria): saem a Carreira, as Estatísticas antigas e as linguagens gerais"
```

---

### Task 7: Documentação

**Files:**
- Create: `.claude/rules/setup.md` (`paths: ["src/setup/**", "src/scene/Setup*", "src/scene/setupCena.ts", "src/sections/projects/**"]`)
- Modify: `.claude/rules/secoes.md` (Projetos reescrita; Carreira e GitHub viram uma linha de história), `navegacao.md`, `entradas.md` (o gesto da Carreira sai), `acessibilidade.md`, `cena.md` (as figuras da Trajetória), `motor3d.md` (`acompanharTela`, `matrizDoQuad`), `banner.md` (a fatia `tela`, o `destino`), `arquitetura.md` (`src/setup/`; `sections` passa a conhecer `scene/Setup`), `pendencias.md`, `CLAUDE.md` (índice)

- [ ] **Step 1: `setup.md`**: o modelo e o crédito, o contrato (a cadeira, as telas), a `POSE_APROVADA` e de onde veio, o rig (estados, perto, retrato), o encaixe (`matrizDoQuad`, `pointer-events`), os estados (carregando, 3d, plano), os freios, os créditos por cena e o que não foi conferido (Safari/Firefox).
- [ ] **Step 2: Os outros arquivos**, como na lista.
- [ ] **Step 3: Commit**

```bash
git add .claude/rules CLAUDE.md
git commit -m "docs: o setup da Trajetória"
```
