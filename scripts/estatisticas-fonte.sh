#!/bin/sh
# Refaz api/_fonte.ts: a IBM Plex Mono (OFL) recortada nos glifos que o SVG das
# estatísticas usa, em woff2 e base64. SVG aberto como imagem não carrega fonte
# de fora, então ela vai dentro dele.
#
# Precisa do pyftsubset (pip install fonttools brotli) no PATH.
# Mudou um texto de `github` em pt.json/en.json? Rode de novo.
#
# uso: sh scripts/estatisticas-fonte.sh
set -eu
cd "$(dirname "$0")/.."
command -v pyftsubset >/dev/null || { echo "falta o pyftsubset: pip install fonttools brotli" >&2; exit 1; }

ORIGEM=assets-src/plex
URL=https://raw.githubusercontent.com/IBM/plex/v6.4.0/IBM-Plex-Mono/fonts/complete/woff2
mkdir -p "$ORIGEM"
for peso in Light Regular; do
  [ -f "$ORIGEM/IBMPlexMono-$peso.woff2" ] || curl -fsSL "$URL/IBMPlexMono-$peso.woff2" -o "$ORIGEM/IBMPlexMono-$peso.woff2"
done

# os textos do SVG, nas duas línguas, em maiúscula e minúscula, o alfabeto inteiro
# (os meses e a data do pico vêm do Intl, e não do JSON: "jun", "dez") e os números
TEXTO=$(node -e "
const t = ['pt', 'en'].map((l) => JSON.stringify(require('./src/content/' + l + '.json').github)).join(' ');
const a = 'abcdefghijklmnopqrstuvwxyz';
const todos = t + t.toUpperCase() + a + a.toUpperCase() + '0123456789.,·%—–-/ ';
process.stdout.write([...new Set(todos)].sort().join(''));
")

TMP=$(mktemp -d)
pyftsubset "$ORIGEM/IBMPlexMono-Light.woff2" --text='0123456789.,' --flavor=woff2 --output-file="$TMP/300.woff2"
pyftsubset "$ORIGEM/IBMPlexMono-Regular.woff2" --text="$TEXTO" --flavor=woff2 --output-file="$TMP/400.woff2"

{
  echo '// gerado por scripts/estatisticas-fonte.sh: não edite à mão'
  echo '// IBM Plex Mono, SIL Open Font License 1.1 (https://github.com/IBM/plex)'
  echo "export const PLEX_MONO_300 = '$(base64 < "$TMP/300.woff2" | tr -d '\n')';"
  echo "export const PLEX_MONO_400 = '$(base64 < "$TMP/400.woff2" | tr -d '\n')';"
  echo '/** os caracteres do recorte de 400, para o check:estatisticas conferir o que o SVG desenha */'
  node -e "process.stdout.write('export const GLIFOS = ' + JSON.stringify(process.argv[1]) + ';\\n')" "$TEXTO"
} > api/_fonte.ts
rm -r "$TMP"
wc -c api/_fonte.ts
