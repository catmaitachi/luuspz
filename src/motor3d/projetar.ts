/** O retângulo de um objeto na tela, a partir dos cantos já projetados. Puro, sem three. */

export interface Retangulo {
  x: number;
  y: number;
  largura: number;
  altura: number;
}

/**
 * `pontos`: os cantos em clip space (`[x, y, w]`); a resposta é em pixels de CSS relativos ao canvas
 * (origem no canto de cima à esquerda). Não recorta: o que passa da borda vem cheio, e quem encaixa
 * HTML ali deixa o `overflow` do contêiner cortar. Com algum canto atrás da câmera (`w ≤ 0`), `null`.
 */
export function retanguloDe(
  pontos: ReadonlyArray<readonly [number, number, number]>,
  largura: number,
  altura: number,
): Retangulo | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y, w] of pontos) {
    if (w <= 0) return null;
    const px = ((x / w + 1) / 2) * largura;
    const py = ((1 - y / w) / 2) * altura;
    if (px < x0) x0 = px;
    if (px > x1) x1 = px;
    if (py < y0) y0 = py;
    if (py > y1) y1 = py;
  }
  if (x0 > x1) return null;
  return { x: x0, y: y0, largura: x1 - x0, altura: y1 - y0 };
}

export type Ponto = readonly [number, number];
export type Quad = [Ponto, Ponto, Ponto, Ponto];

/**
 * Os 4 cantos de um quad convexo na ordem cima-esquerda, cima-direita, baixo-direita, baixo-esquerda
 * (pixels, y para baixo): pelo ângulo em volta do centroide, a partir do de menor `x + y`. A ordem dos
 * vértices numa malha não é contrato de ninguém; a da tela, sim.
 */
export function ordenarQuad(p: readonly Ponto[]): Quad {
  const cx = (p[0][0] + p[1][0] + p[2][0] + p[3][0]) / 4;
  const cy = (p[0][1] + p[1][1] + p[2][1] + p[3][1]) / 4;
  const giro = [...p].sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  let i = 0;
  for (let k = 1; k < 4; k++) if (giro[k][0] + giro[k][1] < giro[i][0] + giro[i][1]) i = k;
  return [giro[i], giro[(i + 1) % 4], giro[(i + 2) % 4], giro[(i + 3) % 4]];
}

/**
 * A homografia que leva o retângulo `0,0 → largura,altura` aos cantos (na ordem de `ordenarQuad`), no
 * formato `matrix3d(...)` do CSS, com `transform-origin: 0 0`. É a do quadrado unitário ao quad (Heckbert),
 * composta com a escala do retângulo ao quadrado.
 */
export function matrizDoQuad(largura: number, altura: number, cantos: readonly Ponto[]): string {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = cantos;
  const dx3 = x0 - x1 + x2 - x3;
  const dy3 = y0 - y1 + y2 - y3;
  let g = 0;
  let h = 0;
  if (Math.abs(dx3) > 1e-12 || Math.abs(dy3) > 1e-12) {
    const dx1 = x1 - x2;
    const dx2 = x3 - x2;
    const dy1 = y1 - y2;
    const dy2 = y3 - y2;
    const det = dx1 * dy2 - dx2 * dy1;
    g = (dx3 * dy2 - dx2 * dy3) / det;
    h = (dx1 * dy3 - dx3 * dy1) / det;
  }
  const a = (x1 - x0 + g * x1) / largura;
  const b = (x3 - x0 + h * x3) / altura;
  const d = (y1 - y0 + g * y1) / largura;
  const e = (y3 - y0 + h * y3) / altura;
  // coluna a coluna: (a d 0 g) (b e 0 h) (0 0 1 0) (x0 y0 0 1)
  return `matrix3d(${[a, d, 0, g / largura, b, e, 0, h / altura, 0, 0, 1, 0, x0, y0, 0, 1].join(', ')})`;
}
