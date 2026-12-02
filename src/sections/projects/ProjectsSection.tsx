import { DESTAQUES } from '~/content';
import type { Projetos, Repositorio } from '~/data/types';
import { useRemoto } from '~/hooks/useRemoto';
import { useT } from '~/i18n/useLanguage';
import { EstadoRemoto } from '../EstadoRemoto';
import { PerfilExterno } from '../PerfilExterno';
import comum from '../section.module.css';
import type { SectionProps } from '../types';
import { Gerais } from './Gerais';
import styles from './ProjectsSection.module.css';
import { Canais } from './Projeto';

/** A escolha vai inteira no endereço, e é ela a chave do cache da borda. */
const CAMINHO = `api/github?repos=${encodeURIComponent(DESTAQUES.join(','))}`;

/**
 * Os canais: quem foi escolhido como destaque e tem site, na ordem de `shared.json`, e não na da
 * resposta. Um destaque sem site não vira canal (a tela 1 ficaria sem o que rodar).
 */
function canaisDe(repos: Repositorio[]) {
  const porId = new Map(repos.map((r) => [r.id.toLowerCase(), r]));
  return DESTAQUES.flatMap((id) => porId.get(id.toLowerCase()) ?? []).filter((r) => Boolean(r.site));
}

/**
 * Projetos pessoais: no alto, as estatísticas gerais do GitHub (`Gerais`); embaixo, o setup 3D, uma
 * mesa com dois monitores em que cada projeto em destaque é um canal: num monitor o site rodando, no
 * outro os números dele (`Canais`, ver `setup.md`).
 *
 * **Sem escolha nenhuma não há o que buscar**: a seção diz que nada foi selecionado ainda e não chama
 * a função. Sem a resposta, a cena sobe igual e as telas mostram o estado da busca.
 */
export function ProjectsSection({ ativo, indice }: SectionProps) {
  const t = useT();
  const escolhidos = DESTAQUES.length > 0;
  // repositório não muda enquanto alguém olha para ele: busca uma vez por entrada, sem repetir
  const remoto = useRemoto<Projetos>(CAMINHO, ativo && escolhidos);
  const pronto = remoto.estado === 'pronto';
  const repos = pronto ? canaisDe(remoto.dados.repositorios) : [];

  return (
    <section className={`${comum.secao} ${comum.rolavel} ${styles.secao}`} aria-label={t.nav.projetos}>
      <div className={`${comum.bloco} ${styles.bloco}`} data-ativo={ativo || undefined}>
        <p className={comum.indice}>
          <span>{indice}</span>
          <span className={comum.indiceRisco} aria-hidden="true" />
        </p>

        <div className={comum.cabecalho}>
          <div className={comum.linhaTitulo}>
            <h2 className={comum.titulo}>{t.projetos.titulo}</h2>
            <PerfilExterno secao="projetos" />
          </div>
          <p className={comum.intro}>{t.projetos.intro}</p>
        </div>

        <Gerais ativo={ativo} />

        {!escolhidos ? (
          <EstadoRemoto estado="vazio" texto={t.projetos.vazio}>
            <span className={styles.vazio} />
          </EstadoRemoto>
        ) : (
          <Canais
            repos={repos}
            janela={pronto ? remoto.dados.janela : null}
            // escolhidos, mas nenhum voltou com site: privados, renomeados, apagados ou sem site
            estado={pronto ? (repos.length ? 'pronto' : 'vazio') : remoto.estado}
            ids={DESTAQUES}
            ativo={ativo}
          />
        )}
      </div>
    </section>
  );
}
