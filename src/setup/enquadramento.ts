/** O enquadramento do setup, puro: a pose aprovada, a pose por proporção e a de perto de uma tela. */

export type V3 = readonly [number, number, number];

export interface Pose {
  posicao: V3;
  alvo: V3;
  /** vertical, em graus */
  fov: number;
}

/**
 * Aprovada pelo Lucas em 01/12/2026 no teste (janela de proporção 1,4): um pouco à esquerda de quem senta,
 * mais alto que os olhos e olhando para baixo; as telas em foco, o tampo e o PC à direita, a borda da mesa
 * fechando o quadro. Medida no original (câmera 1,75; 1,78; 0,78 → alvo −0,25; 1,08; −0,12) e convertida
 * para o `.glb` pelo giro de −90° em Y, a escala 0,993 e a translação (0; 0,003; 0,003) do pipeline.
 */
export const POSE_APROVADA: Pose = { posicao: [-0.775, 1.771, 1.741], alvo: [0.119, 1.075, -0.245], fov: 44 };

/** a proporção em que a pose aprovada foi medida */
const ASPECTO_APROVADO = 1.4;

/** quanto da largura (e da altura) a tela ocupa de perto */
const PREENCHE = 0.9;

export const retrato = (aspecto: number) => aspecto < 1;

/**
 * O ângulo aprovado, com a distância por proporção: mais estreito que 1,4, a câmera recua até mostrar a
 * mesma largura de cena; mais largo, fica onde está (mostra a mesma altura, com mais lados).
 */
export function poseSetup(aspecto: number): Pose {
  if (aspecto >= ASPECTO_APROVADO) return POSE_APROVADA;
  // a largura vista é 2·d·tan(fov/2)·aspecto: para guardá-la, d cresce com 1,4 / aspecto
  const k = ASPECTO_APROVADO / aspecto;
  const { posicao: p, alvo: a } = POSE_APROVADA;
  return { ...POSE_APROVADA, posicao: [a[0] + (p[0] - a[0]) * k, a[1] + (p[1] - a[1]) * k, a[2] + (p[2] - a[2]) * k] };
}

/** de frente para a tela, na normal dela, à distância que a faz ocupar 90% do quadro (o lado que mandar) */
export function posePerto(centro: V3, normal: V3, largura: number, altura: number, aspecto: number, fov: number): Pose {
  const meia = Math.tan((fov * Math.PI) / 360);
  const d = Math.max(largura / (PREENCHE * 2 * meia * aspecto), altura / (PREENCHE * 2 * meia));
  return { posicao: [centro[0] + normal[0] * d, centro[1] + normal[1] * d, centro[2] + normal[2] * d], alvo: centro, fov };
}

/** a mistura de duas poses, `t` de 0 a 1: posição e alvo em linha, o campo de visão junto */
export function interpolar(a: Pose, b: Pose, t: number): Pose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const l = (x: V3, y: V3): V3 => [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t];
  return { posicao: l(a.posicao, b.posicao), alvo: l(a.alvo, b.alvo), fov: a.fov + (b.fov - a.fov) * t };
}
