import { useCallback, useState } from 'react';
import { format, urlExterna } from '~/content';
import type { Projetos, Repositorio } from '~/data/types';
import { useArrowKeys } from '~/hooks/useArrowKeys';
import { useReducedMotion } from '~/hooks/useReducedMotion';
import { useT } from '~/i18n/useLanguage';
import { PalcoSetup, type EstadoPalco, type QualTela } from '~/scene/Setup';
import { qualidade } from '~/scene/qualidade';
import { EstadoRemoto, type SemDado } from '../EstadoRemoto';
import comum from '../section.module.css';
import { nomeLegivel } from './nome';
import styles from './Projeto.module.css';

/** Linguagens com nome na legenda; o resto vira o último trecho da barra. */
const MAX_LINGUAGENS = 3;
/** Os degraus de branco dos trechos, da maior linguagem para o resto. */
const TONS = [1, 0.6, 0.36, 0.18];
/**
 * O nível da régua de qualidade abaixo do qual a sessão chega pausada. É o
 * `Q_RES` do motor: daí para baixo a cena já corta resolução do próprio céu, e
 * não é hora de abrir um segundo site ao lado dele.
 */
const NIVEL_MINIMO = 0.5;

/** `2026-09-09T20:45:28Z` vira `2026.09`, o ano.mês do resto da página. */
const anoMes = (iso: string) => iso.slice(0, 7).replace('-', '.');

/** Fração de linguagem em porcentagem, sem mentir que um resto de 0,3% é zero. */
const porcento = (f: number) => (f < 0.01 ? '<1%' : `${Math.round(f * 100)}%`);

/** A posição na seção, com dois dígitos: os destaques e as gavetas contam juntos. */
export const posicao = (i: number) => String(i + 1).padStart(2, '0');

