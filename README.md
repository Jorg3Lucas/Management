# MIR4 Ranking Ops

Painel administrativo para sincronizar o ranking do fórum oficial do MIR4, acompanhar guerras e deslocamentos entre
servidores e controlar quem acessa cada servidor. Todos os servidores vêm com a coleta ativa por padrão.

## O que está implementado

- **Sincronização real do fórum** (`forum.mir4global.com/rank`): poder, posição, personagem e clã, por servidor, com
  paginação de 100 jogadores. Cada execução fica registrada em `sync_runs`.
- **Servidores**: todos os 68 servidores publicados no ranking, com chave de grupo e mundo corretas, e a coleta ativa
  por padrão; qualquer um pode ser desativado.
- **Usuários e acesso**: admin cria contas, define papel (administrador/operador) e marca servidor por servidor. O
  operador é administrador dos servidores liberados: escolhe um deles nas páginas de gestão e trabalha só dentro dele;
  as consultas e as ações validam o acesso no servidor.
- **Edição manual**: poder atual, nome, clã, classe, nível, observações. Toda mudança entra no histórico de poder. A
  opção **proteger contra sincronização** impede que o coletor sobrescreva o registro.
- **Guerras**: registre início/fim e o servidor onde a batalha aconteceu (pode ser diferente do servidor do jogador).
  O painel soma tempo total, tempo em andamento, tempo por servidor e histórico por jogador.
- **Clãs e diplomacia**: clãs viram registro próprio (nome normalizado + aliases), cada servidor marca o clã como
  **aliado, neutro ou inimigo**, e as trocas de clã dos jogadores ficam registradas com data e origem. Filtro por
  postura no ranking e histórico na ficha do jogador.
- **Times por servidor**: agrupe clãs em times (blocos de aliança) e acompanhe clãs, membros, poder total e maior
  poder de cada time; o jogador entra no time do clã.
- **World Boss**: cada encontro é registrado por data e horário no servidor; o painel semanal mostra os membros dos
  clãs aliados em uma matriz de presenças, com total e percentual por jogador, contador por encontro e histórico por
  semana.
- **Servidor casa e transferências**: o mesmo nome em servidores diferentes é o mesmo jogador; a troca de servidor é
  confirmada na sincronização (sem aprovação) e o tempo de guerra é somado entre os personagens.
- **Administração por servidor e auditoria**: quem tem um servidor liberado administra as ferramentas daquele servidor
  (clãs, times, castelo, salários, CE, World Boss) e toda alteração administrativa é registrada em `/audit`.
- **Poder máximo**: o pico é mantido em `characters.peak_power` (sync ou edição manual) e cada variação é registrada
  em `power_history`.
- **Automação**: rodada diária de **todos os servidores às 17h (horário de Brasília)**, dentro do próprio processo
  Next; `POST /api/sync` com `Authorization: Bearer $SYNC_TOKEN` ou sessão de admin; CLI `npm run sync`.

## Stack e requisitos

- Node.js **24+** (usa o módulo nativo `node:sqlite`, sem dependência nativa).
- Next.js 16 (App Router, Server Actions), React 19, TypeScript.
- Banco SQLite local em `data/mir4.db`.

## Como rodar

```bash
npm install
cp .env.example .env.local   # ajuste ADMIN_PASSWORD e SYNC_TOKEN
npm run dev
```

Acesse `http://localhost:3000`.

No primeiro boot o banco é criado, os 68 servidores são cadastrados e um admin é gerado:

- usuário: `admin`
- senha: valor de `ADMIN_PASSWORD` (padrão `admin123`)

**Troque a senha em Usuários → admin → Redefinir senha antes de expor o painel.**

Build de produção:

```bash
npm run build
npm start
```

## Sincronização

URL usada por servidor:

```
https://forum.mir4global.com/rank?ranktype=1&worldgroupid=<grupo>&worldid=<mundo>&loaded=1&page=<n>
```

