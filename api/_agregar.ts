import type { Atividade } from '../src/data/types.js';

/**
 * O último ano no GitHub de quem é dono do token, já contado. Mora aqui para
 * que `api/atividade` (o site) e `api/estatisticas` (o README) nunca discordem.
 */
export const CONSULTA = `query {
  viewer {
    createdAt
    repositories(ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false, first: 100) {
      nodes { languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } } }
    }
    contributionsCollection {
      totalCommitContributions
      totalRepositoriesWithContributedCommits
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
    }
  }
}`;

export interface Viewer {
  createdAt: string;
  repositories: { nodes: { languages: { edges: { size: number; node: { name: string } }[] } | null }[] };
  contributionsCollection: {
    totalCommitContributions: number;
    totalRepositoriesWithContributedCommits: number;
    contributionCalendar: {
      totalContributions: number;
      weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
    };
  };
}

/** Lança `github:<status>`, `github:vazio` ou o erro de rede, para quem chama decidir a resposta. */
export async function buscarViewer(token: string): Promise<Viewer> {
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      authorization: `bearer ${token}`,
      'content-type': 'application/json',
      // a API do GitHub recusa requisição sem user-agent
      'user-agent': 'portifolio',
    },
    body: JSON.stringify({ query: CONSULTA }),
  });
  if (!r.ok) throw new Error(`github:${r.status}`);
  const v = ((await r.json()) as { data?: { viewer?: Viewer } }).data?.viewer;
  if (!v) throw new Error('github:vazio');
  return v;
}

/** O ano sem as linguagens: os ícones delas são buscados só pela `api/atividade`. */
export type Ano = Omit<Atividade, 'linguagens'>;

export function agregar(v: Viewer): Ano {
  const c = v.contributionsCollection;
  const dias: [string, number][] = c.contributionCalendar.weeks.flatMap((w) =>
    w.contributionDays.map((d): [string, number] => [d.date, d.contributionCount]),
  );

  let maiorSequencia = 0;
  let seguidos = 0;
  let pico = { data: dias[0]?.[0] ?? '', contribuicoes: 0 };
  for (const [data, n] of dias) {
    seguidos = n > 0 ? seguidos + 1 : 0;
    maiorSequencia = Math.max(maiorSequencia, seguidos);
    if (n > pico.contribuicoes) pico = { data, contribuicoes: n };
  }

  return {
    dias,
    total: c.contributionCalendar.totalContributions,
    commits: c.totalCommitContributions,
    diasAtivos: dias.filter(([, n]) => n > 0).length,
    maiorSequencia,
    pico,
    repositorios: c.totalRepositoriesWithContributedCommits,
    desde: v.createdAt.slice(0, 4),
  };
}
