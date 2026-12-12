import { Pool, type PoolClient } from "pg";
import { databaseSchema, databaseUrl } from "../../db/config.mjs";

const runtime = globalThis as typeof globalThis & { monolitoPool?: Pool };

export function database() {
  return runtime.monolitoPool ??= new Pool({
    connectionString: databaseUrl(),
    options: `-c search_path=${databaseSchema()}`,
    connectionTimeoutMillis: 5000,
  });
}

export async function transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await database().connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
