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

## Importing places

Places come from OpenStreetMap. Right now that's restaurants in Fort Smith, AR (set in `src/lib/osm.ts`).

1. One time: copy `DATABASE_URL_UNPOOLED` from Vercel (Settings → Environment Variables) into GitHub as a repository secret with the same name (Settings → Secrets and variables → Actions → New repository secret).
2. Each time: on GitHub, go to Actions → **Import places from OpenStreetMap** → **Run workflow**.
3. The log lists how many places were added or refreshed. New dots appear on the map within about 10 minutes.

Running it again is safe: it updates places it imported before instead of adding copies, and it never deletes.

## Sign-in

Contributors sign in with a 6-digit code sent by email (no passwords). Emails go through [Resend](https://resend.com). The live site needs two Vercel environment variables, set for Production:

1. `AUTH_SECRET`: a random string of at least 32 characters.
2. `RESEND_API_KEY`: from Resend, after verifying the `canipeehere.com` domain there.

Sign-in is switched off on preview deployments. Locally, without `RESEND_API_KEY`, the code is printed in the terminal.

## Map data

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/). Basemap by [OpenFreeMap](https://openfreemap.org) using [OpenMapTiles](https://www.openmaptiles.org/).
