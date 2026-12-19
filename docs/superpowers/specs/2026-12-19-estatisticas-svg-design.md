# Estatísticas do GitHub em SVG, para o README do perfil

Design curto, aprovado pelo Lucas em 19/12/2026.

## Intenção

As estatísticas gerais do GitHub (o cartaz dos commits e o céu do ano, hoje no alto de Projetos) vão
morar no README do perfil (`catmaitachi/Catmaitachi`), atualizadas sozinhas, sem commit e sem gravar
GIF. O site vira o fornecedor: uma função da Vercel devolve a imagem. Tirar as estatísticas do site é
outra tarefa, depois desta.

## Objetivos

- `luuspz.dev/api/estatisticas` devolve um SVG no visual do site: o cartaz (commits do ano e a ficha:
  contribuições, dias com código, maior sequência, dia mais cheio, repositórios, desde) e o céu de
  53 × 7 dias.
- Tema e idioma por parâmetro: `?tema=claro|escuro` e `?lang=pt|en` (padrão: escuro, pt).
- Os números saem da mesma conta que a `api/atividade` usa.

## Não-objetivos

- Mexer na seção de Projetos do site.
- Qualquer parâmetro que escolha a conta: a conta é sempre a do token (`viewer`).

## Anti-objetivos (falhou mesmo funcionando)

- Imagem quebrada no README quando a API do GitHub cair.
- Texto na fonte reserva, porque a Plex Mono não carregou.
- Tema errado: SVG escuro no GitHub claro.
- O endpoint servir de porta para usar o token em outra consulta.

## Restrições

- O GitHub serve a imagem por um proxy com cache e tira script do SVG: animação só em CSS.
- Um `prefers-color-scheme` dentro do SVG segue o sistema, não o tema do GitHub. Por isso o tema é
  parâmetro e o README usa `<picture>` com `<source media="(prefers-color-scheme: dark)">`, que o
  GitHub resolve pelo tema dele.
- SVG aberto como imagem não carrega fonte de fora: a IBM Plex Mono (OFL) vai embutida em base64,
  recortada só nos glifos usados.
- Parte da `main` (o que está no ar), não da `nova-direcao`.

## Abordagens

- **SVG montado como texto numa função da Vercel** (escolhida): sem dependência nova, nítido, anima,
  poucos KB, e o token fica onde já está.
- PNG gerado no servidor (satori/resvg): perde a animação e a nitidez, e traz dependência pesada.
- SVG gerado por uma Action no repositório do perfil: um commit por dia e o token também no GitHub.

## O que ficou decidido

1. `api/_agregar.ts`: a conta da `api/atividade` (dias, total, commits, dias ativos, maior sequência,
   pico, repositórios, desde) vira função pura, e as duas funções a usam.
2. `api/estatisticas.ts`: monta o SVG, com cache para o proxy (`s-maxage`, `stale-while-revalidate`,
   `stale-if-error`) e, se o GitHub falhar, um SVG reserva com status 200.
3. `npm run check:estatisticas`: gera o SVG com dados de exemplo (ano vazio, números grandes) e
   confere estrutura, ausência de script e limite de tamanho.
4. README do perfil: `<picture>` com as duas versões de tema, uma por idioma.

## O que fica para quem constrói

- O desenho exato do cartaz e do céu dentro do SVG, a partir de `Gerais.tsx` e `CeuDoAno.tsx`.
- Os tempos de cache e o limite de tamanho.
- Onde mora o recorte da fonte (o original em `assets-src/`, fora do git).
