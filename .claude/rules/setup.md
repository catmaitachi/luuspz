---
paths:
  - "src/setup/**"
  - "src/scene/Setup*"
  - "src/scene/setupCena.ts"
  - "src/sections/projects/**"
  - "scripts/banner/contratos/gaming-setup.json"
---

## O setup da Trajetória (`src/setup/`, Projetos)

A Trajetória é uma seção só, **Projetos pessoais**: no alto as estatísticas gerais do GitHub, e embaixo
um setup 3D, uma mesa com dois monitores e um PC, em que **cada projeto em destaque é um canal**. No
monitor da direita o site do projeto roda ao vivo; no da esquerda, os números dele. Spec e plano em
`docs/superpowers/` (`2026-12-01-trajetoria-setup*`); começou como uma TV de tubo e virou o setup num
teste descartável (01/12/2026). Captura em `docs/superpowers/refs/setup/`.

### O modelo

"Gaming Setup (low-poly)", de LagzDesign, **CC-BY 4.0**. O original fica em `assets-src/gaming-setup/`
(fora do git) e passa pelo pipeline do banner (`gaming-setup.json`, `destino: src/setup/modelos`):

- **a cadeira sai** (`remover: Cube_Cube.001_10`, pedido do Lucas: de frente ela tampava as telas);
- **as telas são malhas próprias** (a fatia `tela_<nome>`: não junta, não simplifica e sai preta, porque
  quem pinta é o HTML). `tela_projeto` é o monitor da direita (nó `Object_13`) e `tela_estatisticas` o
  da esquerda (`Object_18`), invertidos a pedido do Lucas no mesmo dia. **O mapa é `porNo`**: o original
  tem um nó `Object_13` e, noutro nó, uma malha chamada `Object_13`, e o `porMalha` levava o mousepad junto;
- giro de −90° em Y (as telas olhavam para +X) e o tamanho real (a mesa a 0,88 m).

### A câmera (`RigSetup`, `enquadramento.ts`)

- **A pose aprovada** (01/12/2026, no teste, numa janela de 1,4): um pouco à esquerda de quem senta,
  mais alto que os olhos e olhando para baixo; as telas em foco, o tampo e o PC, e a borda da mesa
  fechando o quadro sem mostrar o vão de baixo. `POSE_APROVADA` traz os números já convertidos para o
  `.glb`. Mais estreita que 1,4, a câmera recua até mostrar a mesma largura; mais larga, fica.
- **Dois estados**: o setup e `perto` de uma tela (de frente, na normal dela, a tela em 90% da largura
  do quadro). A ida e a volta são um travelling de 0,8 s que sempre parte de onde a câmera está; com
  movimento reduzido, ou a cena parada, é seco. Perto, o parallax sai.
- **No retrato** a câmera enquadra só o monitor do projeto, de frente, e a tela 2 vem embaixo, plana.

### O encaixe do HTML (`PalcoSetup`, em `src/scene/Setup.tsx`)

- Cada tela é uma `<section>` numa caixa fixa (1280×720 a do site, 640×360 a dos números) levada aos 4
  cantos da malha por `matrix3d` (`matrizDoQuad`, ver `motor3d.md`), escrito direto no estilo a cada
  mudança do `acompanharTela`, sem render do React. A camada é `container-type: size`, e a tela 2 mede
  tudo em `cqi` dela: lê igual no 3D, no plano e no retrato.
- **No setup as telas não recebem ponteiro**: o clique no palco testa o ponto contra os quadriláteros e
  aproxima. **Perto, a tela escolhida recebe** (o site rola e clica). Esc, o botão "voltar à mesa" ou um
  clique fora voltam; com o foco dentro do site (outro domínio) o Esc não chega, e fica o botão.
- **Estados**: `carregando` (as telas escondidas), `3d` (as telas acendem da profundidade quando o
  motor mostra o canvas) e `plano` (faixa 0 da régua do site, sem WebGL, falha ou contexto perdido: as
  duas telas como quadros lado a lado, empilhados no retrato). O palco vai de borda a borda da tela.
- O observador que carrega a cena tem a `Tela` como raiz (sem ela não atravessa o recorte), e a cena
  pausa fora da seção. Sair da seção volta a câmera ao setup.

### O conteúdo

- **As gerais** (`Gerais`) são a antiga seção Estatísticas sem as linguagens: o cartaz dos commits, o
  céu do ano e a ficha. `api/atividade` deixou de calcular linguagens e de chamar o Iconify.
- **Os canais** são `shared.json → projetos → destaques` com site, na ordem escrita.
- **A tela do site** (`TelaProjeto`) é a sessão de antes: o `iframe`, a foto pausada, o feixe e os três
  freios (só em cena; régua abaixo de 0,5, 30 quadros ou movimento reduzido → pausado; a mão decide).
- **A tela dos números** (`TelaEstatisticas`): dono, nome, descrição (duas linhas), as linguagens do
  projeto, os números e a régua de commits dos últimos doze meses. Os tópicos saíram: não cabiam com a
  letra legível no setup.
- **Os controles** ficam embaixo da cena: os passos e as abas dos canais (←/→ com a seção ativa), a barra
  do site (estado, endereço, pausar, ver código, ver ao vivo) e "ver de perto" para cada tela. A troca
  de canal é anunciada num `aria-live`.

### Créditos

O setup credita o modelo pelo canal de `src/scene/creditos.ts`, que guarda **uma lista por cena** e
mostra no menu a da cena em vista (`emVista`): na Trajetória só o Gaming Setup, na Identidade só o
deserto. O modo de apontar e acender funciona como no rodapé.

### Em aberto

- **Não conferido**: Safari e Firefox (clique e rolagem do `iframe` em `matrix3d`), o retrato num
  celular, o VoiceOver, e as telas com a resposta de verdade (falta o `GITHUB_TOKEN`: a captura usa
  dados de exemplo simulados no navegador).
- Sem 3D, os botões "ver de perto" continuam à vista e não fazem nada.
- O setup não segura a régua do céu (`qualidade.suspender`, que é do rodapé).
