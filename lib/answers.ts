import { executeQuery, type QueryResult } from './db';
import type { Level } from './levels';

type Cell = QueryResult['values'][number][number];

const expectedCache = new Map<number, QueryResult>();

/** Normalise a cell so equivalent representations compare equal. */
function cellKey(value: Cell): string {
  if (value === null) return 'null';
  if (typeof value === 'number') return `n:${Number(value.toFixed(4))}`;
  return `s:${value}`;
}

function rowKey(row: readonly Cell[]): string {
  return row.map(cellKey).join('\u0001');
}

/**
 * Compare result *values* rather than SQL text. Column names/aliases and row
 * order don't matter — what matters is that the learner got the right answer.
 */
function sameResult(actual: QueryResult, expected: QueryResult): boolean {
  if (actual.columns.length !== expected.columns.length) return false;
  if (actual.values.length !== expected.values.length) return false;
  const a = actual.values.map(rowKey).sort();
  const b = expected.values.map(rowKey).sort();
  return a.every((key, i) => key === b[i]);
}

export async function getExpectedResult(level: Level): Promise<QueryResult | null> {
  const cached = expectedCache.get(level.id);
  if (cached) return cached;
  const outcome = await executeQuery(level.solution);
  if (!outcome.ok) return null;
  expectedCache.set(level.id, outcome.result);
  return outcome.result;
}

/**
 * A dispatch is accepted when it shows the expected data, even if the query is
 * written differently from the worked solution. The original concept check is
 * kept as a fast path; result equivalence is the fair fallback.
 */
export async function isCorrectAnswer(
  level: Level,
  result: QueryResult,
  sql: string,
): Promise<boolean> {
  if (result.columns.length === 0) return false;
  if (level.validate(result, sql)) return true;
  const expected = await getExpectedResult(level);
  return expected !== null && sameResult(result, expected);
}
