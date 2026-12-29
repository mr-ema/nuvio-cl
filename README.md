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

`manifest.json` lists **11** providers:

| Provider | ID | Types |
| --- | --- | --- |
| Pelis182 | `pelis182` | movie, tv |
| AnimeFLV.one | `animeflvone` | movie, tv |
| AnimeGratis | `animegratis` | tv |
| HenaoJara | `henaojara` | tv |
| TioAnime | `tioanime` | tv |
| Pluto TV | `plutotv` | movie |
| Area Documental | `areadocumental` | movie |
| Internet Archive | `internetarchive` | movie |
| DonghuaLife | `donghualife` | tv |
| Cinemitas | `cinemitas` | movie |
| MovieBox | `moviebox` | movie, tv |

> Providers in this repository apply a strict Latino filter: streams with Castilian Spanish or generic/unverified "Spanish" audio are excluded.

> ⚠️ These scrapers connect to third-party streaming sites. Availability and speed vary by site and region. Use at your own risk.

## Editing providers

Provider sources live in `src/providers/`, with shared helpers in `src/shared/`. Each provider is bundled into a self-contained `providers/<id>.js` file so Nuvio only needs to load the file listed in `manifest.json`. Edit the source, then regenerate the bundles:

```bash
npm run build                        # regenerate providers/*.js
npm run check                        # verify bundles are current and run unit tests
```

Do not edit the generated files in `providers/` directly; `npm run check` fails when they are out of date. Shared code must remain compatible with Nuvio's QuickJS/Hermes runtime (no Node built-ins, `URL`, `Promise.allSettled`, or `matchAll`).

## Testing and pruning providers

Requirements: Node 18+ and `ffmpeg`/`ffprobe` on your `PATH`.

```bash
npm install
npm run check                        # build drift check + offline unit tests
npm run verify                       # strict live report; exits non-zero on failure
npm run verify:all                   # check + verify
npm run hooks:install                # run verify automatically before git push
npm run verify -- --provider <id[,id]>
npm run verify -- --prune --force    # remove providers that fail the strict gate
```

Each provider is tested in its own process against the targets for its content type (general movie/TV, anime, donghua, documentary, etc.), filtered by the `supportedTypes` declared in `manifest.json`. Every declared type must have at least one passing target.

The strict gate requires all of the following:

- `getStreams` has the hard deadline wrapper (`__BUDGET_WRAPPED__`) and returns within 20s.
- The first fully validated playable stream appears within 20s measured from the start of the lookup (`--timeout` and `--total-timeout` override the lookup and total limits).
- Every stream returned by the provider is playable — not just one:
  - HTTP 200/206 with a media body, never an HTML/JSON error page.
  - HLS: valid playlist with at least 300s of media, real video segments, and no image/ad segment playlists.
  - MP4: valid `ftyp` container; duration verified with `ffprobe` when `moov` is available, or a large-file check for `moov`-at-end files. Short clips and 20-second decoys fail.
  - Other video URLs are checked with `ffprobe` (video stream and at least 300s duration).
- Any invalid, dead, ad, or slow stream fails the provider.

`npm run verify` exits non-zero when any provider fails. A pre-push hook (`npm run hooks:install`) and the GitHub Actions workflow run the same command; set `SKIP_PROVIDER_TESTS=1` to bypass the local hook. `--provider <id[,id]>` tests specific providers, `--verbose` prints every stream result and provider log, and `--prune` removes failing providers from the manifest and repository.

Live sites change over time: a provider that passes today can stop working later, so run verification before every push.

## Repository layout

```
manifest.json     Provider registry consumed by Nuvio
src/providers/    Editable provider sources
src/shared/       Shared budget, HTTP, HTML, title, and embed helpers
providers/        Generated provider bundles (self-contained, committed)
test/             Offline unit and bundle contract tests
scripts/          Build, provider test/prune, validator, and hook installer
.github/          CI workflow for checks and the strict provider gate
```
