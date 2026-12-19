/**
 * O setup: a mesa, os dois monitores e o PC ("Gaming Setup (low-poly)", LagzDesign, CC-BY 4.0), sem a
 * cadeira. No traço tudo vira o cinza da luz pura, e as duas telas são exceção: saem pretas no 3D, e quem
 * as pinta é o HTML encaixado nelas.
 */
import type { Material, Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { excecao, materialAnime } from '~/motor3d/toon';
import type { Componente } from '~/motor3d/tipos';

export interface Telas {
  projeto: Mesh;
  estatisticas: Mesh;
}

/** a borda da luz nos materiais (a do teste, aprovado pelo Lucas) */
const BORDA = '#7a8cff';

export function Setup(url: string, aoMontar: (telas: Telas) => void): Componente {
  const descartaveis: Material[] = [];
  return {
    async montar(cena, ctx) {
      const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
      const arte = ctx.arte !== 'nenhum';
      const telas: Partial<Telas> = {};
      gltf.scene.traverse((o) => {
        const m = o as Mesh;
        if (!m.isMesh) return;
        const material = m.material as Material;
        if (material.name === 'tela_projeto' || material.name === 'tela_estatisticas') {
          if (arte) excecao(material);
          telas[material.name === 'tela_projeto' ? 'projeto' : 'estatisticas'] = m;
          return;
        }
        // shortcut: fora do traço a cor por vértice do modo `cor` se perde (o site só usa o traço `luz`)
        m.material = materialAnime({ arte, borda: BORDA, rugosidade: 0.7 });
        descartaveis.push(m.material as Material, material);
      });
      if (!telas.projeto || !telas.estatisticas) throw new Error('setup: o modelo não trouxe as duas telas');
      ctx.creditar((gltf.asset as { extras?: unknown }).extras, gltf.scene);
      cena.add(gltf.scene);
      aoMontar(telas as Telas);
    },
    descartar() {
      for (const m of descartaveis) m.dispose();
    },
  };
}
