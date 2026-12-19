/**
 * A câmera do setup, com dois estados: o setup inteiro (a pose aprovada, por proporção) e `perto` de uma
 * tela (de frente, ~90% do quadro). A ida e a volta são um travelling de 0,8 s que sempre parte da pose em
 * que a câmera está; com movimento reduzido, ou a cena parada, é seco.
 */
import type { PerspectiveCamera } from 'three';
import type { Rig } from '~/motor3d/tipos';
import { interpolar, poseSetup, posePerto, retrato, type Pose, type V3 } from './enquadramento';

/** o que o rig precisa de uma tela, no mundo */
export interface TelaNoMundo {
  centro: V3;
  /** a normal do lado de quem olha */
  normal: V3;
  largura: number;
  altura: number;
}

export interface RigSetup extends Rig {
  /** `null` volta ao setup */
  aproximar(tela: TelaNoMundo | null): void;
  readonly perto: boolean;
}

/** o travelling, em segundos */
const DURACAO = 0.8;
/** a suavização do parallax, em segundos, e o quanto ele anda (só translação) */
const TAU = 0.3;
const PARALLAX_Y = 0.03;
const PARALLAX_LADO = 0.06;

const suave = (t: number) => t * t * (3 - 2 * t);

export function RigSetup(o: {
  reduzido: boolean;
  /** a tela do projeto: no retrato o setup inteiro não cabe, e a câmera a enquadra de frente */
  telaProjeto(): TelaNoMundo | null;
}): RigSetup {
  let camera: PerspectiveCamera | null = null;
  let motor: { redesenhar(): void; rodando(): boolean } | null = null;
  let aspecto = 1.4;
  let tela: TelaNoMundo | null = null;
  let de: Pose = poseSetup(aspecto);
  let para: Pose = de;
  let atual: Pose = de;
  let t = 1;
  let px = 0;
  let py = 0;
  let alvoPx = 0;
  let alvoPy = 0;

  const comParallax = !o.reduzido && matchMedia('(pointer: fine)').matches;
  const aoMover = (e: PointerEvent) => {
    alvoPx = (e.clientX / window.innerWidth) * 2 - 1;
    alvoPy = 1 - (e.clientY / window.innerHeight) * 2;
  };

  function calcular(): Pose {
    const alvo = tela ?? (retrato(aspecto) ? o.telaProjeto() : null);
    if (!alvo) return poseSetup(aspecto);
    return posePerto(alvo.centro, alvo.normal, alvo.largura, alvo.altura, aspecto, poseSetup(aspecto).fov);
  }

  function aplicar(): void {
    const c = camera!;
    // de perto o parallax sai: a tela precisa ficar parada para ser lida e clicada
    const k = tela ? 0 : 1;
    const [x, y, z] = atual.posicao;
    c.position.set(x + px * PARALLAX_LADO * k, y + py * PARALLAX_Y * k, z - px * PARALLAX_LADO * k);
    c.lookAt(atual.alvo[0], atual.alvo[1], atual.alvo[2]);
    if (c.fov !== atual.fov) {
      c.fov = atual.fov;
      c.updateProjectionMatrix();
    }
  }

  /** vai ao alvo, seco ou pelo travelling, a partir de onde a câmera está */
  function irPara(seco: boolean): void {
    de = atual;
    para = calcular();
    t = seco ? 1 : 0;
    if (seco) atual = para;
    aplicar();
  }

  return {
    get perto() {
      return tela !== null;
    },

    ligar(c, m) {
      camera = c;
      motor = m;
      if (comParallax) window.addEventListener('pointermove', aoMover, { passive: true });
    },

    redimensionar(largura, altura) {
      aspecto = largura / altura;
      camera!.aspect = aspecto;
      camera!.updateProjectionMatrix();
      // no meio de um travelling, ele continua para o alvo novo; parado, vai direto
      if (t < 1) para = calcular();
      else irPara(true);
    },

    atualizar(dt) {
      if (comParallax) {
        const k = 1 - Math.exp(-dt / TAU);
        px += (alvoPx - px) * k;
        py += (alvoPy - py) * k;
      }
      if (t < 1) {
        t = Math.min(1, t + dt / DURACAO);
        atual = interpolar(de, para, suave(t));
      }
      aplicar();
    },

    parar() {
      if (t >= 1) return;
      t = 1;
      atual = para;
      aplicar();
    },

    aproximar(nova) {
      tela = nova;
      irPara(o.reduzido || !motor?.rodando());
      motor?.redesenhar();
    },

    descartar() {
      window.removeEventListener('pointermove', aoMover);
    },
  };
}
