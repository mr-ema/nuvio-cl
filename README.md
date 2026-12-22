# nuvio-cl

Nuvio plugin repository with Latino streaming scrapers for movies and TV shows.

## Install in Nuvio

1. Open **Nuvio** → **Settings** → **Content & Discovery** → **Plugins** → **Add Repository**.
2. Paste the raw manifest URL:

   ```
   https://raw.githubusercontent.com/mr-ema/nuvio-cl/main/manifest.json
   ```

3. Tap **Refresh**, then enable the providers you want.

## Providers

`manifest.json` lists **15** providers:

| Provider | ID | Types |
| --- | --- | --- |
| Cinemitas | `cinemitas` | movie, tv |
| Pelis182 | `pelis182` | movie, tv |
| AnimeAV1 | `animeav1` | movie, tv |
| AnimeGratis | `animegratis` | movie, tv |
| HenaoJara | `henaojara` | movie, tv |
| PelisGo | `pelisgo` | movie, tv |
| TioAnime | `tioanime` | movie, tv |
| Pluto TV | `plutotv` | movie, tv |
| Area Documental | `areadocumental` | movie, tv |
| AresHD | `areshd` | movie, tv |
| DeTodoPeliculas | `detodopeliculas` | movie, tv |
| DonghuaLife | `donghualife` | movie, tv |
| MovieBox | `moviebox` | movie, tv |
| OneTouchTV | `onetouchtv` | movie, tv |
| Xupalace | `xupalace` | movie, tv |

> ⚠️ These scrapers connect to third-party streaming sites. Availability and speed vary by site and region. Use at your own risk.

## Testing and pruning providers

```bash
npm install
npm run test:providers          # dry report: test all providers
npm run test:providers -- --prune   # remove providers that fail all targets
```

Each provider is tested in its own process against two targets for its content type (general movie/TV, anime, donghua, dorama, documentary, or cartoons), with a 10s timeout per target (`--timeout <ms>` to override). Every provider's `getStreams` must also have the hard deadline wrapper (`__BUDGET_WRAPPED__`), which returns whatever it has found by 9.4s even when a site request hangs; the test script rejects providers without it. Returned stream URLs are also probed for up to 6s and must actually serve media (valid HLS playlist or video content-type); providers that only return dead or embed URLs fail. A provider is kept if it returns at least one stream for any target within the timeout; it is removed only if every target fails, times out, or returns no streams. `--provider <id[,id]>` tests specific providers, `--verbose` shows provider logs, and `--force` overrides the guard that refuses to prune every provider at once.

## Repository layout

```
manifest.json     Provider registry consumed by Nuvio
providers/        Provider source bundles
scripts/          Provider test/prune script
```
