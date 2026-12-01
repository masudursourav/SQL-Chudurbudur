import type { Database, SqlJsStatic } from 'sql.js';
// Inline build embeds the WASM as base64 — no network fetch, no locateFile.
import initSqlJsInline from 'sql.js/dist/sql-wasm-inline';

const initSql = initSqlJsInline as unknown as () => Promise<SqlJsStatic>;
import {
  CHA_SALES,
  DIVISIONS,
  DISTRICTS,
  FACTORIES,
  REMITTANCE,
  INFLATION,
  IDP,
  OUTAGES,
  ESERVICES,
  RICE,
} from './data';

export interface QueryResult {
  columns: string[];
  values: (string | number | null)[][];
}

export type QueryErrorCode =
  | 'empty'
  | 'multiple-statements'
  | 'non-select'
  | 'write-operation'
  | 'syntax'
  | 'engine';

export type QueryOutcome =
  | { ok: true; result: QueryResult }
  | { ok: false; code: QueryErrorCode; error: string };

/** SQLite reports grammar problems with these well-known message shapes. */
function classifySqlError(message: string): QueryErrorCode {
  if (
    /\bsyntax error\b/i.test(message) ||
    /\bincomplete input\b/i.test(message) ||
    /\bunrecognized token\b/i.test(message)
  ) {
    return 'syntax';
  }
  return 'engine';
}

const SCHEMA = `
CREATE TABLE cha_stall (
  id INTEGER PRIMARY KEY, sale_date TEXT, day_name TEXT, shift TEXT,
  item TEXT, item_count INTEGER, unit_price INTEGER, revenue INTEGER,
  customer TEXT, sugar_level TEXT
);
CREATE TABLE divisions (
  division_id INTEGER PRIMARY KEY, name_en TEXT, name_bn TEXT,
  area_km2 REAL, population INTEGER
);
CREATE TABLE districts (
  district_id INTEGER PRIMARY KEY, division_id INTEGER,
  name_en TEXT, name_bn TEXT, population INTEGER, literacy_rate REAL
);
CREATE TABLE garment_factories (
  factory_id INTEGER PRIMARY KEY, name TEXT, district_id INTEGER,
  workers INTEGER, min_wage INTEGER, max_wage INTEGER,
  export_usd REAL, compliance_score INTEGER, incidents INTEGER
);
CREATE TABLE remittance_2026 (
  id INTEGER PRIMARY KEY, month TEXT, country TEXT,
  usd_amount REAL, workers_count INTEGER
);
CREATE TABLE inflation_2026 (
  id INTEGER PRIMARY KEY, month TEXT, cpi REAL,
  food_inflation REAL, non_food_inflation REAL
);
CREATE TABLE idp_2026 (
  id INTEGER PRIMARY KEY, division TEXT, district TEXT, cause TEXT,
  households INTEGER, persons INTEGER, date TEXT
);
CREATE TABLE power_outages (
  id INTEGER PRIMARY KEY, outage_date TEXT, district TEXT,
  hours REAL, affected_customers INTEGER
);
CREATE TABLE e_services (
  service_id INTEGER PRIMARY KEY, service_name TEXT, ministry TEXT,
  digital_status TEXT, users INTEGER, district_coverage TEXT
);
CREATE TABLE rice_prices (
  id INTEGER PRIMARY KEY, price_date TEXT, district TEXT,
  variety TEXT, price_per_kg REAL
);
`;

function sqlValue(v: string | number | null): string {
  if (v === null) return 'NULL';
  if (typeof v === 'number') return String(v);
  return `'${v.replace(/'/g, "''")}'`;
}

function insertStmt(
  table: string,
  columns: string[],
  rows: readonly (readonly (string | number)[])[],
): string {
  const values = rows
    .map((row) => `(${row.map(sqlValue).join(', ')})`)
    .join(',\n');
  return `INSERT INTO ${table} (${columns.join(', ')}) VALUES\n${values};`;
}

