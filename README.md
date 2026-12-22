# finstats

**An easy way to explore and visualise open data from Statistics Finland
(Tilastokeskus).** Search or browse the whole StatFin database, turn any table
into a chart or a downloadable data table, and draw regional tables as a
choropleth of Finland's municipalities, regions or wellbeing services counties
— all in the browser, with a shareable link for every view.

**Live app: <https://finstat.saavuori.live/>**

> Data © Statistics Finland, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
> finstats is an independent project and is not affiliated with Statistics Finland.

## What it does

- **Start from what matters** — the landing page offers popular tables
  (population, unemployment, income, apartment prices, inflation, GDP,
  emissions, births, life expectancy) and a feed of Statistics Finland's latest
  releases.
- **Browse or search** thousands of StatFin tables (population, economy,
  housing, environment, transport, …) via the PxWeb API, each with its update
  date.
- **One generic UI for every table** — controls are generated from each table's
  metadata, so there is no per-table code. Every dimension becomes a searchable
  multi-select with an "only" shortcut.
- **Charts** — line and bar. Every combination of the values you pick becomes a
  series (nothing is dropped silently); measures in different units get a panel
  each instead of sharing an axis; lines are scaled to their data so trends
  show; non-time comparisons become rankable horizontal bars.
- **Table view and CSV** — the numbers behind every chart, and a tidy CSV
  (one row per value, codes and labels, UTF-8 for Excel) of whatever is shown.
- **Maps** — for any table with a regional dimension, a MapLibre choropleth at
  every level the table carries: municipalities, sub-regions, regions,
  wellbeing services counties, major regions and more, joined to Statistics
  Finland's WFS boundary geometry. Quantile classes keep skewed measures
  readable; every other dimension gets its own picker.
- **Shareable links** — the table, picks and view live in the URL, so any view
  can be bookmarked, sent to someone, reloaded or reached with Back/Forward.
- **Light / dark theme**, an explicit toggle persisted across visits.

Because Statistics Finland's APIs send CORS headers, the browser talks to them
directly — finstats has no data backend and stores nothing.

## Architecture

```
frontend/   Vite + React + TypeScript SPA (Recharts, MapLibre GL)
backend/    tiny Go server: embeds the built SPA, plus /api/version + /api/health
Dockerfile  multi-stage: build SPA -> embed in Go binary -> alpine runtime
deploy/     production compose + cron auto-update for the Oracle/Podman host
```

The Go backend exists only to ship the frontend as a single self-contained
binary that matches the sibling apps' deployment. It fetches no data. See
[`CLAUDE.md`](CLAUDE.md) for the full rationale and
[`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md) for the API contract.

## Local development

Requires Node 22+ and Go 1.26+.

```bash
# terminal 1 — backend on :8081 (serves /api/*; no frontend in a dev checkout)
cd backend
go run ./cmd/server

# terminal 2 — frontend on :5173 (proxies /api -> :8081)
cd frontend
npm install
npm run dev

# unit tests (vitest) and lint
npm test
npm run lint
```

Open <http://localhost:5173>. In dev, Vite serves the SPA and the backend only
answers `/api/*`; the version badge reads `dev`.

### Production build (single binary)

```bash
docker build -t finstats .
docker run --rm -p 8080:8080 finstats
# open http://localhost:8080
```

## Data sources

| Source | Use | Licence |
| ------ | --- | ------- |
| [PxWeb API](https://pxdata.stat.fi/api1.html) (`pxdata.stat.fi`) | all statistical tables (json-stat2) | CC BY 4.0 |
| [WFS](https://geo.stat.fi/geoserver/tilastointialueet/wfs) (`geo.stat.fi`) | area boundaries for the map (municipalities, regions, …) | CC BY 4.0 |

Details, limits and quirks: [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md).

## Run it on your own server

finstats ships as a single stateless container behind a
[Caddy](https://caddyserver.com/) reverse proxy that terminates TLS and gets a
certificate from Let's Encrypt automatically. One command sets the whole thing
up — **the domain is the only argument**:

```bash
curl -fsSL https://raw.githubusercontent.com/Saavuori/FinStats/main/deploy/install.sh | bash -s -- your-domain.example.org
```

Before running it:

- **Point DNS at the host** — an A/AAAA record for your domain (a free
  `*.duckdns.org` name works fine; the reference deployment uses
  [`finstat.saavuori.live`](https://finstat.saavuori.live/)). Caddy issues the certificate on the first
  request once it resolves.
- **Open ports 80 and 443** to the host, and have Podman (rootless is fine) or
  Docker with a compose plugin installed.

The installer picks whichever engine you have, drops
[`deploy/docker-compose.yml`](deploy/docker-compose.yml) and
[`deploy/update.sh`](deploy/update.sh) into `~/finstats` (override with a second
argument), creates the shared `web-proxy` network, starts the container, adds a
site block to your `Caddyfile`, reloads Caddy, and registers a cron entry that
keeps the deployment up to date. It is idempotent — run it again to update.

If you have no Caddy running yet, start one that mounts a `Caddyfile` and joins
the `web-proxy` network; the installer prints the exact site block to add when
it can't find an existing config:

```
your-domain.example.org {
    reverse_proxy finstats:8080
    encode gzip zstd
}
```

Verify:

```bash
curl -s https://your-domain.example.org/api/health
```

No secrets, no database, no volumes — the container only serves the SPA, and the
browser talks to Statistics Finland directly. Full runbook, engine overrides and
uninstall steps: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## CI/CD

Push to `main` → GitHub Actions tags a release, builds a multi-arch
(`amd64` + `arm64`) image and pushes it to `ghcr.io/saavuori/finstats`; every
host running `update.sh` picks it up within five minutes. The changelog is
published to GitHub Pages. Release notes: [`CHANGELOG.md`](CHANGELOG.md).

## Licence

Code under the MIT licence (see `LICENSE`). Data and geometry © Statistics
Finland, CC BY 4.0.
