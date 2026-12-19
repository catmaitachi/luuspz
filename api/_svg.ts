import type { Ano } from './_agregar.js';
import { PLEX_MONO_300, PLEX_MONO_400 } from './_fonte.js';

/**
 * As estatísticas do GitHub como SVG, para o README do perfil: o cartaz (os
 * commits do ano e a ficha) e o céu do ano, do jeito da seção do site
 * (`src/sections/github/`). Puro: recebe o ano já contado e devolve o texto.
 *
 * O GitHub mostra a imagem por um `<img>`, que não roda script nem carrega nada
 * de fora: a fonte vai em base64, e a entrada é só CSS. O tema é parâmetro, e não
 * `prefers-color-scheme`, porque dentro do SVG ele segue o sistema, e não o tema
 * do GitHub; o README escolhe a versão com `<picture>`.
 */

export type Tema = 'claro' | 'escuro';
export type Lang = 'pt' | 'en';

/** copiado de `github` em src/content/{pt,en}.json: `api/` não importa o conteúdo */
const TEXTOS = {
  pt: {
    commits: 'commits no último ano',
    contribuicoes: 'contribuições',
    diasAtivos: 'dias com código',
    maiorSequencia: 'maior sequência',
    pico: 'dia mais cheio',
    repositorios: 'repositórios com commits',
    desde: 'no GitHub desde',
    dias: '{n} dias',
    ano: 'o último ano, um ponto por dia',
    menos: 'menos',
    mais: 'mais',
    a11y: '{c} commits e {n} contribuições no último ano',
  },
  en: {
    commits: 'commits in the last year',
    contribuicoes: 'contributions',
    diasAtivos: 'days with code',
    maiorSequencia: 'longest streak',
    pico: 'busiest day',
    repositorios: 'repositories with commits',
    desde: 'on GitHub since',
    dias: '{n} days',
    ano: 'the last year, one dot per day',
    menos: 'less',
    mais: 'more',
    a11y: '{c} commits and {n} contributions in the last year',
  },
};

const LOCALE: Record<Lang, string> = { pt: 'pt-BR', en: 'en' };

const W = 860;
const M = 32;
/** o chanfro dos cantos de cima à esquerda e de baixo à direita, como no site */
const C = 14;
/** o passo do céu: 53 semanas cabem entre as margens */
const P = 15;
const CEU_Y = 214;
const H = CEU_Y + 7 * P + 62;

/** Plex Mono: todo glifo tem 0,6 em de avanço */
const largura = (texto: string, fs: number, ls: number) => texto.length * (0.6 * fs + ls) - ls;

const escapar = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const n2 = (x: number) => Math.round(x * 100) / 100;

