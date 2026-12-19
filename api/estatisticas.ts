import type { IncomingMessage, ServerResponse } from 'node:http';
import { agregar, buscarViewer } from './_agregar.js';
import { ambiente, metodoInvalido } from './_resposta.js';
import { desenhar, type Lang, reserva, type Tema } from './_svg.js';

/**
 * As estatísticas do GitHub como imagem, para o README do perfil
 * (`<img src="https://luuspz.dev/api/estatisticas?tema=claro&lang=en">`).
 *
 * A conta é a do token (`viewer`), como na `api/atividade`: os únicos parâmetros
 * são o tema e a língua, e um valor que não for exatamente um dos aceitos cai no
 * padrão, sem erro.
 *
 * **A imagem nunca quebra.** O GitHub a serve por um proxy com cache, e um erro
 * ali vira ícone de imagem quebrada no perfil. Se o GitHub falhar ou o token
 * faltar, sai o cartaz sem números, com 200 e cache curto, e o erro vai só para o
 * log.
 */

export function opcoes(url: string | undefined): { tema: Tema; lang: Lang } {
  const q = new URL(url ?? '/', 'http://x').searchParams;
  return {
    tema: q.get('tema') === 'claro' ? 'claro' : 'escuro',
    lang: q.get('lang') === 'en' ? 'en' : 'pt',
  };
}

function svg(res: ServerResponse, corpo: string, cache: string): void {
  res.writeHead(200, { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': cache });
  res.end(corpo);
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (metodoInvalido(req, res)) return;
  const { tema, lang } = opcoes(req.url);
  try {
    const env = ambiente(['GITHUB_TOKEN']);
    if ('falta' in env) throw new Error(`variavel:${env.falta}`);
    const ano = agregar(await buscarViewer(env.vars.GITHUB_TOKEN));
    // uma hora fresco e um dia servindo o velho enquanto busca. Sem stale-if-error: a falha
    // responde 200 com a reserva, então a CDN nunca vê o erro que o ativaria
    svg(res, desenhar(ano, tema, lang), 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400');
  } catch (e) {
    console.error('estatisticas:', e instanceof Error ? e.message : e);
    svg(res, reserva(tema, lang), 'public, max-age=300, s-maxage=300');
  }
}