const SEED = [
  insertStmt(
    'cha_stall',
    ['id', 'sale_date', 'day_name', 'shift', 'item', 'item_count', 'unit_price', 'revenue', 'customer', 'sugar_level'],
    CHA_SALES.map((s) => [s.id, s.date, s.day, s.shift, s.item, s.itemCount, s.unitPrice, s.revenue, s.customer, s.sugar]),
  ),
  insertStmt(
    'divisions',
    ['division_id', 'name_en', 'name_bn', 'area_km2', 'population'],
    DIVISIONS.map((d) => [d.id, d.nameEn, d.nameBn, d.area, d.population]),
  ),
  insertStmt(
    'districts',
    ['district_id', 'division_id', 'name_en', 'name_bn', 'population', 'literacy_rate'],
    DISTRICTS.map((d) => [d.id, d.divisionId, d.nameEn, d.nameBn, d.population, d.literacy]),
  ),
  insertStmt(
    'garment_factories',
    ['factory_id', 'name', 'district_id', 'workers', 'min_wage', 'max_wage', 'export_usd', 'compliance_score', 'incidents'],
    FACTORIES.map((f) => [f.id, f.name, f.districtId, f.workers, f.minWage, f.maxWage, f.exportUsd, f.compliance, f.incidents]),
  ),
  insertStmt(
    'remittance_2026',
    ['id', 'month', 'country', 'usd_amount', 'workers_count'],
    REMITTANCE.map((r) => [r.id, r.month, r.country, r.usd, r.workers]),
  ),
  insertStmt(
    'inflation_2026',
    ['id', 'month', 'cpi', 'food_inflation', 'non_food_inflation'],
    INFLATION.map((i) => [i.id, i.month, i.cpi, i.food, i.nonFood]),
  ),
  insertStmt(
    'idp_2026',
    ['id', 'division', 'district', 'cause', 'households', 'persons', 'date'],
    IDP.map((i) => [i.id, i.division, i.district, i.cause, i.households, i.persons, i.date]),
  ),
  insertStmt(
    'power_outages',
    ['id', 'outage_date', 'district', 'hours', 'affected_customers'],
    OUTAGES.map((o) => [o.id, o.date, o.district, o.hours, o.customers]),
  ),
  insertStmt(
    'e_services',
    ['service_id', 'service_name', 'ministry', 'digital_status', 'users', 'district_coverage'],
    ESERVICES.map((e) => [e.id, e.name, e.ministry, e.status, e.users, e.coverage]),
  ),
  insertStmt(
    'rice_prices',
    ['id', 'price_date', 'district', 'variety', 'price_per_kg'],
    RICE.map((r) => [r.id, r.date, r.district, r.variety, r.price]),
  ),
].join('\n');

let dbPromise: Promise<Database> | null = null;

async function getDatabase(): Promise<Database> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const SQL = await initSql();
      const db = new SQL.Database();
      db.run(SCHEMA);
      db.run(SEED);
      return db;
    })().catch((error) => {
      // Allow a retry instead of caching a permanently rejected promise.
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}

/**
 * The ledger originally called its quantity `cups` and its price `price_per_cup`.
 * Old bookmarks and queries must keep working after the clearer rename, so we
 * translate those two identifiers outside comments and string literals.
 */
export function normalizeLegacyColumns(sql: string): string {
  let out = '';
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];

    // Leave comments untouched.
    if (ch === '-' && sql[i + 1] === '-') {
      const end = sql.indexOf('\n', i);
      const stop = end === -1 ? sql.length : end;
      out += sql.slice(i, stop);
      i = stop;
      continue;
    }
    if (ch === '/' && sql[i + 1] === '*') {
      const end = sql.indexOf('*/', i + 2);
      const stop = end === -1 ? sql.length : end + 2;
      out += sql.slice(i, stop);
      i = stop;
      continue;
    }

    // Leave string / quoted identifiers untouched (including doubled quotes).
    if (ch === "'" || ch === '"' || ch === '`') {
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === ch) {
          if (sql[j + 1] === ch) { j += 2; continue; }
          j += 1;
          break;
        }
        j += 1;
      }
      out += sql.slice(i, j);
      i = j;
      continue;
    }

    // Translate bare identifiers only.
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < sql.length && /[A-Za-z0-9_]/.test(sql[j])) j += 1;
      const word = sql.slice(i, j);
      const lower = word.toLowerCase();
      out += lower === 'cups' ? 'item_count' : lower === 'price_per_cup' ? 'unit_price' : word;
      i = j;
      continue;
    }

    out += ch;
    i += 1;
  }
  return out;
}

