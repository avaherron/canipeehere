# Can I Pee Here?

A free, mobile-first website that shows what the bathroom is like at restaurants, stores and public places in Northwest Arkansas. Facts, not feelings: every answer is yes/no, a count, or a pick from a list.

Project decisions and conventions live in [CLAUDE.md](CLAUDE.md).

## Run it locally

1. Install Node.js 22 or newer.
2. Run `npm install`.
3. Get the database settings into `.env.local`. Either run `vercel env pull .env.local` with the [Vercel CLI](https://vercel.com/docs/cli), or copy `.env.example` to `.env.local` and paste in `DATABASE_URL` and `DATABASE_URL_UNPOOLED` from Vercel → Storage → your database. The map works without them; only database commands need them.
4. Run `npm run db:migrate` to set up the database tables.
5. Run `npm run dev` and open http://localhost:3000.

## Deploying

Vercel builds the site on every push. On production deploys, `scripts/migrate-on-deploy.mjs` applies any new database migrations before the build. If a migration fails, the build stops and the previous version stays live.

## Map data

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/). Basemap by [OpenFreeMap](https://openfreemap.org) using [OpenMapTiles](https://www.openmaptiles.org/).
