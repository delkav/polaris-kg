import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
test("private submission, consent, moderation, witness privacy and closure", async () => {
  const db = new PGlite();
  const user = (i) => "11111111-1111-4111-8111-11111111111" + i;
  const login = (i) =>
    db.exec(`reset role; set role authenticated; set app.uid='${user(i)}';`);
  const sql = (s) => db.exec(s);
  const rows = async (table) => (await db.query("select * from " + table)).rows;
  try {
    await sql(`create role authenticated; create role anon; create schema auth;
 create table auth.users(id uuid primary key);
 insert into auth.users values ('${user(1)}'),('${user(2)}'),('${user(3)}');
 create function auth.uid() returns uuid language sql stable as $$select current_setting('app.uid')::uuid$$;
 grant usage on schema auth to authenticated;
 create publication supabase_realtime;`);
    for (const path of [
      "schema.sql",
      "supabase/migrations/202612180001_polaris2.sql",
    ])
      await sql(readFileSync(path, "utf8"));
    await sql(`insert into polaris_staff values ('${user(2)}')`);
    await login(1);
    await sql(
      `insert into polaris_cases(id,name,district,date,contact,consent) values ('${user(4)}','Demo','North','2026-01-01','private',true),('${user(5)}','Demo','West','2026-01-01','private',false)`,
    );
    await sql("update polaris_cases set status='approved'");
    assert.ok((await rows("polaris_cases")).every((c) => c.status === "new"));
    await login(3);
    assert.equal((await rows("polaris_cases")).length, 0);
    assert.equal((await rows("polaris_events")).length, 0);
    await login(2);
    await sql("update polaris_cases set status='approved'");
    assert.equal((await rows("polaris_public")).length, 0);
    await assert.rejects(
      sql(`update polaris_cases set status='published' where id='${user(5)}'`),
    );
    await sql(
      `update polaris_cases set status='published' where id='${user(4)}';reset role;set role anon;`,
    );
    const visible = await rows("polaris_public");
    assert.equal(visible.length, 1);
    assert.ok(
      !("contact" in visible[0]) &&
        !("owner" in visible[0]) &&
        !("place" in visible[0]),
    );
    await assert.rejects(rows("polaris_cases"));
    await login(3);
    await sql(
      `insert into polaris_sightings(case_id,note,contact) values ('${user(4)}','Demo','Private')`,
    );
    await login(1);
    assert.equal((await rows("polaris_sightings")).length, 0);
    await login(2);
    assert.equal((await rows("polaris_sightings")).length, 1);
    await sql(`update polaris_cases set status='closed' where id='${user(4)}'`);
    assert.equal((await rows("polaris_public")).length, 0);
    await login(1);
    assert.equal((await rows("polaris_events")).length, 6);
  } finally {
    await db.close();
  }
});
