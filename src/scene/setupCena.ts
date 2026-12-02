/**
 * A entrada dinâmica do setup da Trajetória: o único módulo do site que importa `~/setup/*`. Só chega
 * por `import()` (ver `Setup.tsx`), então o three.js e o `.glb` ficam fora do pacote principal.
 */
import { Vector3, type Mesh } from 'three';
import { NOITE } from '~/banner/hora';
import { Luz } from '~/banner/luz';
import type { Arte } from '~/motor3d/arte';
import { criarMotor } from '~/motor3d/index';
import type { Quad } from '~/motor3d/projetar';
import type { Credito } from '~/motor3d/tipos';
import { POSE_APROVADA } from '~/setup/enquadramento';
import urlSetup from '~/setup/modelos/gaming-setup.glb?url';
import { RigSetup, type TelaNoMundo } from '~/setup/rig';
import { Setup, type Telas } from '~/setup/setup';

export type QualTela = keyof Telas;

export interface CenaSetup {
  destruir(): void;
  pausar(sim: boolean): void;
  aproximar(tela: QualTela | null): void;
  creditos(abertos: boolean): void;
  realcar(url: string | null): void;
}

export interface OpcoesSetup {
  arte: Arte;
  reduzido: boolean;
  pausado: boolean;
  sinal: AbortSignal;
  aoTela(tela: QualTela, cantos: Quad | null): void;
  aoCreditar(c: Credito): void;
  aoApontar(url: string | null): void;
  aoAbrir(url: string): void;
}

/** o centro, a normal (do lado da câmera aprovada), a largura e a altura de uma tela de 4 vértices */
function noMundo(malha: Mesh): TelaNoMundo {
  malha.updateWorldMatrix(true, false);
  const pos = malha.geometry.attributes.position;
  const v = [0, 1, 2, 3].map((i) => new Vector3().fromBufferAttribute(pos, i).applyMatrix4(malha.matrixWorld));
  const centro = v.reduce((s, p) => s.add(p), new Vector3()).multiplyScalar(0.25);
  // os dois lados que partem do vértice 0 são os menores das três distâncias a ele (a terceira é a diagonal)
  const [a, b] = [v[1], v[2], v[3]].map((p) => p.clone().sub(v[0])).sort((x, y) => x.length() - y.length());
  const normal = a.clone().cross(b).normalize();
  if (normal.dot(new Vector3(...POSE_APROVADA.posicao).sub(centro)) < 0) normal.negate();
  return {
    centro: centro.toArray(),
    normal: normal.toArray(),
    largura: Math.max(a.length(), b.length()),
    altura: Math.min(a.length(), b.length()),
  };
}

export async function montarSetup(canvas: HTMLCanvasElement, o: OpcoesSetup): Promise<CenaSetup> {
  let telas: Telas | null = null;
  const rig = RigSetup({ reduzido: o.reduzido, telaProjeto: () => (telas ? noMundo(telas.projeto) : null) });
  const motor = await criarMotor(canvas, [Luz(NOITE), Setup(urlSetup, (t) => (telas = t))], rig, {
    arte: o.arte,
    transparente: true,
    reduzido: o.reduzido,
    pausado: o.pausado,
    sinal: o.sinal,
    aoCreditar: o.aoCreditar,
    aoApontar: o.aoApontar,
    aoAbrir: o.aoAbrir,
  });
  const t = telas as Telas | null;
  if (!t) {
    motor.destruir();
    throw new Error('setup: as telas não chegaram');
  }
  const cancelar = (Object.keys(t) as QualTela[]).map((qual) => motor.acompanharTela(t[qual], (c) => o.aoTela(qual, c)));
  return {
    destruir() {
      for (const f of cancelar) f();
      motor.destruir();
    },
    pausar: motor.pausar,
    aproximar: (qual) => rig.aproximar(qual ? noMundo(t[qual]) : null),
    creditos: motor.creditos,
    realcar: motor.realcar,
  };
}