- `SYNC_MAX_PAGES` (padrão 10) limita a coleta a 1.000 jogadores por servidor (10 páginas de 100).
- `SYNC_DELAY_MS` (padrão 400) evita rajadas de requisições.
- O coletor faz upsert por `(servidor, nome)`, registra histórico quando o poder muda e atualiza o pico.
- Jogadores que saem da janela do top não são removidos: o histórico continua válido.
- Ranking vazio/em compilação é registrado como `empty`, e falha de rede/HTTP como `error`, sem apagar dados.

CLI:

```bash
npm run sync --all          # todos os 68 servidores
npm run sync                # apenas os servidores ativos (sync_enabled)
npm run sync -- EU011 EU021 # servidores específicos
```

### Rodada diária automática

O servidor Next inicia um agendador no boot (`instrumentation.ts` → `lib/scheduler.ts`) que sincroniza **todos os
servidores publicados**, habilitados ou não, **todos os dias às 17:00 de Brasília** (`America/Sao_Paulo`).

- `SYNC_DAILY_HOUR` (padrão `17`) muda o horário da rodada.
- `SYNC_DAILY_ENABLED=0` desliga a rodada automática (útil em desenvolvimento).
- Se o processo subir depois das 17h e a rodada do dia não tiver rodado, ela é executada na hora (janela de 6h).
- As execuções aparecem no histórico de `/sync` com a origem `agendado`.

Em produção o agendador só funciona com um processo Node de longa duração (`npm start`); em ambientes serverless use
um cron externo chamando a CLI ou a rota:

```
0 20 * * * cd /caminho/do/projeto && npm run sync --all   # 20:00 UTC = 17:00 em Brasília
```

## Controle de acesso

- `ADMIN`: vê todos os servidores, gerencia servidores e usuários, pode sincronizar e mesclar clãs.
- `USER`: vê somente os servidores marcados em **Usuários → servidor → Servidores liberados**.
- Dentro de cada servidor o usuário pode ser **dono** ou **editor**: os dois usam as ferramentas de gestão do servidor
  (clãs, times, castelo, salários, CE, World Boss) e editam jogadores e guerras, sempre limitados aos servidores dele.
  Sem papel de edição o acesso é somente leitura.
- Toda alteração administrativa entra em **Auditoria** (autor, alvo, servidor e detalhe).
- Sessões expiram em 7 dias; redefinir senha ou desativar a conta encerra as sessões abertas.
- Não é possível desativar/remover o próprio acesso nem ficar sem administrador ativo.

## Clãs e diplomacia

- O nome do clã vem do fórum e é comparado por chave normalizada (caixa, espaços e caracteres invisíveis), então
  variações de grafia não criam clãs duplicados. Em **Clãs → Nomes variantes** o admin mescla uma grafia na outra: os
  personagens, o histórico e as posturas são reapontados e o nome antigo vira alias.
- **Postura por servidor**: aliado, neutro ou inimigo (ou sem postura). A marcação vale apenas para aquele servidor;
  o mesmo clã pode ser inimigo em um servidor e neutro em outro.
- **Trocas de clã** são registradas automaticamente quando o sync vê outro clã para um jogador, e também na edição
  manual. Cada registro guarda clã anterior, clã novo, origem (`sync`/`manual`) e data.
- Cada linha de `/clans` mostra membros, poder total e maior poder do clã, calculados do ranking sincronizado.

## Times por servidor

- Times são **por servidor**: o mesmo clã pode estar em times diferentes (ou em nenhum) em cada servidor.
- O vínculo é clã → time. O jogador entra no time do clã automaticamente, então o painel acompanha trocas de clã e
  novas sincronizações sem trabalho manual.
- O painel de `/times` mostra por time: clãs vinculados, jogadores, poder total e maior poder. Clãs sem time ficam
  listados para vinculação, e cada clã leva junto a postura diplomática do servidor.
- Remover um time devolve os clãs para "sem time" (o vínculo é apagado em cascata; nenhum jogador é tocado).

## Servidor casa e transferências

- Cada personagem continua sendo um registro por servidor; a identidade do jogador (`players`) atravessa servidores
  pelo nome normalizado. Assim o jogador pode ter um personagem em cada servidor sem perder o histórico.