const enderecoDe = (site: string) => site.replace(/^https?:\/\//, '').replace(/\/$/, '');

type Janela = Projetos['janela'];

/**
 * A máquina aguenta um site rodando ao lado da cena? Pergunta à régua de
 * qualidade: o nível que quem visita escolheu, ou o ideal que a cena mediu (o
 * nível em vigor, enquanto ela ainda mede). A taxa em 30 é o último recurso do
 * motor, e também responde que não.
 */
function maquinaAguenta(): boolean {
  const m = qualidade.ler();
  if (!m) return true;
  const nivel = m.manual ? m.q : (m.ideal ?? m.q);
  return nivel >= NIVEL_MINIMO && m.fps > 30;
}

/**
 * O código de barras dos commits: **um traço por commit**, no dia em que ele
 * aconteceu dentro da janela de doze meses. É o retrato de quem não tem site:
 * pequeno na linha da gaveta, e grande, com os meses riscados, dentro dela.
 *
 * Um `<path>` só para todos, com `non-scaling-stroke`: o desenho estica na
 * largura e o traço continua com 1px.
 */
function CodigoDeBarras({ datas, janela, altura, meses }: { datas: string[]; janela: Janela; altura: number; meses?: boolean }) {
  const de = Date.parse(janela.de);
  const largura = Math.max(1, Date.parse(janela.ate) - de);
  const tracos = datas
    .map((d) => {
      const x = ((Date.parse(d) - de) / largura) * 1000;
      return x >= 0 && x <= 1000 ? `M${x.toFixed(1)} 0V${altura}` : '';
    })
    .join('');
  const riscos = meses ? Array.from({ length: 11 }, (_, k) => `M${(((k + 1) / 12) * 1000).toFixed(1)} 0V${altura}`).join('') : '';

  return (
    <svg className={styles.barras} viewBox={`0 0 1000 ${altura}`} preserveAspectRatio="none" aria-hidden="true">
      {riscos ? <path className={styles.mes} d={riscos} /> : null}
      <path className={styles.base} d={`M0 ${altura}H1000`} />
      {tracos ? <path className={styles.tracos} d={tracos} /> : null}
    </svg>
  );
}

/**
 * As linguagens em trechos: uma barra dividida pelo tamanho de cada uma, um
 * degrau de branco por trecho (a paleta não tem outra coisa), e a legenda embaixo
 * com a mesma amostra ligando uma à outra. As três maiores têm nome; o resto vira
 * um último trecho, o mais apagado. Sem `titulo`, é só a barra.
 */
function Linguagens({ lista, titulo }: { lista: Repositorio['linguagens']; titulo?: string }) {
  const nomeadas = lista.slice(0, MAX_LINGUAGENS);
  const resto = Math.max(0, 1 - nomeadas.reduce((soma, l) => soma + l.fracao, 0));
  const trechos = resto >= 0.005 ? [...nomeadas.map((l) => l.fracao), resto] : nomeadas.map((l) => l.fracao);
  const barra = (
    <span className={styles.trechos} aria-hidden="true">
      {trechos.map((f, k) => (
        // o trecho é a posição dele na barra: não há identidade além dela
        <span key={k} style={{ flexGrow: f, '--tom': TONS[k], '--k': k } as React.CSSProperties} />
      ))}
    </span>
  );
  if (!titulo) return barra;

  return (
    <div className={styles.linguagens}>
      <span className={styles.rotulo}>{titulo}</span>
      {barra}
      <span className={styles.legenda}>
        {nomeadas.map((l, k) => (
          <span key={l.nome} className={styles.lingua}>
            <span className={styles.amostra} style={{ '--tom': TONS[k] } as React.CSSProperties} aria-hidden="true" />
            {l.nome}
            <span className={styles.fracao}>{porcento(l.fracao)}</span>
          </span>
        ))}
      </span>
    </div>
  );
}

/**
 * Os números do repositório. **Estrela e fork só aparecem quando existem**: um
 * "0" em cada projeto pessoal diria menos sobre o projeto do que sobre a contagem.
 */
function Dados({ repo }: { repo: Repositorio }) {
  const t = useT();
  const dados: [string, string | number][] = [
    [t.projetos.rotulos.commits, repo.commits],
    ...(repo.estrelas > 0 ? [[t.projetos.rotulos.estrelas, repo.estrelas] as [string, number]] : []),
    ...(repo.forks > 0 ? [[t.projetos.rotulos.forks, repo.forks] as [string, number]] : []),
    [t.projetos.rotulos.desde, anoMes(repo.criadoEm)],
    [t.projetos.rotulos.atualizado, anoMes(repo.atualizadoEm)],
  ];
  return (
    <dl className={styles.dados}>
      {dados.map(([rotulo, valor]) => (
        <div key={rotulo}>
          <dt>{rotulo}</dt>
          <dd>{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function Links({ repo }: { repo: Repositorio }) {
  const t = useT();
  return (
    <div className={styles.links}>
      <a className={styles.link} href={repo.url} target="_blank" rel="noreferrer">
        {t.projetos.codigo}
      </a>
      {repo.site ? (
        <a className={styles.link} href={urlExterna(repo.site)} target="_blank" rel="noreferrer">
          {t.projetos.aoVivo}
        </a>
      ) : null}
    </div>
  );
}

/**
 * A tela 1: o site do projeto rodando, numa caixa de 1280×720 que o `matrix3d` leva ao monitor (é um
 * monitor de verdade, sem `--zoom`). Pausada, a foto do site com o botão de rodar; esperando, o feixe.
 */
function TelaProjeto({
  repo,
  rodando,
  pausado,
  aoRodar,
  focavel,
}: {
  repo: Repositorio;
  rodando: boolean;
  pausado: boolean;
  aoRodar(): void;
  /** no setup, de longe, a tela é para ver: o site e o botão saem da tabulação (o leitor de tela continua lendo) */
  focavel: boolean;
}) {
  const t = useT();
  const nome = nomeLegivel(repo.nome);
  const site = urlExterna(repo.site ?? '') ?? '';
  // a `key` refaz a tela a cada projeto: o site anterior sai, e a espera recomeça
  return (
    <div className={`${styles.vista} ${styles.vistaTela}`} key={repo.id}>
      {rodando ? (
        <>
          {/* a espera: um feixe varre a malha de pontos até o site chegar por cima */}
          <span className={styles.espera}>
            <span className={styles.feixe} aria-hidden="true" />
            {t.projetos.carregando}
          </span>
          <iframe
            src={site}
            tabIndex={focavel ? undefined : -1}
            title={format(t.a11y.previa, { nome })}
            // o site é de outro lugar: roda os scripts dele, e nada além
            sandbox="allow-scripts allow-same-origin allow-popups"
            // aparece quando chega, por cima da espera; o estado é do nó, como o `hidden` das fotos
            onLoad={(e) => {
              e.currentTarget.dataset.pronto = '';
            }}
          />
        </>
      ) : pausado ? (
        <>
          <img
            src={`api/preview?repo=${encodeURIComponent(repo.id)}`}
            alt={format(t.a11y.previa, { nome })}
            // sem a foto, a moldura de 1px volta a aparecer, como em toda imagem da página
            onError={(e) => {
              e.currentTarget.hidden = true;
            }}
          />
          <button type="button" className={styles.tocar} onClick={aoRodar} tabIndex={focavel ? undefined : -1}>
            <span className={styles.seta} aria-hidden="true" />
            {t.projetos.rodarAoVivo}
          </button>
        </>
      ) : null}
    </div>
  );
}

/**
 * A tela 2: os números do projeto, em texto de verdade. Desenhada para ler no setup, onde a caixa
 * aparece a ~0,6× do tamanho: as medidas são em `cqi` da própria tela (`container-type`), então ela
 * fica igual na caixa de 640×360, no quadro plano e embaixo da cena no retrato.
 */
function TelaEstatisticas({ repo, janela }: { repo: Repositorio; janela: Janela }) {
  const t = useT();
  return (
    <div className={styles.numeros} key={repo.id}>
      <div className={styles.topo}>
        <span className={styles.dono}>{repo.id.split('/')[0]} /</span>
        {repo.arquivado ? <span className={comum.estado}>{t.projetos.arquivado}</span> : null}
      </div>
      <h3 className={styles.nome}>{nomeLegivel(repo.nome)}</h3>
      {repo.descricao ? <p className={styles.descricao}>{repo.descricao}</p> : null}
      {repo.linguagens.length ? <Linguagens lista={repo.linguagens} titulo={t.projetos.linguagens} /> : null}
      <Dados repo={repo} />
      <div className={styles.atividadeTela}>
        <span className={styles.rotulo}>{t.projetos.atividade}</span>
        <CodigoDeBarras datas={repo.datasRecentes} janela={janela} altura={40} meses />
      </div>
    </div>
  );
}

/** uma tela sem o dado: o estado da busca, ou o vazio, dentro da moldura */
function TelaSemDado({ estado }: { estado: SemDado }) {
  return (
    <EstadoRemoto estado={estado}>
      <span className={styles.telaVazia} />
    </EstadoRemoto>
  );
}

interface CanaisProps {
  /** os destaques que voltaram do GitHub com site, na ordem escolhida; vazio enquanto não chegam */
  repos: Repositorio[];
  janela: Janela | null;
  /** o estado da busca: sem o dado, as telas mostram o estado, e a cena sobe igual */
  estado: 'pronto' | SemDado;
  /** os ids escolhidos como destaque: os canais existem antes da resposta */
  ids: readonly string[];
  ativo: boolean;
}

/**
 * Os canais do setup: cada projeto em destaque é um canal, e trocar de canal troca as duas telas
 * juntas (o site rodando e os números dele). Os controles moram embaixo da cena, fora das telas:
 * os passos, a lista dos canais, a barra do site e os botões de ver de perto.
 *
 * **O site chega rodando**, sem clique, com os três freios de antes: só com a seção em cena; numa
 * máquina que a régua mede abaixo de `NIVEL_MINIMO`, a 30 quadros, ou com movimento reduzido, chega
 * **pausado** (a decisão é tomada uma vez, quando a seção entra); e quem pausa ou roda na mão decide
 * pelo resto da visita.
 *
 * **Com um canal só não há passos nem lista**, pela regra dos passos de Jogos e da Carreira.
 */
export function Canais({ repos, janela, estado, ids, ativo }: CanaisProps) {
  const t = useT();
  const reduzido = useReducedMotion();
  const [foco, setFoco] = useState(0);
  const [perto, setPerto] = useState<QualTela | null>(null);
  const [palco, setPalco] = useState<{ estado: EstadoPalco; retrato: boolean }>({ estado: 'carregando', retrato: false });
  const aoEstado = useCallback((estado: EstadoPalco, retrato: boolean) => setPalco({ estado, retrato }), []);
  /** o que quem visita pediu na mão; `null` deixa a decisão com a máquina */
  const [pedido, setPedido] = useState<boolean | null>(null);
  const [aguenta, setAguenta] = useState(true);
  // a régua é consultada uma vez por entrada, durante o render (ver `react.md`):
  // depois de rodar, `ativo === emCena`, e a condição não vale mais
  const [emCena, setEmCena] = useState(false);
  if (ativo !== emCena) {
    setEmCena(ativo);
    if (ativo) setAguenta(maquinaAguenta());
  }

  const total = Math.max(1, estado === 'pronto' ? repos.length : ids.length);
  const indice = Math.min(foco, total - 1);
  const repo = estado === 'pronto' ? repos[indice] : undefined;
  const nomes = estado === 'pronto' ? repos.map((r) => nomeLegivel(r.nome)) : ids.map((id) => nomeLegivel(id.split('/')[1] ?? id));
  const nome = nomes[indice] ?? '';
  const site = urlExterna(repo?.site ?? '') ?? '';
  const rodando = ativo && (pedido ?? (aguenta && !reduzido));
  const pausado = ativo && !rodando;

  const andar = useCallback((d: number) => setFoco((f) => Math.min(total - 1, Math.max(0, Math.min(f, total - 1) + d))), [total]);
  useArrowKeys(ativo && total > 1, andar);

  return (
    <div className={`${styles.sessao} ${styles.janela}`}>
      <PalcoSetup
        ativo={ativo}
        perto={perto}
        aoPerto={setPerto}
        aoEstado={aoEstado}
        nomes={{ projeto: format(t.a11y.telaProjeto, { nome }), estatisticas: format(t.a11y.telaEstatisticas, { nome }) }}
        projeto={repo ? <TelaProjeto repo={repo} rodando={rodando} pausado={pausado} aoRodar={() => setPedido(true)} focavel={palco.estado === 'plano' || perto === 'projeto'} /> : <TelaSemDado estado={estado === 'pronto' ? 'vazio' : estado} />}
        estatisticas={repo && janela ? <TelaEstatisticas repo={repo} janela={janela} /> : <TelaSemDado estado={estado === 'pronto' ? 'vazio' : estado} />}
      />

      {/* a troca de canal, para o leitor de tela: o nome do projeto que está nas telas */}
      <p className={comum.oculto} aria-live="polite">
        {format(t.a11y.canal, { nome })}
      </p>

      <div className={styles.controles}>
        {total > 1 ? (
          <div className={styles.canais}>
            <button type="button" className={comum.passo} aria-label={t.projetos.anterior} disabled={indice === 0} onClick={() => andar(-1)}>
              <span className={comum.ponta} data-lado="antes" aria-hidden="true" />
            </button>
            <div className={styles.abas} role="group" aria-label={t.a11y.destaques}>
              {nomes.map((n, i) => (
                <button key={n} type="button" className={styles.aba} aria-pressed={i === indice} onClick={() => setFoco(i)}>
                  <span className={styles.num} aria-hidden="true">
                    {posicao(i)}
                  </span>
                  {n}
                </button>
              ))}
            </div>
            <button type="button" className={comum.passo} aria-label={t.projetos.proximo} disabled={indice === total - 1} onClick={() => andar(1)}>
              <span className={comum.ponta} data-lado="depois" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        <div className={styles.barra}>
          {repo ? (
            <>
              <span className={styles.estado}>
                {/* "conectando" até o site chegar: quem troca é o CSS, pelo `data-pronto` do iframe */}
                {rodando ? <span className={styles.pulso} aria-hidden="true" /> : null}
                {rodando ? (
                  <>
                    <span className={styles.conectando}>{t.projetos.conectando}</span>
                    <span className={styles.noAr}>{t.projetos.rodando}</span>
                  </>
                ) : (
                  t.projetos.pausado
                )}
              </span>
              <span className={styles.url}>{enderecoDe(site)}</span>
              <span className={styles.risco} aria-hidden="true" />
              <button type="button" className={styles.link} onClick={() => setPedido(!rodando)}>
                {rodando ? t.projetos.pausar : t.projetos.rodar}
              </button>
              <Links repo={repo} />
            </>
          ) : (
            <span className={styles.risco} aria-hidden="true" />
          )}
          {/* o clique na tela é o atalho do mouse; o teclado e o leitor de tela chegam por aqui. Só com a
              cena (sem 3D não há de perto), e no retrato a tela dos números já está plana embaixo dela */}
          {palco.estado === '3d'
            ? (['projeto', 'estatisticas'] as const)
                .filter((q) => !(palco.retrato && q === 'estatisticas'))
                .map((q) => (
                  <button key={q} type="button" className={styles.link} onClick={() => setPerto(q)}>
                    {t.projetos.verDePerto[q]}
                  </button>
                ))
            : null}
        </div>
      </div>
    </div>
  );
}