/**
 * Lesson validators need to see string literals (e.g. `WHERE item = 'Cha'`)
 * but must not be fooled by keywords hidden in comments. `stripLiterals`
 * erases the values, so validation uses this comment-only version instead.
 */
export function stripComments(sql: string): string {
  const normalized = normalizeLegacyColumns(sql);
  let out = '';
  let i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];

    if (ch === '-' && normalized[i + 1] === '-') {
      const end = normalized.indexOf('\n', i);
      i = end === -1 ? normalized.length : end;
      out += ' ';
      continue;
    }
    if (ch === '/' && normalized[i + 1] === '*') {
      const end = normalized.indexOf('*/', i + 2);
      i = end === -1 ? normalized.length : end + 2;
      out += ' ';
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      let j = i + 1;
      while (j < normalized.length) {
        if (normalized[j] === ch) {
          if (normalized[j + 1] === ch) { j += 2; continue; }
          j += 1;
          break;
        }
        j += 1;
      }
      out += normalized.slice(i, j);
      i = j;
      continue;
    }

    out += ch;
    i += 1;
  }
  return out;
}

/** Remove comments and string literals so we can safely inspect statement structure. */
export function stripLiterals(sql: string): string {
  return normalizeLegacyColumns(sql)
    .replace(/--[^\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/'(?:''|[^'])*'/g, "''")
    .replace(/"(?: ""|[^"])*"/g, '""');
}

/** Execute a single read-only SQL query against the in-browser database. */
export async function executeQuery(sql: string): Promise<QueryOutcome> {
  const trimmed = sql.trim().replace(/;+\s*$/, '');
  if (!trimmed) return { ok: false, code: 'empty', error: 'Write a SQL query first.' };

  const runnable = normalizeLegacyColumns(trimmed);
  const structure = stripLiterals(runnable);
  if (/;/.test(structure)) {
    return { ok: false, code: 'multiple-statements', error: 'Please run one statement at a time.' };
  }
  const WRITE_VERBS = /^(DELETE|UPDATE|INSERT|DROP|ALTER|CREATE|REPLACE|TRUNCATE|VACUUM|PRAGMA|ATTACH|DETACH)\b/i;
  const WRITE_ANYWHERE = /\b(DELETE|UPDATE|INSERT|DROP|ALTER|CREATE|REPLACE|TRUNCATE|VACUUM|PRAGMA|ATTACH|DETACH)\b/i;
  const readOnlyError: QueryOutcome = {
    ok: false,
    code: 'write-operation',
    error: 'This sandbox is read-only — write operations are not allowed.',
  };

  const firstWord = structure.trim().split(/\s+/)[0]?.toUpperCase();
  // A statement that starts with a write verb is a write attempt (UPDATE, INSERT, DELETE, ...).
  if (WRITE_VERBS.test(structure.trim())) return readOnlyError;
  if (firstWord !== 'SELECT' && firstWord !== 'WITH') {
    return { ok: false, code: 'non-select', error: 'Only SELECT queries are allowed in this sandbox.' };
  }
  // SQLite also allows WITH ... DELETE / UPDATE / INSERT, so scan those too.
  // Literals and comments are already stripped, so quoted values can't trigger this.
  if (firstWord === 'WITH' && WRITE_ANYWHERE.test(structure)) return readOnlyError;

  try {
    const db = await getDatabase();
    const results = db.exec(runnable);
    if (results.length === 0) {
      return { ok: true, result: { columns: [], values: [] } };
    }
    const last = results[results.length - 1];
    return {
      ok: true,
      result: {
        columns: last.columns,
        values: last.values.map((row) =>
          row.map((cell) => (typeof cell === 'string' || typeof cell === 'number' || cell === null ? cell : null)),
        ),
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      code: classifySqlError(message),
      error: message,
    };
  }
}
