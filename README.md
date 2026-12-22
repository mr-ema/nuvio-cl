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

`manifest.json` lists **14** providers:

| Provider | ID | Types |
| --- | --- | --- |
| Cinemitas | `cinemitas` | movie, tv |
| Pelis182 | `pelis182` | movie, tv |
| AnimeAV1 | `animeav1` | movie, tv |
| Henaojara | `henaojara` | movie, tv |
| RetroTve | `retrotve` | movie, tv |
| HomeCine | `homecine` | movie, tv |
| VitaminagG | `vitaminagg` | movie, tv |
| DeepFlix | `deepflix` | movie, tv |
| CineHDPlus | `cinehdplus` | movie, tv |
| JKAnime | `jkanime` | movie, tv |
| PelisGo | `pelisgo` | movie, tv |
| TioAnime | `tioanime` | movie, tv |
| Pluto TV | `plutotv` | movie, tv |
| 4KHDHub | `4khdhub` | movie, tv |

> ⚠️ These scrapers connect to third-party streaming sites. Availability and speed vary by site and region. Use at your own risk.

## Repository layout

```
manifest.json     Provider registry consumed by Nuvio
providers/        Provider source bundles
```
