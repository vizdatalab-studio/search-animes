# Notas das APIs

## Streaming Availability API (RapidAPI, plano Basic)
- Endpoint: `GET https://streaming-availability.p.rapidapi.com/shows/search/filters`
- Cabeçalhos: `X-RapidAPI-Key: $SA_API_KEY`, `X-RapidAPI-Host: streaming-availability.p.rapidapi.com`
- Parâmetros usados: `country=pt&show_type=series&series_granularity=show&genres=animation&show_original_language=ja&order_by=original_title&cursor=…`
- 20 resultados por página com `series_granularity=show`. Paginação: `hasMore`, `nextCursor`.
- Formato (do cliente oficial `streaming-availability@4.5.0`): `Show { id, title, originalTitle, firstAirYear, seasonCount, episodeCount, streamingOptions: { pt: StreamingOption[] } }`;
  `StreamingOption { service: { id, name }, type: "subscription"|"free"|"rent"|"buy"|"addon", link, audios: {language, region?}[], subtitles: { closedCaptions, locale: {language, region?} }[], expiresOn?: unix_s }`.
  Idiomas em ISO 639-2 (`por`), regiões em ISO 3166 alpha-3 (`BRA`, `PRT`).
- Só se faz 1 varrimento por dia (execução das 03:00 UTC). O nº real de páginas e o limite diário confirmam-se no workflow `Sondar APIs` (Actions → Sondar APIs → Run workflow) e devem ser anotados aqui.

## AniList (GraphQL, sem chave)
- `https://graphql.anilist.co`. Limite documentado: 90 pedidos/min (por vezes reduzido a 30/min). O cliente faz pausa de 2,1 s entre páginas e respeita `Retry-After` em 429.
- Consulta: `Page(perPage: 50) { media(type: ANIME, genre_in: GENRES, isAdult: false) }` com `relations` para agrupar temporadas.

## Nota sobre este ambiente
A sandbox onde o código foi escrito não alcança a AniList e não tem a chave SA; por isso as sondas correm no GitHub Actions.

## TMDB (fonte extra de "onde assistir", dados JustWatch)
- Token de leitura v4 (gratuito) em `TMDB_TOKEN` (GitHub Secret). Sem token, a TMDB é simplesmente ignorada.
- `GET /3/search/tv?query=…` → escolhe resultado de animação japonesa com ano ±1; `GET /3/tv/{id}/watch/providers` → `results.PT` (`flatrate`, `free`, `ads`).
- Não indica áudio nem legendas: essas opções aparecem como "idioma a confirmar". O link é a página TMDB/JustWatch do título.
- Atualiza 1 vez por dia, com a Streaming Availability; a cache fica em `tmdb-cache.json`. A app tem de mostrar a atribuição "Dados de onde assistir: JustWatch via TMDB".
