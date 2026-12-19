<div align="center">

**[luuspz.dev](https://luuspz.dev)**

![React](https://img.shields.io/badge/React-000000?style=flat-square&logo=react&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-000000?style=flat-square&logo=typescript&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-000000?style=flat-square&logo=vite&logoColor=white) ![Claude Code](https://img.shields.io/badge/Claude%20Code-000000?style=flat-square&logo=claude&logoColor=white)

</div>

Meu site pessoal: quem eu sou, do que eu gosto (música, jogos e filmes, lidos ao vivo), o que eu
construo e por onde passei. É uma SPA de temática espacial, em português e inglês.

## O projeto por dentro

```
├─ api/                 funções sem servidor (Vercel): Spotify, Steam, Letterboxd, GitHub e outras
├─ public/              o que é servido como está
├─ scripts/             utilitários de linha de comando (checagens, modelos 3D, token do Spotify)
└─ src/                 a interface, o motor de cena em canvas e as cenas 3D
```

As camadas e as decisões estão em [CLAUDE.md](./CLAUDE.md) e em [`.claude/rules/`](./.claude/rules/).

## Rodando

```bash
npm install
npm run dev
```

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Checagem de tipos + build de produção |
| `npm run preview` | Serve o build local |
| `npm run lint` | Só a checagem de tipos |
| `npm run check:i18n` | Confere se `pt.json` e `en.json` continuam paralelos |

## Editando o conteúdo

Todo o texto e os dados do site vivem em [`src/content/`](./src/content/):

* [`pt.json`](./src/content/pt.json) e [`en.json`](./src/content/en.json): todo o texto, nos dois idiomas;
* [`shared.json`](./src/content/shared.json): o que não muda entre idiomas;
* [`assets.ts`](./src/content/assets.ts): registro das imagens.

O passo a passo está em [`conteudo.md`](./.claude/rules/conteudo.md).
