import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';

const globalForPg = globalThis as unknown as {
  __staffordPgPool?: Pool;
};

export function getPgPool(): Pool {
  if (!globalForPg.__staffordPgPool) {
    globalForPg.__staffordPgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 15,
      idleTimeoutMillis: 30_000,
    });
  }
  return globalForPg.__staffordPgPool;
}

export async function queryParameterized<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  return getPgPool().query<T>(sql, params);
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getPgPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
