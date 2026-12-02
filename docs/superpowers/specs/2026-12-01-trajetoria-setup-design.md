# Trajetória: o setup 3D — desenho

Projeto 2 da reformulação da Trajetória (1. motor genérico, feito → **2. o setup** → 3. Formação +
Pesquisas). Depende do motor de `src/motor3d/` (`2026-12-01-motor3d-generico-design.md`).

## Por quê

A Trajetória vira duas seções: esta, que mostra os projetos pessoais e o trabalho no GitHub, e a
de Formação + Pesquisas (projeto 3). O Lucas quer um **setup 3D**, uma mesa com dois monitores e um PC:
num monitor o **projeto rodando**, no outro **as estatísticas daquele projeto**, e acima da cena **as
estatísticas gerais** do GitHub. A reformulação visual é grande: o que ele não pediu na Trajetória sai.

Começou como uma TV de tubo e virou o setup em 01/12/2026, depois de um teste descartável
(`spike/setup/`, fora do git) com o "Gaming Setup (low-poly)" no traço `luz` sobre o céu do site.

## Objetivos

- Uma seção, **Projetos**, com as **estatísticas gerais** em HTML no alto e, embaixo, **o setup 3D**.
- **Canais**: cada projeto em destaque é um canal. Trocar de canal troca as duas telas juntas.
- **Tela 1**: o site do projeto rodando (o `iframe` ao vivo de hoje, com a foto quando pausado).
- **Tela 2**: as estatísticas daquele projeto, em HTML.
- O HTML das telas é **encaixado em perspectiva** na malha de cada tela (4 cantos), clicável e
  legível pelo leitor de tela.
- **Carreira, Estatísticas e Projetos de hoje saem**, menos o que for reaproveitado aqui.

## Não objetivos

- Formação e Pesquisas (projeto 3).
- O segundo modelo (`modern_gaming_setup_ultimate_desk_pc_accessories.zip`, 46 MB de malha): "entra em
  detalhes futuros".
- Compartilhar o renderer com o rodapé da Identidade: cada tela com o seu canvas (decisão do motor).

## Anti-objetivos (falha mesmo funcionando)

- O texto das telas ilegível: se o ângulo ou o tamanho não deixam ler, o HTML sai da tela (ver *O
  celular*), e não fica minúsculo.
- O site do projeto sem rodar numa máquina boa, ou rodando numa fraca (os freios de hoje valem).
- Conteúdo que só existe no canvas: tudo o que se lê ou se clica é DOM.
- Cor fora das telas: a cena é o traço `luz`, preto e branco. Dentro da tela 1 o site é identidade de
  terceiro (a regra das capas).

## Abordagens (o encaixe do HTML nas telas)

| | Como | Troca | Decisão |
|---|---|---|---|
| 1. Retângulo de frente | as telas viradas para a câmera, e o `acompanhar` de hoje (caixa) | já existe; mas o setup fica chapado, e uma tela em ângulo não bate com o retângulo | recusada |
| **2. Perspectiva pelos 4 cantos** | o motor dá os 4 cantos da malha da tela, e o HTML ganha um `matrix3d` (homografia) | uma conta pura a mais no núcleo; texto em ângulo lê um pouco pior | **escolhida pelo Lucas** |
| 3. HTML como textura | pintar o HTML dentro do WebGL | um site de outro domínio no `iframe` não pode ser lido (CORS): mata o "projeto rodando" | descartada |

## O desenho

### O modelo

