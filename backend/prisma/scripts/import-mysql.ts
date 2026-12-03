import { pathToFileURL } from 'node:url';
import * as mariadb from 'mariadb';
import prisma from '../client.js';
import type { Prisma } from '#generated/prisma/client.js';

/**
 * Copies every row of a MySQL / MariaDB database of release v1.4.0 into the
 * Postgres database in DATABASE_URL, once, when moving an install over.
 *
 *   MYSQL_URL=mysql://user:password@host:3306/database \
 *     tsx prisma/scripts/import-mysql.ts [--dry-run]
 *
 * The target must be migrated (`npm run db:migrate`) and empty. Everything
 * runs in one Postgres transaction, so a failed import leaves it empty;
 * `--dry-run` does the whole import and then rolls it back. The source is
 * only read, from one consistent snapshot. Steps: see docs/postgres-migration.md.
 */

/** The last schema migration of v1.4.0, the release this importer reads. */
const SOURCE_SCHEMA_MIGRATION = '20261201120000_translatable_default_key';

/** v1.4.0's data migrations: the source must have run each. */
const SOURCE_DATA_MIGRATIONS = [
  '20260121175357_update_message_templates_add_country_column',
  '20260124022616_update_registrations_replace_waitinglist_with_status',
  '20260614000000_replace_permission_leave_renderer',
  '20260710220000_backfill_camp_completed_html_default',
  '20260823120100_add_registration_changes_token_to_templates',
  '20260824120000_rename_camp_tables_to_event',
  '20260927120000_chore_planner_rework',
  '20260928120000_add_event_logo_to_forms',
  '20261015120000_event_text_locale_keys',
  '20261108110000_price_based_complete_text',
  '20261112120000_add_finances',
  '20261120120000_newsletter_consent_purpose',
  '20261123120000_organization_draft_status',
  '20261125120000_add_incomes',
  '20261201120000_translatable_default_key',
];

/** Migration bookkeeping: each database keeps its own. */
const SKIPPED_TABLES = new Set(['_prisma_migrations', '_data_migrations']);

/**
 * Addresses the app looks people up by. MySQL compared them ignoring case,
 * Postgres doesn't, and the app now stores them lowercased.
 */
const EMAIL_COLUMNS = [
  ['users', 'email'],
  ['event_manager_invitations', 'email'],
  ['organization_invitations', 'email'],
  ['newsletter_subscribers', 'email'],
] as const;

// Postgres takes at most 65535 parameters per statement.
const MAX_PARAMETERS = 30_000;
const MAX_BATCH_ROWS = 500;
const TRANSACTION_TIMEOUT_MS = 6 * 60 * 60 * 1000;

interface Column {
  name: string;
  /** As SQL: `character(26)`, `jsonb`, `"RegistrationStatus"`. */
  type: string;
  typname: string;
}

type Tx = Prisma.TransactionClient;

class DryRunRollback extends Error {}

function quote(identifier: string): string {
  return `"${identifier.replace(/"/g, '""')}"`;
}

function parseArgs(argv: string[]): { dryRun: boolean } {
  let dryRun = false;
  for (const arg of argv) {
    if (arg === '--dry-run') {
      dryRun = true;
    } else {
      throw new Error(`Unknown option "${arg}"`);
    }
  }

  return { dryRun };
}

async function connectSource(): Promise<mariadb.Connection> {
  const raw = process.env.MYSQL_URL;
  if (!raw) {
    throw new Error('Set MYSQL_URL to the MySQL / MariaDB database to import.');
  }

  const url = new URL(raw);
  const database = decodeURIComponent(url.pathname.slice(1));
  if (!database) {
    throw new Error('MYSQL_URL must name a database.');
  }

  return mariadb.createConnection({
    host: url.hostname,
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database,
    // Read values the way @prisma/adapter-mariadb did: dates as the stored
    // UTC strings, JSON as its text.
    dateStrings: true,
    autoJsonMap: false,
    jsonStrings: true,
  } as mariadb.ConnectionConfig);
}

