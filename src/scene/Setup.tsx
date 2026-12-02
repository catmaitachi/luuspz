import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
// puros e sem three: entram no pacote do site sem trazer o motor
import { licenca } from '~/motor3d/creditos';
import { matrizDoQuad, type Ponto, type Quad } from '~/motor3d/projetar';
// só o tipo: o motor chega por `import()` (ver `setupCena.ts`)
import type { CenaSetup, QualTela } from './setupCena';
import { useReducedMotion } from '~/hooks/useReducedMotion';
import { useT } from '~/i18n/useLanguage';
import { creditos, useCreditos } from './creditos';
import { ARTE, comRealce, faixaZero } from './Rodape';
import styles from './Setup.module.css';

export type { QualTela };

/**
 * O tamanho em pixels de CSS de cada tela antes do `matrix3d`: o site roda numa caixa de 1280×720, e o
 * `matrix3d` a leva ao monitor (como um monitor de verdade, sem `--zoom`).
 */
export const CAIXA: Record<QualTela, readonly [number, number]> = { projeto: [1280, 720], estatisticas: [640, 360] };

export type EstadoPalco = 'carregando' | '3d' | 'plano';

const TELAS: readonly QualTela[] = ['projeto', 'estatisticas'];

/** quem rola o palco (a `Tela`): ela recorta, e um observador sem ela como raiz não a atravessa */
function rolagemDe(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p;
  return null;
}

/** o ponto dentro do quad convexo: do mesmo lado das quatro arestas */
function dentro([x, y]: Ponto, q: Quad): boolean {
  let lado = 0;
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % 4];
    const c = Math.sign((bx - ax) * (y - ay) - (by - ay) * (x - ax));
    if (c && lado && c !== lado) return false;
    lado ||= c;
  }
  return true;
}

interface PropsPalco {
  /** a seção está na tela: fora dela a cena pausa, e a câmera volta ao setup */
  ativo: boolean;
  /** o HTML da tela 1 (o site rodando) e o da tela 2 (as estatísticas do projeto) */
  projeto: ReactNode;
  estatisticas: ReactNode;
  /** o nome acessível de cada tela */
  nomes: Record<QualTela, string>;
  perto: QualTela | null;
  aoPerto(tela: QualTela | null): void;
  /** o estado do palco e se está em pé: quem monta os controles esconde o que não vale ali */
  aoEstado?(estado: EstadoPalco, retrato: boolean): void;
}

/**
 * O setup 3D da Trajetória: uma mesa com dois monitores, e em cada monitor um HTML de verdade, encaixado
 * pelos 4 cantos da malha da tela (`matrix3d`). No setup as telas são só para ver, e o clique numa delas
 * aproxima a câmera; de perto, a tela recebe o ponteiro (o site rola e clica). Esc, ou clicar fora, volta.
 *
 * Sem 3D (faixa 0 da régua do site, sem WebGL, a cena falhou ou perdeu o contexto) as duas telas viram
 * quadros planos; no retrato, a tela 2 sai da cena e vem embaixo, plana.
 */
