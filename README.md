# NextSaga

App instalável (PWA) para saber **onde assistir animes em Portugal**, com temporadas, episódios, dublagem pt-BR e legendas PT, Favoritos, Já vi e notificações. Interface em português do Brasil. Começa em Romance; outros géneros são só configuração (`shared/config.ts → GENRES`).

## Como funciona
- **GitHub Actions** (`update.yml`, só à mão: Actions → "Atualizar catálogo e publicar" → Run workflow): busca os animes na AniList, a disponibilidade em Portugal na Streaming Availability e na TMDB (JustWatch), monta `catalog.json`, calcula novidades, publica a app no **Cloudflare Pages** e envia notificações.
- **Cloudflare Pages Function** (`app/functions/api`, código em `worker/src`) guarda, num KV, a subscrição de notificações, Favoritos e Ajustes de cada telemóvel.
- Nada de sites piratas nem scraping: só AniList, Streaming Availability e TMDB.

## Segredos (GitHub → Settings → Secrets and variables → Actions)
| Nome | O que é |
|---|---|
| `SA_API_KEY` | Chave RapidAPI da Streaming Availability |
| `TMDB_TOKEN` | "API Read Access Token" da TMDB (gratuito) |
| `CLOUDFLARE_API_TOKEN` | Token Cloudflare com permissões *Cloudflare Pages: Edit* e *Workers KV Storage: Edit* |
| `CLOUDFLARE_ACCOUNT_ID` | Account ID da Cloudflare |
| `ADMIN_TOKEN` | Texto aleatório comprido (ex. 40+ caracteres). Protege o serviço e gera as chaves das notificações; **não mudar depois** ou as notificações têm de ser religadas |
| `GH_DISPATCH_TOKEN` | Opcional, para o botão "Atualizar catálogo agora" da app. Token *fine-grained* do GitHub só para este repositório, com a permissão **Actions: Read and write**. Depois de o pôr, correr a atualização 1 vez à mão. O botão só pode ser usado 1 vez a cada 12 horas |

O endereço real da app aparece no fim de cada execução do workflow (passo "Publicar no Cloudflare Pages").

## Instalar no telemóvel
- **Android (Chrome):** abrir o link → menu ⋮ → *Instalar app*.
- **iPhone (Safari, iOS 16.4+):** abrir o link → Compartilhar → *Adicionar à Tela de Início*. Abrir pelo ícone e ativar as notificações em Ajustes.

## Desenvolvimento
```
npm ci
npm test            # testes
npm run typecheck
npm run dev -w app  # app local (precisa de app/public/catalog.json)
```
Primeiros passos: correr o workflow **Sondar APIs** para confirmar limites, depois **Atualizar catálogo e publicar** com "Consultar já a disponibilidade" ligado.

Dados: [AniList](https://anilist.co), Streaming Availability, JustWatch via [TMDB](https://www.themoviedb.org). Este produto usa a API TMDB mas não é endossado nem certificado pela TMDB.