async function assertSourceIsV130(source: mariadb.Connection): Promise<void> {
  const migrations = await source.query<
    {
      migration_name: string;
      finished_at: string | null;
      rolled_back_at: string | null;
    }[]
  >(
    'SELECT migration_name, finished_at, rolled_back_at FROM _prisma_migrations',
  );

  const failed = migrations.filter(
    (m) => m.finished_at === null && m.rolled_back_at === null,
  );
  if (failed.length > 0) {
    throw new Error(
      `The source has unfinished migrations: ${failed.map((m) => m.migration_name).join(', ')}.`,
    );
  }

  const applied = migrations
    .filter((m) => m.rolled_back_at === null)
    .map((m) => m.migration_name)
    .sort();
  const last = applied.at(-1);
  if (last !== SOURCE_SCHEMA_MIGRATION) {
    throw new Error(
      `The source must be at release v1.4.0 (last migration ` +
        `${SOURCE_SCHEMA_MIGRATION}), but its last one is ${last ?? 'none'}.`,
    );
  }

  const dataRows = await source.query<{ name: string }[]>(
    'SELECT name FROM _data_migrations',
  );
  const dataApplied = new Set(dataRows.map((row) => row.name));
  const missing = SOURCE_DATA_MIGRATIONS.filter((n) => !dataApplied.has(n));
  if (missing.length > 0) {
    throw new Error(
      `The source has not run these data migrations: ${missing.join(', ')}. ` +
        'Run `npm run data:migrate` on v1.4.0 first.',
    );
  }
}

async function targetColumns(): Promise<Map<string, Column[]>> {
  const rows = await prisma.$queryRaw<
    { table_name: string; column_name: string; type: string; typname: string }[]
  >`
    SELECT c.relname AS table_name,
           a.attname AS column_name,
           format_type(a.atttypid, a.atttypmod) AS type,
           t.typname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
    JOIN pg_type t ON t.oid = a.atttypid
    WHERE c.relkind = 'r'
    ORDER BY c.relname, a.attnum
  `;

  const tables = new Map<string, Column[]>();
  for (const row of rows) {
    if (SKIPPED_TABLES.has(row.table_name)) {
      continue;
    }
    const columns = tables.get(row.table_name) ?? [];
    columns.push({
      name: row.column_name,
      type: row.type,
      typname: row.typname,
    });
    tables.set(row.table_name, columns);
  }

  return tables;
}

async function sourceColumns(
  source: mariadb.Connection,
): Promise<Map<string, Set<string>>> {
  const rows = await source.query<
    { table_name: string; column_name: string }[]
  >(
    `SELECT TABLE_NAME AS table_name, COLUMN_NAME AS column_name
     FROM information_schema.columns
     WHERE table_schema = DATABASE()`,
  );

  const tables = new Map<string, Set<string>>();
  for (const row of rows) {
    if (SKIPPED_TABLES.has(row.table_name)) {
      continue;
    }
    const columns = tables.get(row.table_name) ?? new Set<string>();
    columns.add(row.column_name);
    tables.set(row.table_name, columns);
  }

  return tables;
}

/** Same tables, same columns: nothing is dropped or left unfilled silently. */
function assertSameShape(
  target: Map<string, Column[]>,
  source: Map<string, Set<string>>,
): void {
  const problems: string[] = [];

  for (const table of source.keys()) {
    if (!target.has(table)) {
      problems.push(`table ${table} exists only in the source`);
    }
  }
  for (const [table, columns] of target) {
    const sourceTable = source.get(table);
    if (!sourceTable) {
      problems.push(`table ${table} is missing in the source`);
      continue;
    }
    const names = new Set(columns.map((c) => c.name));
    for (const name of sourceTable) {
      if (!names.has(name)) {
        problems.push(`column ${table}.${name} exists only in the source`);
      }
    }
    for (const name of names) {
      if (!sourceTable.has(name)) {
        problems.push(`column ${table}.${name} is missing in the source`);
      }
    }
  }

  if (problems.length > 0) {
    throw new Error(
      `Source and target schemas differ:\n- ${problems.join('\n- ')}`,
    );
  }
}

async function assertTargetEmpty(tables: string[]): Promise<void> {
  for (const table of tables) {
    const [{ count }] = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT COUNT(*) AS count FROM ${quote(table)}`,
    );
    if (count > 0n) {
      throw new Error(
        `Target table ${table} is not empty; import into a freshly migrated database.`,
      );
    }
  }
}

/** Text for an explicit cast to the column's type. */
function toParameter(value: unknown, column: Column): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (column.typname === 'bool') {
    // TINYINT(1) arrives as 0 / 1.
    return Number(value) !== 0 ? 'true' : 'false';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'bigint') {
    return value.toString();
  }
  if (Buffer.isBuffer(value)) {
    return value.toString('utf8');
  }

  throw new Error(
    `Unexpected ${typeof value} for ${column.name} (${column.type}).`,
  );
}

async function copyTable(
  tx: Tx,
  source: mariadb.Connection,
  table: string,
  columns: Column[],
): Promise<number> {
  const columnList = columns.map((c) => quote(c.name)).join(', ');
  const sourceList = columns.map((c) => `\`${c.name}\``).join(', ');
  const batchRows = Math.max(
    1,
    Math.min(MAX_BATCH_ROWS, Math.floor(MAX_PARAMETERS / columns.length)),
  );

  let batch: unknown[][] = [];
  let copied = 0;

  const flush = async () => {
    if (batch.length === 0) {
      return;
    }
    const params: (string | null)[] = [];
    const values = batch.map((row) => {
      const placeholders = columns.map((column, i) => {
        params.push(toParameter(row[i], column));
        return `$${params.length.toString()}::${column.type}`;
      });
      return `(${placeholders.join(', ')})`;
    });
    await tx.$executeRawUnsafe(
      `INSERT INTO ${quote(table)} (${columnList}) VALUES ${values.join(', ')}`,
      ...params,
    );
    copied += batch.length;
    batch = [];
  };

  const stream = source.queryStream({
    sql: `SELECT ${sourceList} FROM \`${table}\``,
    rowsAsArray: true,
  });
  for await (const row of stream as AsyncIterable<unknown[]>) {
    batch.push(row);
    if (batch.length >= batchRows) {
      await flush();
    }
  }
  await flush();

  return copied;
}