export function PalcoSetup({ ativo, projeto, estatisticas, nomes, perto, aoPerto, aoEstado }: PropsPalco) {
  const t = useT();
  const reduzido = useReducedMotion();
  const palco = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const camadas = useRef<Record<QualTela, HTMLElement | null>>({ projeto: null, estatisticas: null });
  const cantos = useRef<Record<QualTela, Quad | null>>({ projeto: null, estatisticas: null });
  const cena = useRef<CenaSetup | null>(null);
  const [estado, setEstado] = useState<EstadoPalco>('carregando');
  const estadoRef = useRef(estado);
  const [retrato, setRetrato] = useState(() => matchMedia('(max-aspect-ratio: 1/1)').matches);
  const { ligado, lista, linha, apontada } = useCreditos();
  const rotulo = useRef<HTMLParagraphElement>(null);
  // shortcut: lido uma vez; um mouse ligado depois só vale ao recarregar
  const [mouse] = useState(() => matchMedia('(hover: hover)').matches);
  const realce = mouse && !reduzido;
  const ativoRef = useRef(ativo);
  const retratoRef = useRef(retrato);
  const abertoRef = useRef(false);
  const voltar = useRef<HTMLButtonElement>(null);
  /** quem tinha o foco ao aproximar: voltar à mesa o devolve para lá */
  const origem = useRef<HTMLElement | null>(null);
  const pertoRef = useRef(perto);
  const aoPertoRef = useRef(aoPerto);
  useLayoutEffect(() => {
    ativoRef.current = ativo;
    pertoRef.current = perto;
    aoPertoRef.current = aoPerto;
    estadoRef.current = estado;
    retratoRef.current = retrato;
  });

  // plana (sem 3D, ou a tela 2 no retrato), a tela fica no fluxo: o `matrix3d` do motor sai do estilo;
  // de volta à cena (do retrato para a paisagem), ele volta pelos últimos cantos medidos
  useEffect(() => {
    for (const q of TELAS) {
      const el = camadas.current[q];
      const c = cantos.current[q];
      if (!el) continue;
      if (estado === 'plano' || (retrato && q === 'estatisticas')) el.style.transform = '';
      else if (c) el.style.transform = matrizDoQuad(CAIXA[q][0], CAIXA[q][1], c);
    }
    aoEstado?.(estado, retrato);
  }, [estado, retrato, aoEstado]);

  useEffect(() => {
    const m = matchMedia('(max-aspect-ratio: 1/1)');
    const mudar = () => setRetrato(m.matches);
    m.addEventListener('change', mudar);
    return () => m.removeEventListener('change', mudar);
  }, []);

  // a cena: chega por `import()` quando o palco está a uma tela de distância
  useEffect(() => {
    const el = palco.current;
    const cv = tela.current;
    if (!el || !cv) return;
    if (faixaZero()) {
      setEstado('plano');
      return;
    }
    const controle = new AbortController();
    const raiz = rolagemDe(el);
    const cair = () => setEstado('plano');
    cv.addEventListener('webglcontextlost', cair, { signal: controle.signal });

    const aoTela = (qual: QualTela, c: Quad | null) => {
      cantos.current[qual] = c;
      const camada = camadas.current[qual];
      if (!camada) return;
      // escrito direto no estilo: um render por quadro do motor seria o React desenhando o 3D
      camada.style.visibility = c ? '' : 'hidden';
      const plana = estadoRef.current === 'plano' || (retratoRef.current && qual === 'estatisticas');
      if (c && !plana) camada.style.transform = matrizDoQuad(CAIXA[qual][0], CAIXA[qual][1], c);
      if (c && estadoRef.current === 'carregando') setEstado('3d');
    };

    let pedido = false;
    const carregar = async () => {
      try {
        const { montarSetup } = await import('./setupCena');
        // a espera pode ter levado o componente, ou a qualidade ao mínimo: confere de novo
        if (controle.signal.aborted) return;
        if (faixaZero()) return cair();
        const c = await montarSetup(cv, {
          arte: ARTE,
          reduzido,
          pausado: !ativoRef.current,
          sinal: controle.signal,
          aoTela,
          aoCreditar: (x) => creditos.creditar('setup', x),
          aoApontar: creditos.apontar,
          aoAbrir: (url) => window.open(url, '_blank', 'noopener,noreferrer'),
        });
        if (controle.signal.aborted) return c.destruir();
        cena.current = c;
        // a lista do menu pode ter aberto antes de a cena chegar
        if (abertoRef.current && comRealce(reduzido)) c.creditos(true);
        c.pausar(!ativoRef.current);
        c.aproximar(pertoRef.current);
      } catch (e) {
        if (controle.signal.aborted) return;
        console.warn('setup: a cena não subiu; ficam as telas planas', e);
        cair();
      }
    };
    const perto = new IntersectionObserver(
      (entradas) => {
        if (pedido || !entradas.some((e) => e.isIntersecting)) return;
        pedido = true;
        void carregar();
      },
      { root: raiz, rootMargin: `${raiz?.clientHeight ?? 0}px 0px` },
    );
    perto.observe(el);
    return () => {
      controle.abort();
      perto.disconnect();
      cena.current?.destruir();
      cena.current = null;
    };
  }, [reduzido]);

  // fora da seção a cena para, e a câmera volta ao setup (o perto não sobrevive à saída)
  useEffect(() => {
    cena.current?.pausar(!ativo);
    creditos.emVista('setup', ativo);
    if (!ativo && pertoRef.current) aoPertoRef.current(null);
  }, [ativo]);

  useEffect(() => {
    cena.current?.aproximar(perto);
    if (!perto) {
      // de volta à mesa, o foco volta ao botão de onde veio
      if (origem.current?.isConnected) origem.current.focus({ preventScroll: true });
      origem.current = null;
      return;
    }
    origem.current ??= document.activeElement instanceof HTMLElement ? document.activeElement : null;
    voltar.current?.focus({ preventScroll: true });
    // Esc volta; com o foco dentro do site (outro domínio) a tecla não chega aqui, e fica o botão de voltar
    const aoTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') aoPertoRef.current(null);
    };
    window.addEventListener('keydown', aoTecla);
    return () => window.removeEventListener('keydown', aoTecla);
  }, [perto]);

  /** no setup, o clique numa tela aproxima; de perto, o clique fora da tela volta */
  const aoClicar = (e: React.MouseEvent) => {
    if (estado !== '3d') return;
    if (perto) {
      if (!camadas.current[perto]?.contains(e.target as Node)) aoPerto(null);
      return;
    }
    const caixa = palco.current!.getBoundingClientRect();
    const ponto: Ponto = [e.clientX - caixa.left, e.clientY - caixa.top];
    const alvo = TELAS.find((q) => !(retrato && q === 'estatisticas') && cantos.current[q] && dentro(ponto, cantos.current[q]!));
    if (alvo) aoPerto(alvo);
  };

  // os créditos: o switch do menu vale com a seção na tela, como no rodapé
  const aberto = ligado && ativo;
  useLayoutEffect(() => {
    abertoRef.current = aberto;
  });
  useEffect(() => {
    const c = cena.current;
    if (!aberto || !comRealce(reduzido)) {
      c?.creditos(false);
      creditos.apontar(null);
      return;
    }
    c?.creditos(true);
    const el = palco.current;
    const aoMover = (e: PointerEvent) => {
      const caixa = el?.getBoundingClientRect();
      const r = rotulo.current;
      if (!caixa || !r) return;
      const x = e.clientX - caixa.left;
      r.style.translate = `${x}px ${e.clientY - caixa.top}px`;
      r.toggleAttribute('data-esquerda', x > caixa.width - r.offsetWidth - 40);
    };
    el?.addEventListener('pointermove', aoMover, { passive: true });
    return () => el?.removeEventListener('pointermove', aoMover);
  }, [aberto, reduzido]);

  useEffect(() => {
    cena.current?.realcar(aberto ? linha : null);
  }, [aberto, linha]);

  const credito = lista.find((c) => c.url === apontada);

  return (
    <div
      ref={palco}
      className={styles.palco}
      data-estado={estado}
      data-retrato={retrato || undefined}
      data-perto={perto ?? undefined}
      onClick={aoClicar}
    >
      <div className={styles.vista}>
        <canvas ref={tela} className={styles.cena} role="img" aria-label={t.a11y.setup} />
        {/* perto, voltar está à vista e no teclado: com o foco dentro do site (outro domínio) o Esc não chega */}
        {perto && estado === '3d' ? (
          <button ref={voltar} type="button" className={styles.voltar} onClick={() => aoPerto(null)}>
            {t.projetos.voltar}
          </button>
        ) : null}
      </div>
      {TELAS.map((q) => (
        <section
          key={q}
          ref={(el) => {
            camadas.current[q] = el;
          }}
          className={styles.tela}
          data-tela={q}
          aria-label={nomes[q]}
          style={{ '--tela-l': `${CAIXA[q][0]}px`, '--tela-a': `${CAIXA[q][1]}px` } as React.CSSProperties}
        >
          {q === 'projeto' ? projeto : estatisticas}
        </section>
      ))}
      {/* o crédito do modelo apontado, junto do ponteiro: desenho (a lista do menu é o caminho do teclado) */}
      {aberto && realce && (
        <p ref={rotulo} className={styles.rotulo} hidden={!credito} aria-hidden="true">
          {credito && `“${credito.titulo}” · ${credito.autor} · ${licenca(credito.licenca).nome}`}
        </p>
      )}
    </div>
  );
}
