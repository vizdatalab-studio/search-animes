# Catálogo de animes (PWA) — Plano de construção

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo:** PWA para 3 pessoas que mostra animes de romance disponíveis em Portugal, com onde ver, temporadas, episódios, dobragem pt-BR / legendas PT, Favoritos, Já vi e notificações push.

**Arquitetura:** Um processo em GitHub Actions (cron) consulta AniList e a Streaming Availability API, gera `catalog.json`, calcula as novidades face ao catálogo anterior e envia notificações push. A app (Vite + React) é estática no Cloudflare Pages e só lê `catalog.json`. Um Cloudflare Worker com KV guarda as subscrições push, Favoritos e definições de cada telemóvel, e a fila de notificações retidas por horas de silêncio.

**Tecnologia:** TypeScript, Node 22, Vitest, Vite + React + `vite-plugin-pwa`, `web-push` (no processo), Cloudflare Pages + Workers + KV (`wrangler`), GitHub Actions.

**Spec:** [Catálogo de animes de romance: design da primeira versão](https://claude.ai/artifact/HMXn2aqQQxSaZ4dcfdLsMp)

## Global Constraints

- País do catálogo: `pt`. Fuso das horas de silêncio: `Europe/Lisbon`.
- Texto da interface em português do Brasil (todo em `app/src/strings.ts`).
- Géneros configuráveis: `GENRES = ["Romance"]` em `shared/config.ts`; acrescentar um género não pode exigir mudar código além dessa lista.
- Nunca fazer scraping de serviços de streaming nem usar sites piratas; só AniList, Streaming Availability API e TMDB.
- Nenhuma chave de API no código da app nem no repositório: só em GitHub Secrets / Worker secrets.
- Idioma desconhecido mostra-se como "idioma a confirmar", nunca se adivinha.
- Custo zero: tudo nos planos gratuitos. Disponibilidade (Streaming Availability) só 1 vez por dia; AniList de 3 em 3 horas.
- Notificações: novos animes e dobragem nova → todas as pessoas; episódio novo e nova temporada → só quem tem o anime nos Favoritos. Cada tipo pode ser desligado; horas de silêncio por pessoa (por omissão 23:00–08:00).

## Review Focus

1. Anime com o mesmo nome em vários idiomas/temporadas (ex. "Kaguya-sama" S1/S2/S3) deve aparecer como **uma** série com contagem de temporadas certa.
2. Primeira execução sem catálogo anterior não pode enviar notificações de "anime novo" para todo o catálogo.
3. Falha ou limite esgotado da Streaming Availability API não pode apagar a disponibilidade do dia anterior (reutilizar a última).
4. Notificação retida por horas de silêncio que atravessam a meia-noite (23:00–08:00) deve ser enviada às 08:00, não perdida.
5. Subscrição push expirada (resposta 404/410) deve ser apagada, sem parar o envio às outras.

---

### Task 0: Repositório, contas e verificação das APIs

**Files:**
- Create: `package.json` (workspaces `scripts`, `app`, `worker`, `shared`), `tsconfig.base.json`, `.gitignore`, `README.md`
- Create: `scripts/probe/probe-availability.ts`, `scripts/probe/probe-anilist.ts`
- Create: `docs/superpowers/specs/2026-12-10-catalogo-animes-design.md` (cópia do design) e este plano em `docs/superpowers/plans/`

- [ ] **Step 1:** A dona do projeto cria conta RapidAPI e subscreve o plano gratuito da Streaming Availability API; guarda a chave como GitHub Secret `SA_API_KEY`.
- [ ] **Step 2:** Correr `probe-availability.ts` com `country=pt`, `show_type=series`, `catalogs` de serviços PT, `genres=animation`; registar em `docs/api-notes.md`: limite diário real, tamanho de página, nº de páginas para cobrir anime em PT, formato de `streamingOptions.pt[].audios/subtitles`, `seasonCount`, `episodeCount`, `expiresOn`.
- [ ] **Step 3:** Correr `probe-anilist.ts` (GraphQL `Page { media(type: ANIME, genre_in: ["Romance"], isAdult: false) }`); registar nº total de páginas e limite por minuto.
- [ ] **Step 4:** Se o nº de pedidos diários da Streaming Availability exceder o plano gratuito, parar e avisar a dona do projeto antes de continuar.
- [ ] **Step 5:** Commit `chore: scaffold repo and API notes`.

### Task 1: Tipos e configuração partilhados

**Files:** Create `shared/types.ts`, `shared/config.ts`

**Interfaces — Produces:**
```ts
export type ServiceId = string;
export interface WatchOption { service: ServiceId; serviceName: string; link: string; dubPtBr: boolean | null; subPt: boolean | null; expiresOn?: string }
export interface Series {
  id: string;            // AniList id da primeira temporada TV
  title: string; altTitles: string[]; cover: string; genres: string[];
  seasons: number; episodes: number | null;
  status: "RELEASING" | "FINISHED" | "NOT_YET_RELEASED" | "HIATUS" | "CANCELLED";
  nextEpisode?: { episode: number; airingAt: number };   // da temporada em curso
  upcomingSeason?: { anilistId: number; startDate?: string };
  where: WatchOption[];
}
export interface Catalog { generatedAt: string; country: "pt"; series: Series[] }
export type EventKind = "dub" | "episode" | "season-announced" | "season-premiere" | "new-series";
export interface CatalogEvent { kind: EventKind; seriesId: string; title: string; detail?: string }
export interface Prefs { id: string; subscription: unknown; favorites: string[]; types: Record<EventKind, boolean>; quiet: { start: string; end: string }; tz: string }
```
`config.ts`: `GENRES`, `COUNTRY = "pt"`, `TZ = "Europe/Lisbon"`, `DEFAULT_QUIET = { start: "23:00", end: "08:00" }`.

- [ ] Typecheck `npx tsc -p shared` passa; commit.

### Task 2: Cliente AniList e agrupamento de temporadas

**Files:** Create `scripts/catalog/anilist.ts`, `scripts/catalog/group-seasons.ts`; Test `scripts/catalog/group-seasons.test.ts`

**Interfaces — Produces:** `fetchAnilist(genres: string[]): Promise<AniMedia[]>`; `groupSeasons(media: AniMedia[]): Omit<Series, "where">[]`

- [ ] **Teste** `groups sequels into one series`: três `AniMedia` TV ligadas por `SEQUEL`/`PREQUEL` → 1 série, `seasons === 3`, `episodes` = soma, `id` = id da raiz.
- [ ] **Teste** `ignores movies and OVAs for season count`: formato `MOVIE` ligado → `seasons` inalterado.
- [ ] **Teste** `announced sequel becomes upcomingSeason`: sequela `NOT_YET_RELEASED` → `upcomingSeason.anilistId` definido e `seasons` não conta.
- [ ] Implementar: grafo só com formatos `TV`/`TV_SHORT`/`ONA`; raiz = sem prequela nesse conjunto. `fetchAnilist` pagina com pausa para respeitar o limite por minuto registado na Task 0.
- [ ] `npx vitest run scripts/catalog/group-seasons.test.ts` → PASS; commit.

### Task 3: Disponibilidade em Portugal e correspondência de títulos

**Files:** Create `scripts/catalog/availability.ts`, `scripts/catalog/match.ts`; Test `scripts/catalog/match.test.ts`, `scripts/catalog/availability.test.ts`

**Interfaces — Produces:** `fetchAvailability(key: string): Promise<SAShow[]>`; `toWatchOptions(show: SAShow): WatchOption[]`; `matchSeries(series, shows): Map<string, SAShow>`

- [ ] **Teste** `toWatchOptions flags pt-BR dub`: áudio `{language:"por", region:"BRA"}` → `dubPtBr: true`; sem áudio `por` → `false`; lista de áudios ausente → `null`.
- [ ] **Teste** `toWatchOptions flags PT subtitles`: legenda `por` (qualquer região) → `subPt: true`.
- [ ] **Teste** `matches by normalized title and year`: "Horimiya" (2021) casa com "HORIMIYA" 2021 e não com "Horimiya" 2010; casa por `altTitles` (romaji/inglês).
- [ ] Implementar: normalizar (minúsculas, sem acentos/pontuação), ano ±1. Séries sem correspondência ficam fora do catálogo (não há onde ver em PT).
- [ ] Testes PASS; commit.

### Task 4: Construir catálogo, reutilizar disponibilidade e calcular novidades

**Files:** Create `scripts/catalog/build.ts` (entrada), `scripts/catalog/diff.ts`; Test `scripts/catalog/diff.test.ts`, `scripts/catalog/build.test.ts`

**Interfaces — Produces:** `buildCatalog(opts: { refreshAvailability: boolean; previous: Catalog | null; cachedShows: SAShow[] | null }): Promise<{ catalog: Catalog; shows: SAShow[] }>`; `diffCatalogs(prev: Catalog | null, next: Catalog): CatalogEvent[]`. Escreve `out/catalog.json`, `out/availability-cache.json`, `out/events.json`.

- [ ] **Teste** `no events on first run`: `diffCatalogs(null, cat)` → `[]`.
- [ ] **Teste** `new-series`: série só em `next` → 1 evento `new-series`.
- [ ] **Teste** `dub`: `WatchOption` passou de `dubPtBr:false|null` para `true` → evento `dub` com `detail` = nome do serviço.
- [ ] **Teste** `episode`: `nextEpisode.episode` subiu de 5 para 6 → evento `episode`, `detail: "5"` (o que já saiu).
- [ ] **Teste** `season-announced` e `season-premiere`: `upcomingSeason` aparece → anunciado; `seasons` sobe → estreia.
- [ ] **Teste** `keeps yesterday availability when API fails`: `fetchAvailability` rejeita → usa `cachedShows`, catálogo não fica vazio.
- [ ] Implementar; `npm run catalog` corre ponta a ponta com chaves reais e gera ficheiros; commit.

### Task 5: Worker de subscrições e preferências

**Files:** Create `worker/src/index.ts`, `worker/wrangler.toml` (KV `PREFS`), Test `worker/src/index.test.ts` (Vitest + `@cloudflare/vitest-pool-workers`)

**Interfaces — Produces (HTTP):**
- `PUT /prefs/:id` corpo `Prefs` → 204 (público, CORS para o domínio da app)
- `DELETE /prefs/:id` → 204
- `GET /admin/prefs` → `Prefs[]` (cabeçalho `Authorization: Bearer ${ADMIN_TOKEN}`)
- `GET/PUT /admin/pending/:id` → `CatalogEvent[]` (mesma autorização)
- `DELETE /admin/prefs/:id` (mesma autorização)

- [ ] **Testes:** guardar e ler prefs; `/admin/*` sem token → 401; `PUT /prefs` com corpo inválido → 400; máximo 20 registos (proteção simples para 3 pessoas) → 429.
- [ ] Implementar; testes PASS; commit.

### Task 6: Envio de notificações

**Files:** Create `scripts/notify/select.ts`, `scripts/notify/send.ts`; Test `scripts/notify/select.test.ts`, `scripts/notify/send.test.ts`

**Interfaces — Produces:** `selectFor(events: CatalogEvent[], prefs: Prefs): CatalogEvent[]`; `inQuietHours(now: Date, quiet, tz): boolean`; `runNotify(events, api, push, now): Promise<void>`

- [ ] **Teste** `episode only for favorites` e `new-series for everyone`; tipo desligado em `prefs.types` → filtrado.
- [ ] **Teste** `quiet hours across midnight`: 23:00–08:00, 02:00 Lisboa → `true`; 08:00 → `false`; 22:59 → `false`.
- [ ] **Teste** `queues during quiet hours and flushes later`: em silêncio guarda em `pending`; execução seguinte fora de silêncio envia pendentes + novos e limpa a fila.
- [ ] **Teste** `groups many events`: mais de 3 eventos para a mesma pessoa → 1 notificação "N novidades".
- [ ] **Teste** `removes expired subscription`: `web-push` lança `statusCode 410` → chama `DELETE /admin/prefs/:id` e continua com as outras.
- [ ] Textos das notificações em pt-BR, em `shared/notify-strings.ts`. Testes PASS; commit.

### Task 7: App PWA

**Files:** Create `app/` (Vite React TS): `src/App.tsx`, `src/components/AnimeCard.tsx`, `src/components/Filters.tsx`, `src/components/Settings.tsx`, `src/lib/storage.ts`, `src/lib/push.ts`, `src/lib/filter.ts`, `src/strings.ts`, `public/icons/*`, `vite.config.ts` (`vite-plugin-pwa`, `display: "standalone"`, `lang: "pt-BR"`); Test `src/lib/filter.test.ts`, `src/lib/storage.test.ts`

**Interfaces — Consumes:** `Catalog` de `/catalog.json`; Worker `PUT /prefs/:id`.

- [ ] **Teste** `filter.ts`: pesquisa ignora acentos e maiúsculas e procura em `altTitles`; filtros "Dublado pt-BR", "Legendado", serviço, género, "Favoritos", "Esconder já vistos" combinam-se com E.
- [ ] **Teste** `storage.ts`: Favorito/Já vi persistem em `localStorage`; id do aparelho gerado uma vez (`crypto.randomUUID`).
- [ ] Ecrãs: lista com cartão (capa, título, "N temporadas · M episódios", serviços como botões-link, etiquetas 🎧 pt-BR / 💬 PT / "idioma a confirmar"); Definições (ligar notificações, interruptor por tipo, horas de silêncio). No iPhone sem instalação, Definições mostra instruções "Adicionar à Tela de Início" em vez do botão de notificações.
- [ ] Mudança em Favoritos ou Definições chama `PUT /prefs/:id` se as notificações estiverem ligadas.
- [ ] Rodapé com crédito de dados (AniList, Streaming Availability, TMDB/JustWatch se usado).
- [ ] Usar a skill `run` para abrir a app e tirar capturas no telemóvel (viewport 390×844) e desktop; testes PASS; commit.

### Task 8: Automação e publicação

**Files:** Create `.github/workflows/update.yml`, `.github/workflows/test.yml`

- [ ] `test.yml`: em cada push, `npm ci && npm test && npm run typecheck`.
- [ ] `update.yml`: cron `0 */3 * * *`; passo 1 descarrega `catalog.json` e `availability-cache.json` publicados (anterior); passo 2 `npm run catalog` com `refreshAvailability` só na execução das 03:00 UTC; passo 3 `npm run notify`; passo 4 `npm run build -w app` + `wrangler pages deploy`. Secrets: `SA_API_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `ADMIN_TOKEN`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
- [ ] A dona do projeto cria conta Cloudflare gratuita e um token de API; publica-se o Worker (`wrangler deploy`).
- [ ] Executar o workflow manualmente; verificar que o link abre no Android e no iPhone, que instalar no ecrã inicial funciona e que chega uma notificação de teste.
- [ ] Commit; README com o link da app e os passos de instalação para as três.