function estilo(): string {
  return `
@font-face{font-family:Plex;font-weight:300;src:url(data:font/woff2;base64,${PLEX_MONO_300}) format('woff2')}
@font-face{font-family:Plex;font-weight:400;src:url(data:font/woff2;base64,${PLEX_MONO_400}) format('woff2')}
text{font-family:Plex,ui-monospace,Menlo,monospace}
.g{font-weight:300;font-size:112px;letter-spacing:-2px}
.r{font-size:11px;letter-spacing:3px;text-transform:uppercase}
.f{font-size:12px;letter-spacing:1.7px}
.m{font-size:9px;letter-spacing:2px}
.enche{animation:enche 1.6s cubic-bezier(.33,1,.68,1) .2s both}
.l{animation:chega .6s cubic-bezier(.22,1,.36,1) both}
.s{animation:acende .9s cubic-bezier(.22,1,.36,1) both}
.feixe{transform:translateX(${W}px);animation:varre 1.3s cubic-bezier(.45,0,.3,1) .3s backwards}
@keyframes enche{from{transform:translateY(120px)}}
@keyframes chega{from{opacity:0;transform:translateY(4px)}}
@keyframes acende{from{opacity:0}}
@keyframes varre{from{transform:translateX(-60px)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;
}

function montar(d: Ano | null, tema: Tema, lang: Lang): string {
  const t = TEXTOS[lang];
  const tinta = tema === 'escuro' ? '#fff' : '#0a0a0a';
  const fundo = tema === 'escuro' ? '#0a0a0a' : '#fff';
  const num = new Intl.NumberFormat(LOCALE[lang]);
  const dataCurta = new Intl.DateTimeFormat(LOCALE[lang], { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const nomeMes = new Intl.DateTimeFormat(LOCALE[lang], { month: 'short', timeZone: 'UTC' });
  const p: string[] = [];

  // o cartaz: o número em contorno que se enche de baixo para cima
  const grande = d ? num.format(d.commits) : '—';
  const yG = 40 + 88;
  p.push(`<clipPath id="enche"><rect class="enche" x="0" y="20" width="${W / 2}" height="130"/></clipPath>`);
  if (d) {
    p.push(`<text class="g" x="${M - 4}" y="${yG}" fill="none" stroke="${tinta}" stroke-opacity=".36">${grande}</text>`);
    p.push(`<text class="g" x="${M - 4}" y="${yG}" fill="${tinta}" clip-path="url(#enche)">${grande}</text>`);
  } else {
    p.push(`<text class="f" x="${M}" y="${yG}" fill="${tinta}" fill-opacity=".5" style="font-size:64px">—</text>`);
  }
  p.push(`<text class="r" x="${M}" y="${yG + 30}" fill="${tinta}" fill-opacity=".5">${escapar(t.commits)}</text>`);

  // a ficha: rótulo e valor ligados por um pontilhado
  const ficha: [string, string][] = [
    [t.contribuicoes, d ? num.format(d.total) : '—'],
    [t.diasAtivos, d ? num.format(d.diasAtivos) : '—'],
    [t.maiorSequencia, d ? t.dias.replace('{n}', num.format(d.maiorSequencia)) : '—'],
    [
      t.pico,
      d && d.pico.contribuicoes
        ? `${num.format(d.pico.contribuicoes)} · ${dataCurta.format(new Date(`${d.pico.data}T12:00Z`))}`
        : '—',
    ],
    [t.repositorios, d ? num.format(d.repositorios) : '—'],
    [t.desde, d ? d.desde : '—'],
  ];
  const x0 = 470;
  const x1 = W - M;
  ficha.forEach(([rotulo, valor], i) => {
    const y = 58 + i * 23;
    const a = x0 + largura(rotulo, 12, 1.7) + 10;
    const b = x1 - largura(valor, 12, 1.7) - 10;
    p.push(
      `<g class="l" style="animation-delay:${450 + i * 80}ms">` +
        `<text class="f" x="${x0}" y="${y}" fill="${tinta}" fill-opacity=".5">${escapar(rotulo)}</text>` +
        (b > a
          ? `<line x1="${n2(a)}" y1="${y - 3}" x2="${n2(b)}" y2="${y - 3}" stroke="${tinta}" stroke-opacity=".24" stroke-dasharray="1 3"/>`
          : '') +
        `<text class="f" x="${x1}" y="${y}" text-anchor="end" fill="${tinta}">${escapar(valor)}</text>` +
        `</g>`,
    );
  });

  // o céu: uma estrela por dia, a semana numa coluna, e a coluna acende atrás do feixe
  const dias: [string, number][] = d ? d.dias : Array.from({ length: 371 }, () => ['', 0]);
  const max = Math.max(1, ...dias.map((x) => x[1]));
  const semanas: string[][] = [];
  let mesAntes = -1;
  let semanaDoRotulo = -9;
  dias.forEach(([data, n], i) => {
    const w = Math.floor(i / 7);
    const dd = i % 7;
    if (d && dd === 0) {
      const mes = Number(data.slice(5, 7));
      // um rótulo por mês, e nunca dois encostados: o primeiro mês pode ter só uma semana
      if (mes !== mesAntes && w - semanaDoRotulo >= 3) {
        const nome = nomeMes.format(new Date(`${data}T12:00Z`)).replace('.', '');
        p.push(`<text class="m" x="${M + w * P + 2}" y="${CEU_Y - 8}" fill="${tinta}" fill-opacity=".4">${escapar(nome)}</text>`);
        semanaDoRotulo = w;
      }
      mesAntes = mes;
    }
    const f = n ? Math.sqrt(n / max) : 0;
    const r = (n ? 1.4 + f * 4.2 : 0.9) * (P / 16);
    const a = n ? 0.35 + f * 0.65 : 0.12;
    (semanas[w] ??= []).push(
      `<circle cx="${n2(M + w * P + P / 2)}" cy="${n2(CEU_Y + dd * P + P / 2)}" r="${n2(r)}" fill-opacity="${n2(a)}"/>`,
    );
  });
  p.push(
    `<g fill="${tinta}">` +
      semanas.map((s, w) => `<g class="s" style="animation-delay:${300 + w * 22}ms">${s.join('')}</g>`).join('') +
      `</g>`,
  );
  p.push(
    `<linearGradient id="feixe"><stop offset="0" stop-color="${tinta}" stop-opacity="0"/>` +
      `<stop offset=".85" stop-color="${tinta}" stop-opacity=".16"/><stop offset="1" stop-color="${tinta}" stop-opacity="0"/></linearGradient>`,
    `<rect class="feixe" x="0" y="${CEU_Y - 20}" width="60" height="${7 * P + 24}" fill="url(#feixe)"/>`,
  );

  // a legenda: o que é o céu, e a escala de brilho (as bolinhas são rect, para `<circle` contar só os dias)
  const yL = CEU_Y + 7 * P + 30;
  p.push(`<text class="m" x="${M}" y="${yL}" fill="${tinta}" fill-opacity=".4">${escapar(t.ano)}</text>`);
  const xMais = x1 - largura(t.mais, 9, 2);
  const xBolas = xMais - 10 - 4 * 10;
  p.push(`<text class="m" x="${n2(xMais)}" y="${yL}" fill="${tinta}" fill-opacity=".4">${escapar(t.mais)}</text>`);
  [0.15, 0.4, 0.7, 1].forEach((o, i) =>
    p.push(`<rect x="${n2(xBolas + i * 10 + 1)}" y="${yL - 6}" width="6" height="6" rx="3" fill="${tinta}" fill-opacity="${o}"/>`),
  );
  p.push(`<text class="m" x="${n2(xBolas - 8)}" y="${yL}" text-anchor="end" fill="${tinta}" fill-opacity=".4">${escapar(t.menos)}</text>`);

  const rotulo = d ? t.a11y.replace('{c}', num.format(d.commits)).replace('{n}', num.format(d.total)) : t.commits;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapar(rotulo)}">` +
    `<title>${escapar(rotulo)}</title><style>${estilo()}</style>` +
    `<path d="M${C} .5H${W - 0.5}V${H - C}L${W - C} ${H - 0.5}H.5V${C}Z" fill="${fundo}" stroke="${tinta}" stroke-opacity=".14"/>` +
    p.join('') +
    `</svg>`
  );
}

export function desenhar(d: Ano, tema: Tema, lang: Lang): string {
  return montar(d, tema, lang);
}

/** O cartaz sem os números e o céu apagado: o GitHub caiu, e a imagem não pode quebrar. */
export function reserva(tema: Tema, lang: Lang): string {
  return montar(null, tema, lang);
}
