// Mede quantas páginas de anime dos géneros configurados existem na AniList e o limite por minuto.
import { GENRES } from "../../shared/config";

const query = `query ($genres: [String]) { Page(page: 1, perPage: 50) { pageInfo { total lastPage perPage } media(type: ANIME, genre_in: $genres, isAdult: false) { id } } }`;
const res = await fetch("https://graphql.anilist.co", {
  method: "POST",
  headers: { "Content-Type": "application/json", Accept: "application/json" },
  body: JSON.stringify({ query, variables: { genres: GENRES } }),
});
const body = (await res.json()) as any;
console.log("status", res.status);
console.log("x-ratelimit-limit", res.headers.get("x-ratelimit-limit"));
console.log("x-ratelimit-remaining", res.headers.get("x-ratelimit-remaining"));
console.log("pageInfo", JSON.stringify(body?.data?.Page?.pageInfo));
