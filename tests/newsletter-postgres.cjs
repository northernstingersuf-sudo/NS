const { Pool } = require("pg"),
  fs = require("fs"),
  assert = require("node:assert/strict"),
  crypto = require("crypto");
// Run from the repository root with pg installed and an empty disposable
// PostgreSQL cluster. Pass its Unix socket directory as the sole argument.
// Create database newsletter_test and roles anon, authenticated, service_role first.
const socket = process.argv[2];
assert.ok(socket?.startsWith("/"));
const db = new Pool({
  host: socket,
  user: "postgres",
  database: "newsletter_test",
  max: 25,
});
const q = (...args) => db.query(...args);
const dir = "supabase/migrations/";
const read = (p) =>
  fs.readFileSync(
    dir + fs.readdirSync(dir).find((n) => n.startsWith(p)),
    "utf8",
  );
const sql = read("202612");
async function reserve(ip, email, h = 20, d = 50) {
  const keys = [
    "i" + ip,
    "j" + ip,
    "e" + email,
    "f" + email,
    "h",
    "d",
    "a",
  ].map((s) => crypto.createHmac("sha256", "local").update(s).digest("hex"));
  return (
    await q(
      "select public.reserve_newsletter($1,$2,$3,$4,gen_random_uuid(),'v','yes') as r",
      [keys, h, d, email + "@example.org"],
    )
  ).rows[0].r;
}
async function run() {
  await q(
    read("0001").match(/create table newsletter_subscribers[^;]+;/)[0] +
      read("0011").split("-- Online")[0] +
      read("0012") +
      read("0014").split("-- Deploying")[0] +
      sql.split("select cron.schedule")[0],
  );
  const batch = (n, fn) =>
    Promise.all(Array.from({ length: n }, (_, i) => fn(i)));
  const sent = (rows) =>
    rows.filter((r) => ["send", "alert"].includes(r)).length;
  assert.equal(sent(await batch(16, (i) => reserve(0, i))), 3);
  assert.equal(sent(await batch(16, (i) => reserve(i + 10, 100))), 1);
  let results = await batch(40, (i) => reserve(i + 30, i + 200));
  assert.equal(sent(results), 16);
  assert.equal(results.filter((x) => x === "alert").length, 1);
  assert.equal(await reserve(111, 111, 100, 20), "budget");
  const table = "public.newsletter_subscribers";
  const change = async (s) =>
    (await q("update " + table + " set " + s)).rowCount;
  assert.equal(
    await change(
      "confirmed_at=now(), confirmation_token=null where email='100@example.org' and confirmed_at is null and consented_at>now()-interval '48 hours'",
    ),
    1,
  );
  await q("truncate private.rate_limit_buckets");
  assert.equal(await reserve(200, 100), "existing");
  assert.equal(
    await change("unsubscribed_at=now() where confirmed_at is not null"),
    1,
  );
  assert.equal(await reserve(201, 100), "existing");
  await assert.rejects(reserve(202, 102, -1, 50), /invalid newsletter limit/);
  assert.equal(
    (
      await q(
        "select * from public.newsletter_subscribers where email='102@example.org'",
      )
    ).rowCount,
    0,
  );
  await change("consented_at=now()-interval '49 hours'");
  assert.equal(
    await change(
      "confirmed_at=now() where confirmed_at is null and consented_at>now()-interval '48 hours'",
    ),
    0,
  );
  assert.equal(
    (await q(sql.match(/delete from public.newsletter_subscribers[^$]+/)[0]))
      .rowCount,
    19,
  );
  assert.equal((await q("select * from " + table)).rowCount, 1);
  await assert.rejects(
    q(
      "set role anon; insert into public.newsletter_subscribers(email) values('abc@example.org')",
    ),
  );
  console.log("passed");
}
run()
  .catch((e) => {
    console.error(e.message, e.position, e.where);
    process.exitCode = 1;
  })
  .finally(() => db.end());
