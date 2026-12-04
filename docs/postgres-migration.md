# Moving from MySQL / MariaDB to PostgreSQL

Releases after v1.5.0 run on PostgreSQL only. An existing install moves its
data over once, with `npm run db:import-mysql` (`backend/prisma/scripts/import-mysql.ts`).
Uploaded files and Redis are not touched: only the database changes.

## What the import does

It copies every row from the MySQL / MariaDB database in `MYSQL_URL` into the
PostgreSQL database in `DATABASE_URL`:

- **Checks first.** The source must be at **v1.5.0** with every schema and data
  migration applied, and have exactly the target's tables and columns. The
  target must be migrated and empty. Anything else stops it before a row moves.
- **One transaction.** Foreign keys are dropped, all tables are copied, and the
  keys are re-added, which checks every row. Any failure rolls everything back
  and leaves the target empty.
- **Same values.** Dates are read as the stored UTC strings and JSON as its text,
  the way the old MariaDB adapter read them. `TINYINT(1)` becomes `boolean`, and
  the `tokens` id sequence continues after the highest imported id. Each table's
  row count is compared with the source.
- **Emails lowercased.** MySQL compared addresses ignoring case; PostgreSQL
  doesn't, and the app now stores them lowercased. Users, invitations and
  newsletter subscribers are lowercased on import. The old unique indexes
  already ignored case, so this can't create duplicates. Registration answers
  keep the address as typed.
- **Read-only on the source.** It reads one consistent snapshot and writes
  nothing, so the MySQL database stays as the way back.

`--dry-run` does all of the above and then rolls back, leaving the target empty.

## Steps (Coolify)

Production runs `compose.yaml` as a Coolify Docker Compose resource, with
MySQL / MariaDB, PostgreSQL and Redis as separate Coolify databases. The env
variables below live in the resource's **Environment Variables** tab, and
`TAG=latest`.

Deploys are automatic: merging the release PR tags the release, and
`build-image.yml` builds the image and triggers Coolify. So steps 2–5 happen
**before** merging the first PostgreSQL release; Coolify applies the new
variables on that deploy. `MAINTENANCE_MODE=true` keeps the release closed
until the import is done. Every API request except the health check is
answered with 503, so nobody can run the first-admin setup on the empty
database.

1. **Be on v1.5.0** on MySQL / MariaDB, with its `migrate` service finished.
   The importer refuses any other release.
2. **Stop** the resource (maintenance window), so nothing writes after the
   snapshot. Queued jobs are copied and resume on PostgreSQL.
3. **Back up** the MySQL database: its **Backups** tab → **Backup Now**, and
   check the backup is listed.
4. **Create the PostgreSQL database**: **+ New** → **PostgreSQL** (18) on the
   same server and destination, then start it. Copy its **Postgres URL
   (internal)**, and the MySQL database's internal URL for the import.
5. **Switch the configuration**: set `DATABASE_URL` to the PostgreSQL URL and
   `MAINTENANCE_MODE=true`. Don't deploy.
6. **Merge the release PR.** Once the `deploy` job of `build-image.yml` has
   passed, check in Coolify that `migrate` created the empty schema and `app`
   answers 503.
7. **Stop** the resource again while importing: the app's job queue keeps
   polling the database and can deadlock the import (which then just rolls
   back).
8. **Dry run**, then **import**, from the server's shell (Coolify **Terminal**
   on the server, or SSH). The one-off container joins the destination network
   (`coolify` by default), so both internal URLs resolve.

   ```bash
   docker run --rm --network coolify \
     -e DATABASE_URL='<postgres internal URL>' \
     -e MYSQL_URL='<mysql internal URL>' \
     ghcr.io/marvin-wtt/inscriva:latest npm run db:import-mysql -- --dry-run
   ```

   Run it again without `-- --dry-run` to import.

9. **Leave maintenance**: set `MAINTENANCE_MODE=false`, **Deploy**, sign in, and
   check a few events, registrations and finances. Then set up scheduled
   backups for the PostgreSQL database.

**Going back:** set `DATABASE_URL` to the MySQL URL and `TAG=1.5.0`, then
redeploy. The source was never written to; anything written on PostgreSQL
since is lost. Set `TAG=latest` again once fixed, or later releases won't
deploy. Keep the MySQL database until the new one has run for a while.
