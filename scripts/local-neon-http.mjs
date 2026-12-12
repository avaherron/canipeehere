// A stand-in for Neon's HTTP query endpoint, for local development and testing.
//
// The site talks to Neon over HTTPS (drizzle-orm/neon-http), which a plain local
// Postgres can't answer. This tiny server answers those requests by running the
// queries on the Postgres named in each request, using the `pg` driver.
//
// Usage:
//   node scripts/local-neon-http.mjs            (listens on port 4444)
//   DATABASE_URL=postgresql://postgres:x@localhost:5432/mydb \
//   NEON_FETCH_ENDPOINT=http://localhost:4444/sql npm run dev
//
// Development only: no auth, no TLS. Never deploy it.
import http from "node:http";
import pg from "pg";

const PORT = Number(process.env.PORT ?? 4444);

// Neon sends values as text and the client parses them, so turn off pg's parsing.
const asText = { getTypeParser: () => (value) => value };
const pools = new Map();
const poolFor = (connectionString) => {
  if (!pools.has(connectionString)) pools.set(connectionString, new pg.Pool({ connectionString, max: 4 }));
  return pools.get(connectionString);
};

const run = (client, { query, params }) =>
  client.query({ text: query, values: params, rowMode: "array", types: asText }).then((result) => ({
    command: result.command,
    rowCount: result.rowCount,
    rows: result.rows,
    fields: result.fields.map(({ name, dataTypeID }) => ({ name, dataTypeID })),
    rowAsArray: true,
  }));

http
  .createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    response.setHeader("content-type", "application/json");

    const client = await poolFor(request.headers["neon-connection-string"]).connect();
    try {
      const payload = JSON.parse(body);
      if (Array.isArray(payload.queries)) {
        // A batch runs in one transaction, as on Neon.
        await client.query("BEGIN");
        const results = [];
        for (const query of payload.queries) results.push(await run(client, query));
        await client.query("COMMIT");
        response.end(JSON.stringify({ results }));
      } else {
        response.end(JSON.stringify(await run(client, payload)));
      }
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      response.statusCode = 400;
      response.end(JSON.stringify({ message: error.message, code: error.code }));
    } finally {
      client.release();
    }
  })
  .listen(PORT, () => console.log(`Local Neon HTTP stand-in on http://localhost:${PORT}/sql`));
