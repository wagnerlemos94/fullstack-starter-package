export function databaseSchema() {
  const schema = process.env.DB_SCHEMA ?? "starter_package";
  if (!/^[a-zA-Z0-9_]{1,63}$/.test(schema)) {
    throw new Error("DB_SCHEMA inválido.");
  }
  return `"${schema}"`;
}

export function databaseUrl() {
  if (!process.env.DATABASE_URL) throw new Error("Configure DATABASE_URL.");
  return process.env.DATABASE_URL;
}
