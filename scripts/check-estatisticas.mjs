/**
 * Confere as estatísticas do GitHub em SVG (`api/estatisticas`): a conta do ano,
 * o desenho e os parâmetros.
 *
 * uso: npm run check:estatisticas
 */
import assert from 'node:assert/strict';
import { build } from 'esbuild';

async function carregar(caminho) {
  const { outputFiles } = await build({
    entryPoints: [caminho],
    bundle: true,
    format: 'esm',
    write: false,
    platform: 'neutral',
    logLevel: 'silent',
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
}

let falhas = 0;
let total = 0;

/** uma seção por módulo: se ele não carrega, a seção inteira falha */
async function secao(nome, fn) {
  const testes = [];
  try {
    await fn((rotulo, corpo) => testes.push([rotulo, corpo]));
  } catch (e) {
    falhas++;
    console.error(`✗ ${nome}: não carregou — ${String(e.message).split('\n')[0]}`);
    return;
  }
  for (const [rotulo, corpo] of testes) {
    total++;
    try {
      await corpo();
    } catch (e) {
      falhas++;
      console.error(`✗ ${nome} › ${rotulo}\n    ${String(e.message).split('\n').join('\n    ')}`);
    }
  }
  if (!falhas) console.log(`ok ${nome}`);
}

const dia = (i) => new Date(Date.UTC(2025, 11, 1 + i)).toISOString().slice(0, 10);
const viewer = (contagens) => ({
  createdAt: '2019-05-01T10:00:00Z',
  contributionsCollection: {
    totalCommitContributions: 9,
    totalRepositoriesWithContributedCommits: 2,
    contributionCalendar: {
      totalContributions: contagens.reduce((a, b) => a + b, 0),
      weeks: [{ contributionDays: contagens.map((n, i) => ({ date: dia(i), contributionCount: n })) }],
    },
  },
});

await secao('agregar', async (teste) => {
  const { agregar } = await carregar('api/_agregar.ts');
  teste('contas do ano', () => {
    const a = agregar(viewer([0, 3, 5, 0, 1]));
    assert.equal(a.diasAtivos, 3);
    assert.equal(a.maiorSequencia, 2);
    assert.deepEqual(a.pico, { data: dia(2), contribuicoes: 5 });
    assert.equal(a.total, 9);
    assert.equal(a.commits, 9);
    assert.equal(a.repositorios, 2);
  });
  teste('ano vazio', () => {
    const a = agregar(viewer([0, 0, 0]));
    assert.equal(a.maiorSequencia, 0);
    assert.equal(a.pico.contribuicoes, 0);
    assert.equal(a.diasAtivos, 0);
  });
  teste('desde', () => assert.equal(agregar(viewer([1])).desde, '2019'));
});

await secao('svg', async (teste) => {
  const { agregar } = await carregar('api/_agregar.ts');
  const { desenhar, reserva } = await carregar('api/_svg.ts');
  // 367 dias: a semana de hoje pela metade, como o GitHub devolve
  const ano = (f) => agregar(viewer(Array.from({ length: 367 }, (_, i) => f(i))));
  const cheio = { ...ano((i) => (i * 7) % 11), commits: 12345 };
  const vazio = ano(() => 0);
  const limpo = (svg) => {
    assert.match(svg, /^<svg[^>]+viewBox="/);
    assert.match(svg, /@font-face/);
    for (const proibido of [/<script/i, /\son[a-z]+=/i, /href="http/i, /NaN/, /undefined/]) assert.doesNotMatch(svg, proibido);
    assert.ok(Buffer.byteLength(svg) < 100_000, `${Buffer.byteLength(svg)} bytes`);
  };

  teste('limpo e pequeno', () => {
    for (const tema of ['claro', 'escuro']) for (const lang of ['pt', 'en']) limpo(desenhar(cheio, tema, lang));
  });
  teste('uma estrela por dia, com a semana pela metade', () =>
    assert.equal(desenhar(cheio, 'escuro', 'pt').match(/<circle/g).length, 367));
  teste('número grande formatado', () => {
    assert.match(desenhar(cheio, 'escuro', 'pt'), /12\.345/);
    assert.match(desenhar(cheio, 'escuro', 'en'), /12,345/);
  });
  teste('textos da língua', () => {
    assert.match(desenhar(cheio, 'escuro', 'pt'), /commits no último ano/);
    assert.match(desenhar(cheio, 'escuro', 'en'), /commits in the last year/);
  });
  teste('ano vazio', () => limpo(desenhar(vazio, 'escuro', 'pt')));
  teste('temas', () => {
    assert.match(desenhar(cheio, 'escuro', 'pt'), /fill="#0a0a0a"/);
    assert.match(desenhar(cheio, 'claro', 'pt'), /fill="#fff"/);
  });
  teste('reserva', () => {
    const r = reserva('escuro', 'pt');
    limpo(r);
    assert.match(r, /commits no último ano/);
  });
});

await secao('opcoes', async (teste) => {
  const { opcoes } = await carregar('api/estatisticas.ts');
  teste('padrão', () => assert.deepEqual(opcoes('/api/estatisticas'), { tema: 'escuro', lang: 'pt' }));
  teste('sem url', () => assert.deepEqual(opcoes(undefined), { tema: 'escuro', lang: 'pt' }));
  teste('tema e língua', () => assert.deepEqual(opcoes('/api/estatisticas?tema=claro&lang=en'), { tema: 'claro', lang: 'en' }));
  teste('valor estranho cai no padrão', () =>
    assert.deepEqual(opcoes('/api/estatisticas?tema=CLARO&lang=xx&usuario=x'), { tema: 'escuro', lang: 'pt' }));
  teste('repetido vale o primeiro', () => assert.deepEqual(opcoes('/api/estatisticas?tema=claro&tema=escuro'), { tema: 'claro', lang: 'pt' }));
});

await secao('fonte e resposta', async (teste) => {
  const { agregar } = await carregar('api/_agregar.ts');
  const { desenhar, reserva } = await carregar('api/_svg.ts');
  const { GLIFOS } = await carregar('api/_fonte.ts');
  const { default: handler } = await carregar('api/estatisticas.ts');
  // um ano inteiro (todos os meses no eixo) e o pico em dezembro ("4 de dez.")
  const ano = agregar(viewer(Array.from({ length: 367 }, (_, i) => (i * 7) % 11)));

  teste('todo glifo desenhado está na fonte', () => {
    const faltam = new Set();
    for (const svg of [desenhar(ano, 'escuro', 'pt'), desenhar(ano, 'escuro', 'en'), reserva('claro', 'pt')]) {
      for (const [, t] of svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)) {
        for (const c of t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')) {
          // o rótulo grande é text-transform: uppercase, então a maiúscula também precisa estar lá
          for (const g of [c, c.toUpperCase()]) if (!GLIFOS.includes(g)) faltam.add(g);
        }
      }
    }
    assert.deepEqual([...faltam], []);
  });

  teste('cache sem promessa que a reserva desfaz', async () => {
    const fetchAntes = globalThis.fetch;
    const tokenAntes = process.env.GITHUB_TOKEN;
    globalThis.fetch = async () => new Response(JSON.stringify({ data: { viewer: { ...viewer([1, 2]), repositories: { nodes: [] } } } }));
    process.env.GITHUB_TOKEN = 'teste';
    let cabecalhos;
    try {
      await handler({ method: 'GET', url: '/api/estatisticas' }, { writeHead: (_, h) => (cabecalhos = h), end: () => {} });
    } finally {
      globalThis.fetch = fetchAntes;
      if (tokenAntes === undefined) delete process.env.GITHUB_TOKEN;
      else process.env.GITHUB_TOKEN = tokenAntes;
    }
    assert.equal(cabecalhos['content-type'], 'image/svg+xml; charset=utf-8');
    assert.doesNotMatch(cabecalhos['cache-control'], /stale-if-error/);
  });
});

console.log(falhas ? `\n${falhas} falha(s) em ${total} testes` : `\n${total} testes, todos ok`);
process.exit(falhas ? 1 : 0);
