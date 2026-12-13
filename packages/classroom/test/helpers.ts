export function d1Meta(changes = 1): D1Meta & Record<string, unknown> {
  return {
    duration: 0,
    size_after: 0,
    rows_read: 0,
    rows_written: 0,
    last_row_id: 0,
    changed_db: changes > 0,
    changes,
  };
}

function rawOf(options: { columnNames: true }): Promise<[string[], ...unknown[]]>;
function rawOf(options?: { columnNames?: false }): Promise<unknown[]>;
async function rawOf(_options?: { columnNames?: boolean }): Promise<unknown[]> {
  return [];
}

function sessionOf(db: D1Database): D1DatabaseSession {
  return {
    prepare: (query) => db.prepare(query),
    batch: (statements) => db.batch(statements),
    getBookmark: () => null,
  };
}

export interface CannedDb {
  db: D1Database;
  prepared: string[];
  bound: Array<{ sql: string; values: unknown[] }>;
}

export interface CannedDbOptions {
  firstRow?: unknown;
  allFailure?: Error;
  runFailure?: Error;
  runChanges?: number;
}

export function cannedDbOf(options: CannedDbOptions = {}): CannedDb {
  const { firstRow = null, allFailure, runFailure, runChanges = 1 } = options;
  const prepared: string[] = [];
  const bound: Array<{ sql: string; values: unknown[] }> = [];
  const statementOf = (sql: string): D1PreparedStatement => {
    const statement: D1PreparedStatement = {
      bind: (...values: unknown[]) => {
        bound.push({ sql, values });
        return statement;
      },
      first: async () => firstRow,
      run: async () => {
        if (runFailure) throw runFailure;
        return { results: [], meta: d1Meta(runChanges), success: true };
      },
      all: async () => {
        if (allFailure) throw allFailure;
        return { results: [], meta: d1Meta(0), success: true };
      },
      raw: rawOf,
    };
    return statement;
  };
  const db: D1Database = {
    prepare: (query) => {
      prepared.push(query);
      return statementOf(query);
    },
    batch: async () => [],
    exec: async () => ({ count: 0, duration: 0 }),
    withSession: () => sessionOf(db),
    dump: async () => new ArrayBuffer(0),
  };
  return { db, prepared, bound };
}
