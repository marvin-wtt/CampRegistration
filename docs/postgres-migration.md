# Moving from MySQL / MariaDB to PostgreSQL

Releases after v1.3.0 run on PostgreSQL only. An existing install moves its
data over once, with `npm run db:import-mysql` (`backend/prisma/scripts/import-mysql.ts`).
Uploaded files and Redis are not touched: only the database changes.

## What the import does

It copies every row from the MySQL / MariaDB database in `MYSQL_URL` into the
PostgreSQL database in `DATABASE_URL`:

- **Checks first.** The source must be at **v1.3.0** with every schema and data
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

## Steps

1. **Upgrade to v1.3.0** on MySQL / MariaDB and let its `migrate` service finish.
   The importer refuses any other release.
2. **Stop the app** (maintenance window), so nothing writes after the snapshot.
   Queued jobs are copied and resume on PostgreSQL.
3. **Back up** the MySQL database (`mysqldump` / `mariadb-dump`).
4. **Create the PostgreSQL database**, owned by the user in the new
   `DATABASE_URL`.
5. **Deploy the new release without starting the app**: point `DATABASE_URL`
   at PostgreSQL and run only the `migrate` service, which creates the empty
   schema. Don't let `app` start yet: on an empty database it would offer the
   first-admin setup to anyone.

   ```bash
   docker compose run --rm migrate
   ```

6. **Dry run**, then **import**. The container must reach the MySQL server.

   ```bash
   docker compose run --rm -e MYSQL_URL='mysql://user:password@host:3306/database' \
     migrate npm run db:import-mysql -- --dry-run
   docker compose run --rm -e MYSQL_URL='mysql://user:password@host:3306/database' \
     migrate npm run db:import-mysql
   ```

7. **Start the app** (`docker compose up -d`), sign in, and check a few events,
   registrations and finances.

**Going back:** point `DATABASE_URL` at MySQL again and redeploy v1.3.0. The
source was never written to.