async function lowercaseEmails(tx: Tx): Promise<void> {
  for (const [table, column] of EMAIL_COLUMNS) {
    try {
      const changed = await tx.$executeRawUnsafe(
        `UPDATE ${quote(table)} SET ${quote(column)} = lower(trim(${quote(column)}))
         WHERE ${quote(column)} <> lower(trim(${quote(column)}))`,
      );
      if (changed > 0) {
        console.log(
          `  lowercased ${changed.toString()} address(es) in ${table}`,
        );
      }
    } catch (cause) {
      throw new Error(
        `Lowercasing ${table}.${column} would create duplicates; merge them in the source first.`,
        { cause },
      );
    }
  }
}

/** Serial columns continue after the highest imported id. */
async function resetSequences(tx: Tx): Promise<void> {
  const serials = await tx.$queryRaw<
    { table_name: string; column_name: string }[]
  >`
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND column_default LIKE 'nextval(%'
  `;

  for (const { table_name: table, column_name: column } of serials) {
    await tx.$queryRawUnsafe(
      `SELECT setval(pg_get_serial_sequence($1, $2),
              COALESCE((SELECT MAX(${quote(column)}) FROM ${quote(table)}), 0) + 1,
              false)`,
      quote(table),
      column,
    );
  }
}

async function importAll(
  source: mariadb.Connection,
  tables: Map<string, Column[]>,
  dryRun: boolean,
): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      // Dropped while copying, so tables can be filled in any order, and
      // re-added at the end, which checks every imported row against them.
      const foreignKeys = await tx.$queryRaw<
        { table_name: string; name: string; definition: string }[]
      >`
        SELECT conrelid::regclass::text AS table_name,
               conname AS name,
               pg_get_constraintdef(oid) AS definition
        FROM pg_constraint
        WHERE contype = 'f' AND connamespace = 'public'::regnamespace
      `;
      for (const fk of foreignKeys) {
        await tx.$executeRawUnsafe(
          `ALTER TABLE ${fk.table_name} DROP CONSTRAINT ${quote(fk.name)}`,
        );
      }

      for (const [table, columns] of tables) {
        const [{ count }] = await source.query<{ count: bigint }[]>(
          `SELECT COUNT(*) AS count FROM \`${table}\``,
        );
        const copied = await copyTable(tx, source, table, columns);
        if (BigInt(copied) !== BigInt(count)) {
          throw new Error(
            `${table}: copied ${copied.toString()} of ${count.toString()} rows.`,
          );
        }
        console.log(`  ${table}: ${copied.toString()}`);
      }

      await lowercaseEmails(tx);
      await resetSequences(tx);

      for (const fk of foreignKeys) {
        await tx.$executeRawUnsafe(
          `ALTER TABLE ${fk.table_name} ADD CONSTRAINT ${quote(fk.name)} ${fk.definition}`,
        );
      }

      if (dryRun) {
        throw new DryRunRollback();
      }
    },
    { maxWait: 10_000, timeout: TRANSACTION_TIMEOUT_MS },
  );
}

export async function main(argv = process.argv.slice(2)): Promise<void> {
  const { dryRun } = parseArgs(argv);
  const source = await connectSource();

  try {
    // One snapshot for every table, even if something still writes.
    await source.query(
      'SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ',
    );
    await source.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');

    await assertSourceIsV130(source);
    const tables = await targetColumns();
    assertSameShape(tables, await sourceColumns(source));
    await assertTargetEmpty([...tables.keys()]);

    console.log(`Importing ${tables.size.toString()} tables…`);
    try {
      await importAll(source, tables, dryRun);
      console.log('Import complete.');
    } catch (error) {
      if (!(error instanceof DryRunRollback)) {
        throw error;
      }
      console.log('Dry run complete: everything checked out, nothing kept.');
    }
  } finally {
    await source.end();
    await prisma.$disconnect();
  }
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
