import "dotenv/config";
import pg from "pg";

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const activity = await client.query(`
  select pid, state, wait_event_type, wait_event,
         now() - xact_start as xact_age,
         left(query, 140) as query
  from pg_stat_activity
  where datname = current_database()
  order by xact_start nulls last
`);
console.log(activity.rows);
const locks = await client.query(
  "select locktype, classid, objid, pid, granted from pg_locks where locktype = 'advisory'",
);
console.log("advisory locks", locks.rows);
await client.end();
