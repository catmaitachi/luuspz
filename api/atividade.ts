import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Atividade } from '../src/data/types.js';
import { agregar, buscarViewer } from './_agregar.js';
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
 * As contas do ano moram em `_agregar.ts`, que `api/estatisticas` também usa: a
 * seção só desenha. As linguagens saíram em 01/12/2026: aparecem por projeto, de
 * `api/github`.
 */

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (metodoInvalido(req, res)) return;
  const env = ambiente(['GITHUB_TOKEN']);
  if ('falta' in env) return falha(res, 500, `variavel:${env.falta}`);

  try {
    const v = await buscarViewer(env.vars.GITHUB_TOKEN);

    const dados: Atividade = agregar(v);
    // uma hora: o calendário é do dia, e ninguém precisa do commit de cinco minutos atrás
    json(res, dados, 3600);
  } catch (e) {
    const erro = e instanceof Error && e.message.startsWith('github:') ? e.message : 'github:rede';
    falha(res, 502, erro);
  }
}
