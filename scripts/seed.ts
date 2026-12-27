import { readFileSync } from "node:fs";
import pg from "pg";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
await db.query(read("db/schema.sql"));
for (const table of ["restaurants", "dishes"]) {
  // Postgres maps JSON keys to the table's columns, so one query loads every row.
  await db.query(
    `insert into ${table} select * from json_populate_recordset(null::${table}, $1) on conflict (id) do nothing`,
    [read(`data/${table}.json`).replace(/"allergens":\s*\[([^\]]*)\]/g, (_, a) => `"allergens": "{${a.replace(/["\s]/g, "")}}"`)],
  );
  const { rows } = await db.query(`select count(*) from ${table}`);
  console.log(table, rows[0].count);
}
await db.end();
