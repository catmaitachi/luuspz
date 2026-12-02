import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Atividade } from '../src/data/types.js';
import { ambiente, falha, json, metodoInvalido } from './_resposta.js';

/**
 * O último ano no GitHub, para as estatísticas gerais no alto de Projetos.
 *
 * **De quem é a conta é o token que diz** (`viewer`), e não um parâmetro: com o
 * login na query, qualquer um usaria o token do site para consultar qualquer
 * perfil. É o mesmo `GITHUB_TOKEN` de `api/github`, e uma chamada só à GraphQL
 * traz o calendário e as contagens.
 *
 * **O que é privado só entra como número.** O calendário conta as contribuições
 * em repositório privado sem dizer onde: a página é pública.
 *
 * As contas (sequência, dias ativos, pico) moram aqui, e não na seção, que só
 * desenha. As linguagens saíram em 01/12/2026: aparecem por projeto, de `api/github`.
 */

const CONSULTA = `query {
  viewer {
    createdAt
    contributionsCollection {
      totalCommitContributions
      totalRepositoriesWithContributedCommits
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
    }
  }
}`;

interface Resposta {
  data?: {
    viewer: {
      createdAt: string;
      contributionsCollection: {
        totalCommitContributions: number;
        totalRepositoriesWithContributedCommits: number;
        contributionCalendar: {
          totalContributions: number;
          weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
        };
      };
    };
  };
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (metodoInvalido(req, res)) return;
  const env = ambiente(['GITHUB_TOKEN']);
  if ('falta' in env) return falha(res, 500, `variavel:${env.falta}`);

  try {
    const r = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        authorization: `bearer ${env.vars.GITHUB_TOKEN}`,
        'content-type': 'application/json',
        // a API do GitHub recusa requisição sem user-agent
        'user-agent': 'portifolio',
      },
      body: JSON.stringify({ query: CONSULTA }),
    });
    if (!r.ok) return falha(res, 502, `github:${r.status}`);
    const v = ((await r.json()) as Resposta).data?.viewer;
    if (!v) return falha(res, 502, 'github:vazio');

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

    const dados: Atividade = {
      dias,
      total: c.contributionCalendar.totalContributions,
      commits: c.totalCommitContributions,
      diasAtivos: dias.filter(([, n]) => n > 0).length,
      maiorSequencia,
      pico,
      repositorios: c.totalRepositoriesWithContributedCommits,
      desde: v.createdAt.slice(0, 4),
    };
    // uma hora: o calendário é do dia, e ninguém precisa do commit de cinco minutos atrás
    json(res, dados, 3600);
  } catch {
    falha(res, 502, 'github:rede');
  }
}