`Gaming Setup (low-poly)`, de LagzDesign, **CC-BY 4.0**
(https://sketchfab.com/3d-models/gaming-setup-low-poly-caffb0d42a594ac2b67970af07d10a5f). Original em
`assets-src/gaming-setup/` (fora do git). 5.467 triângulos e 13 materiais. As duas telas são quads de
4 vértices com o material `screen` (nós `Cylinder_3` e `Cylinder.001_5`). **As telas olham para +X**
no original: quem senta fica em +X.

O contrato (`scripts/banner/contratos/gaming-setup.json`) faz:

- **`remover`: a cadeira** (nó `Cube_Cube.001_10`), pedido do Lucas: de frente ela tampa as telas.
- **as telas saem como malhas próprias**, `tela_projeto` e `tela_estatisticas`, cada uma com os 4
  vértices numa ordem fixa (cima-esquerda, cima-direita, baixo-direita, baixo-esquerda, vista de frente).
  O resto pode juntar. Hoje o pipeline não sabe manter uma malha à parte com nome: é a mudança no
  pipeline que este projeto pede (uma fatia nova, `tela`, que não junta e não simplifica).
- **giro para a convenção** (frente em +Z) por `ajuste.rotacao`, e o tamanho real (a mesa tem 2,45 m de
  comprimento no original; manter).
- **o crédito** em `asset.extras.credito`, como os outros.
- **o destino** do `.glb`: `src/setup/modelos/` (o pipeline ganha `destino` no contrato; sem ele, o de
  hoje, `src/banner/modelos/`).

### O motor: `acompanharTela`

`Motor.acompanharTela(malha, aoMudar) → cancelar`, ao lado do `acompanhar`. Ele lê os 4 vértices da
malha (já no mundo), projeta, e entrega os 4 cantos em pixels de CSS relativos ao canvas, na ordem do
contrato, ou `null` se algum canto está atrás da câmera. Mesmas regras do `acompanhar`: depois de cada
desenho e de cada resize, só quando muda mais de 0,5 px, e uma vez ao assinar.

E uma função pura, `matrizDoQuad(largura, altura, cantos) → string`, em `src/motor3d/projetar.ts`: a
homografia que leva o retângulo `0,0 → largura,altura` aos 4 cantos, no formato `matrix3d(...)` do CSS.
Testada no `check:banner` (o quad igual ao retângulo dá a identidade; um quad deslocado dá só translação;
um trapézio leva cada canto ao lugar dele, conferido aplicando a matriz).

### A cena (`src/setup/`)

Uma pasta nova, irmã de `src/banner/`, com a mesma regra: só `three`, os addons e `~/motor3d`.

- **`Setup(url)`**: o componente. Carrega o `.glb`, aplica `materialAnime({ arte })` (o cinza da luz
  pura no traço), marca as duas telas como **exceção** do traço (passam em cor) e as entrega a quem
  montou a cena, para o `acompanharTela`. A cor das telas no 3D é preto: quem pinta é o HTML.
- **`RigSetup`**: o enquadramento aprovado (01/12/2026, Lucas, no teste), em coordenadas do original
  (telas olhando para +X; converter para a convenção junto com o giro do contrato):
  câmera em **(1,75; 1,78; 0,78)**, olhando para **(−0,25; 1,08; −0,12)**, **fov 44°**. Um pouco à
  esquerda de quem senta, mais alto que os olhos e olhando para baixo: as telas em foco, o tampo e o
  PC à direita, a borda da mesa fechando o quadro, e o vão de baixo da mesa escondido pelo tampo.
  Medido numa janela de proporção 1,4. **Parallax** de translação, pequeno (até 3 cm em Y e 6 cm em Z),
  τ = 0,3 s, só com `(pointer: fine)` e sem movimento reduzido.
- **A luz**: uma `Luz` própria, ou a `Luz(NOITE)` do banner (o motor não se importa). No traço `luz` a
  luz quase não aparece; escolha de quem constrói.
- **O fundo é o céu do site**: o canvas é `transparente`, como o rodapé.

### A seção (`src/sections/projects/`, reescrita)

A Trajetória passa a ter as partes `["projetos"]` (o projeto 3 acrescenta a Formação). O endereço
continua `#journey/projects`. `experiencia` e `github` saem de `SectionKey`, dos dicionários e de
`shared.json → telas`.

```
 ESTATÍSTICAS
 2.140 commits · céu do ano (53 × 7) · ficha: contribuições, dias com código, maior sequência,
 dia mais cheio, repositórios com commits, desde quando            ← HTML, acima da cena
 ─────────────────────────────────────────────────────────────────
   ┌──────── tela 1 ────────┐ ┌──────── tela 2 ────────┐ ┌─PC─┐
   │ o site rodando (iframe)│ │ financeiro             │ │    │
   │                        │ │ linguagens, commits,   │ │    │
   └────────────────────────┘ │ estrelas, tópicos…     │ └────┘
          ════ teclado ═══    └────────────────────────┘
   ◀ CANAL 2/2 ▶   · kittens · financeiro                ← controles HTML
```

- **As gerais** são o que a seção Estatísticas tem hoje **sem as linguagens**: o cartaz dos commits, o
  céu do ano (`CeuDoAno`, que muda de pasta) e a ficha. A nuvem de linguagens (`NuvemDeLinguagens`) sai,
  e `api/atividade` deixa de procurar ícones e de devolver `linguagens` (menos chamadas ao Iconify).
- **Os canais** são `shared.json → projetos → destaques` (os que têm site), na ordem escrita. `outros`
  sai do `shared.json` e do código (as gavetas).
- **Tela 1** reaproveita a "sessão" de hoje (`Projeto.tsx`): o `iframe` com `--zoom`, a foto de
  `api/preview` quando pausada, o feixe de "carregando o site" e os três freios (só com a seção em
  cena; régua de qualidade do site abaixo de 0,5, 30 quadros ou movimento reduzido → chega pausada; quem
  pausa ou roda na mão decide pelo resto da visita). O site roda numa caixa de **1280 × 720** de CSS e o
  `matrix3d` a leva à tela: é um monitor de verdade, e o `--zoom` deixa de ser preciso ali.
- **Tela 2** mostra, do `Repositorio` de `api/github`: o nome, a descrição, as **linguagens dele** (a
  fração de cada), os commits na janela e as datas recentes (uma régua de atividade), estrelas e forks,
  os tópicos, criado e atualizado, e os links (site e repositório). Monocromático, mono, na linguagem
  HUD do site. Também numa caixa fixa (por exemplo 1280 × 720) levada pelo `matrix3d`.
- **Os controles** (HTML, fora das telas, embaixo da cena): ◀ ▶, a posição ("2/2") e a lista dos canais
  como botões (`aria-pressed`). ←/→ trocam de canal com a seção ativa (`useArrowKeys`). Com um canal só,
  sem ◀ ▶ (a regra dos passos).
- **A troca de canal** acontece nas duas telas juntas. O efeito é de quem constrói, dentro da direção:
  nada entra deslizando; o que muda vem da profundidade ou acende.
- **Acessibilidade**: as telas são regiões com nome (`aria-label` com o nome do projeto); a tela 2 é
  texto de verdade; o `iframe` tem `title`; a troca de canal anuncia o projeto (`aria-live` polido).

### Os estados

| Situação | A cena | As telas |
|---|---|---|
| tudo bem | o setup em 3D, traço `luz` | HTML em perspectiva nos 4 cantos |
| movimento reduzido | um quadro por resize, sem parallax | iguais, e a tela 1 chega pausada (foto) |
| régua do site na faixa 0, sem WebGL ou a cena falhou | sem 3D | **layout plano**: tela 1 e tela 2 como dois quadros HTML lado a lado (empilhados no celular), com a mesma moldura |
| `api/github` sem resposta (falta o `GITHUB_TOKEN`, por exemplo) | a cena sobe igual | as telas mostram o estado de dado remoto de hoje (`EstadoRemoto`) |
| nenhum destaque | sem cena | `projetos.vazio`, como hoje |

### O celular

Em pé, as duas telas lado a lado ficam com uns 170 px cada: ilegível. **Minha escolha** (corrigível):
no retrato, o `RigSetup` enquadra **só o monitor do projeto**, mais perto, e a **tela 2 sai da cena**
e vira o quadro HTML logo abaixo, sem perspectiva. O enquadramento do retrato é acertado no
navegador, como foi o da paisagem, e passa pelo Lucas.

### Créditos

O setup credita o modelo pelo mesmo canal (`src/scene/creditos.ts`). O switch "Créditos dos modelos
3D" passa a valer também com a Trajetória na tela, e o modo de apontar e acender funciona na cena do
setup como no rodapé.

### Carregamento

Como o rodapé: o módulo da cena só entra por `import()` quando a seção está a uma tela de distância, e
o three.js continua no chunk dele. A cena pausa ao trocar de tela (`pausar`).

### O que sai

`src/sections/journey/` (Carreira, crachás), `src/sections/github/` (a seção, a nuvem; o `CeuDoAno`
muda para a seção nova), as gavetas e a ficha em duas colunas de `Projeto.tsx`, as chaves de i18n
dessas partes, `shared.json → projetos → outros` e `telas → trajetoria → experiencia, github`, e as
linguagens de `api/atividade` e de `src/data/types.ts → Atividade`. As regras de cada uma em
`secoes.md`, `entradas.md` e `navegacao.md` saem ou viram uma linha de história.

### Verificação

- `check:banner`: `matrizDoQuad` (três casos), as duas malhas de tela no `.glb` (nomes e 4 vértices), e
  o contrato novo.
- `check:i18n`, `lint`, `build`.
- No navegador: o enquadramento aprovado em 1440×900 e 1280×800; o HTML batendo com as bordas das telas
  (captura com uma moldura de 1 px no HTML); o site clicável e rolável dentro da tela 1; troca de canal
  por clique, setas e teclado; o retrato no 390×844; o layout plano com a régua do site em 0; o leitor
  de tela lendo as duas telas sem o canvas.
- Orçamento: a cena tem de caber em 50 calls e 250 mil triângulos (o teste deu 16 calls e 3,7 mil).

### De perto: clicar numa tela aproxima

No quadro aprovado cada monitor tem ~550 px numa janela de 1440, e o site de 1280 px fica a ~0,43×:
bonito, mas ruim de ler e de usar. **Clicar numa tela leva a câmera até ela** (decisão do Lucas,
01/12/2026), e a tela passa a ocupar ~90% do quadro: o site fica perto do tamanho de uso.

- **Dois estados no `RigSetup`**, `setup` e `perto(tela)`: um rig só (a regra do motor), e aproximar
  é estado dele. A ida e a volta são um travelling pela mesma conta (posição e alvo interpolados,
  ~0,8 s, `--ease-saida` na volta); com movimento reduzido, seco. Perto, a câmera fica de frente para a
  tela, na normal dela, à distância que a faz caber em 90% do quadro.
- **No setup, as telas não recebem ponteiro**: o `iframe` fica com `pointer-events: none`, e o clique em
  qualquer ponto da tela aproxima. **Perto, o site é interativo** (clique e rolagem dentro dele).
- **Voltar**: Esc, um botão "voltar ao setup" nos controles, ou clicar fora da tela. Trocar de canal
  vale nos dois estados e não muda o estado.
- **Teclado e leitor de tela**: cada tela tem um botão "ver de perto" nos controles (o clique na tela é
  atalho de mouse). Perto, o foco vai para a tela (o `iframe` ou o texto da tela 2), e voltar devolve o
  foco ao botão de onde veio.
- A tela 2 também aproxima, pelo mesmo caminho, mas é desenhada para ler bem já no setup.
- Antes de fechar o plano: conferir num teste que um `iframe` dentro de `matrix3d` recebe clique e
  rolagem no Chrome, no Safari e no Firefox.

### O tamanho do canvas e as proporções

- O canvas ocupa a **largura da seção e a altura da tela** (a área visível da `Tela`, menos o
  cabeçalho), com os controles por cima, no pé, e as gerais acima dele, rolando.
- O `RigSetup` **guarda o ângulo aprovado e varia só a distância**, pela direção câmera → alvo: a
  distância é a que faz a caixa das duas telas e do PC caber em ~80% da largura e ~55% da altura do
  quadro, o que for mais restritivo. Assim 1,4, 1,6 e 2,0 mostram o mesmo quadro, mais ou menos de perto.
- **Retrato**: proporção abaixo de 1 (ver *O celular*).

### Enquanto a cena carrega, e se ela cai

- Até o motor ficar pronto, o palco mostra a moldura das duas telas em HTML **apagada**, com o feixe de
  "carregando" de hoje, no lugar onde as telas vão estar no layout plano. Quando a cena sobe (opacidade
  0 → 1 do motor), o HTML das telas vem da profundidade já no `matrix3d`. Não há salto de layout porque
  as telas só aparecem depois.
- Se a cena falhar ou perder o contexto no meio da visita, as telas passam para o **layout plano** com
  a mesma entrada da profundidade.

### Números da tela 2

`commits` é o total do repositório (o campo de hoje), e as `datasRecentes` desenham uma régua de
atividade das últimas 100 alterações, sem virar contagem. A API não muda.

### Os créditos por cena

A lista do menu mostra os modelos **da cena em vista**: o canal de `src/scene/creditos.ts` passa a
guardar uma lista por cena (`rodape`, `setup`), e o `Opcoes` lê a da tela atual. Apontar uma linha
acende na cena em vista.

## Decidido pelo Lucas

- O setup em vez da TV de tubo; o "Gaming Setup (low-poly)" como base; o segundo modelo para depois.
- Tela 1 com o projeto rodando; tela 2 com as estatísticas do projeto; as gerais em HTML acima da cena (B).
- As linguagens saem das gerais.
- A cadeira sai.
- O enquadramento: câmera um pouco à esquerda, olhando para a direita, foco nas telas com o tampo e o PC,
  sem pegar o vão de baixo da mesa (os números acima).
- O encaixe em perspectiva pelos 4 cantos (abordagem 2).
- Clicar numa tela aproxima a câmera até ela (o site fica do tamanho de uso); voltar por Esc, botão ou clique fora.

## Minhas escolhas (corrigíveis)

- A seção continua `projetos` (`#journey/projects`), e as gerais moram nela, no alto.
- As linguagens voltam **por projeto**, na tela 2.
- Os canais são só os destaques; `outros` sai.
- O site roda numa caixa de 1280 × 720 levada à tela.
- O celular enquadra só o monitor do projeto, e a tela 2 vira HTML embaixo.
- Layout plano (sem 3D) na faixa 0 da régua, sem WebGL ou com a cena falhando.
- `api/atividade` deixa de calcular linguagens.
- O canvas na altura da tela; o rig guarda o ângulo e varia a distância pela proporção.
- As telas aparecem só com a cena pronta (antes, a moldura apagada com o feixe); a cena caindo vira layout plano.
- `commits` da tela 2 é o total do repositório; as `datasRecentes` são régua, e não contagem.
- Os créditos do menu são os da cena em vista (uma lista por cena).
- No setup o `iframe` não recebe ponteiro; perto, sim.
- O `.glb` vai para `src/setup/modelos/`, e a cena para `src/setup/`.

## Deixado para quem constrói

- O efeito da troca de canal e o desenho interno da tela 2 (com `hallmark` + `ui-ux-pro-max`, e
  `impeccable` depois), dentro da direção visual.
- A luz da cena.
- Como o pipeline mantém a fatia `tela` (a ordem dos 4 vértices é obrigatória; o resto é livre).
