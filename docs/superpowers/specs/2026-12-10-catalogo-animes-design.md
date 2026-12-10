# Catálogo de animes de romance: design da primeira versão

Cópia do documento aprovado pela Katia em 2026-12-10 (original: https://claude.ai/artifact/HMXn2aqQQxSaZ4dcfdLsMp).

## Objetivo
Uma app para 3 pessoas em Portugal encontrarem rapidamente animes de romance que podem ver legalmente, e saberem logo onde ver, quantas temporadas e episódios têm, e se há dobragem em português do Brasil ou legendas em português.

## O que a primeira versão faz
- Mostra o catálogo de animes de romance **disponíveis em Portugal** nos serviços de streaming.
- Para cada anime: nome, imagem, número de temporadas, número de episódios, e cada serviço onde está, com link direto e indicação de **Dobrado pt-BR** e/ou **Legendado PT**.
- Pesquisa por nome e filtros: só dobrados pt-BR, só legendados, por serviço.
- Cada pessoa pode marcar animes como **Favorito** e **Já vi**. A lista fica guardada no próprio telemóvel, sem login.
- O catálogo atualiza-se sozinho.
- Interface da app em **português do Brasil**.
- **Notificações** no telemóvel. Novos animes avisam todas; episódios novos só avisam quem marcou esse anime como Favorito.

Tipos de notificação na primeira versão:
1. Dobragem pt-BR chegou a um anime que só tinha legendas.
2. Episódio novo de um Favorito.
3. Nova temporada de um Favorito: quando é anunciada e no dia da estreia.
4. Anime de romance novo no catálogo de Portugal.

Cada pessoa tem um ecrã de definições para ligar ou desligar cada tipo e escolher horas de silêncio (por exemplo, nada entre as 23h e as 8h).

## O que fica de fora (por agora)
- Contas, login e listas partilhadas entre as três.
- Notificações por email, Telegram ou outros canais fora da app.
- Outros géneros além de romance. A app e o processo de atualização devem permitir acrescentar um género só por configuração (com filtro por género na app).
- Scraping de sites ou apps de streaming e qualquer site pirata.
- Aviso de que um Favorito vai sair de um serviço, e resumo semanal das novidades.

## Formato
App web instalável (PWA), para telemóveis mistos Android/iPhone, sem conta de programador Apple.

## Como funciona
1. Processo agendado (de 3 em 3 horas) consulta as fontes, junta tudo e gera um ficheiro com o catálogo.
2. A app só lê esse ficheiro; nenhuma chave de API no telemóvel.
3. Favoritos e Já vi ficam no armazenamento do browser.
4. Notificações push: compara o catálogo novo com o anterior e envia uma notificação por novidade, agrupando se forem muitas. No iPhone só depois de adicionar ao ecrã principal (iOS 16.4+). Um pequeno serviço gratuito guarda o endereço de notificação e os Favoritos de cada telemóvel.

## Fontes de dados
| Dado | Fonte | Notas |
|---|---|---|
| Lista de animes, nome, imagem, episódios, próximo episódio | AniList | Cada temporada é uma entrada; agrupam-se numa série. |
| Onde ver em Portugal, link, áudio e legendas | Streaming Availability API | Plano com limite diário. |
| Reserva para "onde ver" | TMDB (JustWatch) | Não indica dobragem. |

Risco principal: a informação de dobragem pode faltar. A app mostra "idioma a confirmar" em vez de adivinhar.

Custo previsto: zero.