- **Servidor casa** (`players.home_server_id`) é definido no primeiro registro e pode ser alterado na ficha do jogador
  (admin, dono ou editor do servidor) ou automaticamente quando uma transferência é detectada.
- **Detecção**: quando um personagem novo aparece em um servidor e o mesmo jogador foi visto em outro nos últimos 30
  dias, a transferência é registrada já confirmada e o servidor casa passa a ser o novo servidor; não há etapa de
  aprovação.
- `/transfers` mostra o histórico das transferências detectadas e aplicadas automaticamente.
- A ficha mostra o **tempo de guerra consolidado** (todos os personagens do jogador), o tempo de cada personagem e as
  transferências registradas.
- Personagens antigos (anteriores à tabela `players`) são ligados na primeira carga da ficha ou de `/transfers`.

## O que o fórum não entrega

O ranking público traz posição, personagem, clã e poder. **Classe e nível** não existem nessa fonte — são editáveis
manualmente. **Guerras** também não são expostas pelo fórum: o tempo em guerra é registrado na ficha do jogador
(início/fim), inclusive quando ele luta em outro servidor. Sem esse registro manual não há como inferir a guerra pelo
ranking.

## Estrutura

```
app/            páginas e server actions (login, dashboard, ranking, guerras, servidores, usuários, sync)
components/     shell, navegação, tabelas auxiliares e formulários
lib/            banco, autenticação, consultas, sincronizador e parser do fórum
scripts/        CLI de sincronização
data/           SQLite local (fora do git)
```

## Armazenamento na VPS

O que ocupa espaço, medido neste repositório: `node_modules` ~390 MB, `.next` ~410 MB (347 MB disso é cache do
`next dev`), banco ~50 MB com ~195 mil linhas de histórico. O banco é o único item que cresce sozinho, porque cada
rodada grava o poder de quem mudou e uma linha de execução por servidor.

```bash
npm run clean     # apaga .next/cache, .next/dev e tsconfig.tsbuildinfo (recriados no próximo build)
npm run compact   # poda o histórico antigo e roda VACUUM no banco
```

- `npm run clean` só precisa de novo `npm run build` depois; nada do app é afetado.
- `npm run compact` precisa de acesso exclusivo ao banco: pare o app antes
  (`pm2 stop mir4-ranking && npm run compact && pm2 start mir4-ranking`).
- A poda também roda automática no boot e ao fim de cada rodada diária; as páginas liberadas são reaproveitadas pelos
  próximos syncs, então o arquivo para de crescer em vez de continuar subindo.
- Retenção configurável: `HISTORY_RETENTION_DAYS` (padrão 180) para `power_history` e `SYNC_RUNS_RETENTION_DAYS`
  (padrão 60) para `sync_runs`; `0` mantém tudo. Personagens, guerras, territórios, times e auditoria não são
  podados.
- Em VPS apertada, rode o build e apague `node_modules/.cache` e `.next/cache` depois; se precisar de mais, o build
  pode ser feito fora da VPS e enviado com `rsync` (`.next`, `package.json`, `package-lock.json` e `public`).

## Salário e bot em tempo real

As regras do voto semanal seguem o bot (`src/core/salary-utils.js` no repositório do bot):

- A base do salário é em **Darksteel (DS)**. O membro escolhe **0%, 25%, 50%, 75% ou 100%** para pedra amarela e o mesmo para roxa; a soma não passa de 100% e o resto é pago em DS.
- Pedras são compradas pelo preço da loja de clã do painel: amarela = 2.000 DS + 160 pontos de clã; roxa = 4.500 DS + 375 pontos de clã. O DS que não fecha uma pedra inteira fica em DS.
- A semana do salário vai de **quinta a quarta** (mesma chave do bot: a data da quinta).

Cada servidor tem a sua cópia do bot e o **seu próprio token**, gerado em `/salaries` (card **Bot do Discord deste servidor**). O token identifica o servidor: votos, enquete e SSE ficam separados por servidor. Gerar um token novo invalida o anterior; revogar desliga o bot daquele servidor.

O bot e o painel conversam por HTTP + SSE:

| Rota | Quem chama | O que faz |
|------|-----------|-----------|
| `POST /api/salary/votes` | bot (Bearer token do servidor) | Recebe `{ userId, userName, discordName, rankedName, yellowPercent, purplePercent, week }`, valida o voto, grava em `salary_poll_votes` e aplica no elenco da semana do servidor quando o nome do personagem ou do Discord bate |
| `POST /api/salary/poll` | bot (Bearer token do servidor) | Recebe `{ status: "open"\|"closed", week, pollClosesAt }` ou `{ event: "votes-reset", week }` |
| `GET /api/salary/events` | painel (sessão + `?server=EU11`) ou bot (`?token=`) | Fluxo SSE do servidor com `snapshot`, `vote`, `poll`, `votes-reset` e `member-update` |
| `GET /api/salary/votes?server=EU11&week=AAAA-MM-DD` | painel (admin) ou bot | Votos gravados na semana do servidor |
| `GET /api/salary/state` | painel ou bot | Snapshot com estado da enquete, votos e médias |
| `GET /api/salary/poll` | painel ou bot | Estado atual da enquete |

O lado do bot já está adaptado no repositório `Jorg3Lucas/dsadsa` (branch `eu11`): `src/handlers/salary-bridge.js` empurra os eventos e o snapshot do boot para o painel, e `src/handlers/salary-panel-sync.js` escuta o SSE do painel e reflete no Discord as edições de voto feitas em `/salaries` (só do servidor igual a `SERVER_CODE`). `bot-bridge/salary-bridge.mjs` é só uma cópia de referência.

No `.env` do bot, copie o bloco que aparece no card do servidor em `/salaries`:

```
SITE_URL=https://painel.exemplo.com
SERVER_CODE=EU11
SALARY_BRIDGE_TOKEN=<token do servidor gerado em /salaries>
```

Cada evento `vote`, `poll` e `votes-reset` do bot vira uma chamada ao painel. As telas de `/salaries` abertas recebem o evento por SSE e se atualizam sozinhas. Edições feitas no painel também entram no mesmo fluxo SSE e atualizam o voto no Discord (enquete + planilha).

## API do ranking para bots externos

Um bot externo lê o último ranking salvo no painel (não depende do fórum no momento da leitura):

| Rota | O que devolve |
|------|---------------|
| `GET /api/ranking` | Ranking completo de todos os servidores, sem limite de jogadores |
| `GET /api/ranking?server=EU011` | Apenas um servidor (aceita vários códigos separados por vírgula) |
| `GET /api/ranking?limit=500` | Limite opcional de jogadores por servidor |

Token: gere em **Sincronização → API do ranking (bots)** e copie o bloco pronto para o `.env` do bot. O token do
`.env` do painel (`RANKING_API_TOKEN`, ou `SYNC_TOKEN` se vazio) também vale. Autenticação:
`Authorization: Bearer <token>` ou sessão de admin.

Cada servidor vem com `code`, `label`, `group`, `lastSyncAt`, `lastSyncStatus`, `totalPlayers` e `players`
(`rank`, `name`, `clan`, `clanStance`, `className`, `level`, `power`, `peakPower`, `lastSeenAt`), ordenado pela posição
do último sync. Jogadores marcados como `gone_at` ficam de fora. Exemplo:

```bash
curl -H "Authorization: Bearer $RANKING_API_TOKEN" "https://painel.exemplo.com/api/ranking?server=EU11&limit=50"
```

## Limitações

- O parser depende do HTML do fórum; se a Wemade mudar o layout, ajuste `lib/mir4/forum.ts`.
- `node:sqlite` ainda é experimental no Node — aparece um aviso no console, sem impacto funcional.
- Sincronizar 68 servidores de uma vez gera 68 × N requisições ao fórum (dezenas de minutos com a janela de 1.000
  jogadores). É o que a rodada diária faz; controle o ritmo com `SYNC_DELAY_MS` e `SYNC_MAX_PAGES`.
- Este projeto é uma ferramenta interna e não tem vínculo com a Wemade/MIR4.
