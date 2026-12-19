import { useSyncExternalStore } from 'react';
import { juntar } from '~/motor3d/creditos';
import type { Credito } from '~/motor3d/tipos';

/**
 * Os créditos dos modelos 3D, entre o menu de opções e as cenas (o `Rodape` da Identidade e o
 * `PalcoSetup` da Trajetória), como a régua de qualidade (`qualidade.ts`): o menu liga o switch e
 * mostra a lista; cada cena manda os créditos dela, acende o modelo apontado e o pacote da linha
 * apontada. **A lista é a da cena em vista**: o deserto não aparece na Trajetória, nem o setup na
 * Identidade, e apontar uma linha acende na cena que está na tela.
 */
export type CenaCreditos = 'rodape' | 'setup';

interface Estado {
  /** o switch do menu: com ele ligado, apontar um modelo o acende e mostra o crédito */
  ligado: boolean;
  /** um por pacote, na ordem em que os modelos chegam: a da cena em vista */
  lista: readonly Credito[];
  /** o pacote da linha apontada no menu */
  linha: string | null;
  /** o pacote do modelo sob o ponteiro na cena */
  apontada: string | null;
}

let estado: Estado = { ligado: false, lista: [], linha: null, apontada: null };
const listas: Record<CenaCreditos, readonly Credito[]> = { rodape: [], setup: [] };
let cena: CenaCreditos | null = null;
const ouvintes = new Set<() => void>();

function mudar(parte: Partial<Estado>): void {
  estado = { ...estado, ...parte };
  for (const f of ouvintes) f();
}

const vista = () => (cena ? listas[cena] : []);

export const creditos = {
  assinar(f: () => void) {
    ouvintes.add(f);
    return () => void ouvintes.delete(f);
  },
  ler: () => estado,
  ligar(sim: boolean) {
    if (sim !== estado.ligado) mudar({ ligado: sim, linha: null, apontada: null });
  },
  creditar(de: CenaCreditos, c: Credito) {
    const lista = juntar(listas[de], c);
    if (lista === listas[de]) return;
    listas[de] = lista;
    if (de === cena) mudar({ lista });
  },
  /** a cena avisa quando entra (`true`) e sai (`false`) de vista; sair só limpa se ela era a em vista */
  emVista(de: CenaCreditos, sim: boolean) {
    if (sim ? cena === de : cena !== de) return;
    cena = sim ? de : null;
    mudar({ lista: vista(), linha: null, apontada: null });
  },
  apontar(url: string | null) {
    if (url !== estado.apontada) mudar({ apontada: url });
  },
  realcar(url: string | null) {
    if (url !== estado.linha) mudar({ linha: url });
  },
};

export const useCreditos = () => useSyncExternalStore(creditos.assinar, creditos.ler);
