import { readFile, readdir } from "node:fs/promises";
import pg from "pg";
import bcrypt from "bcryptjs";
import { databaseSchema, databaseUrl } from "../db/config.mjs";

const schema = databaseSchema();
const db = new pg.Client({ connectionString: databaseUrl() });
await db.connect();
try {
  await db.query("BEGIN");
  await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [schema]);
  await db.query(`CREATE SCHEMA IF NOT EXISTS ${schema}`);
  await db.query(`SET LOCAL search_path TO ${schema}`);
  await db.query("CREATE TABLE IF NOT EXISTS migrations (nome text PRIMARY KEY)");

  const migrations = new URL("../db/", import.meta.url);
  for (const name of (await readdir(migrations)).filter((file) => /^\d+-.+\.sql$/.test(file)).sort()) {
    const applied = await db.query("SELECT 1 FROM migrations WHERE nome = $1", [name]);
    if (applied.rowCount) continue;
    await db.query(await readFile(new URL(name, migrations), "utf8"));
    await db.query("INSERT INTO migrations (nome) VALUES ($1)", [name]);
  }

  const { ADMIN_CPF: cpf, ADMIN_SENHA: senha, ADMIN_NOME: nome = "Administrador" } = process.env;
  if (cpf !== undefined || senha !== undefined) {
    const normalized = cpf?.replace(/\D/g, "");
    if (!normalized || !/^\d{11}$/.test(normalized) || !senha?.trim()
        || senha.length < 8 || Buffer.byteLength(senha) > 72 || !nome.trim() || nome.length > 150) {
      throw new Error("Informe ADMIN_CPF, ADMIN_SENHA (8 caracteres a 72 bytes) e um nome válido.");
    }
    await db.query(
      `INSERT INTO usuario (cpf, nome, senha, perfil_id, ativo)
       SELECT $1, $2, $3, id, true FROM perfil WHERE chave = 'ADMIN'
       AND NOT EXISTS (SELECT 1 FROM usuario)
       ON CONFLICT (cpf) DO NOTHING`,
      [normalized, nome.trim(), await bcrypt.hash(senha, 12)],
    );
  }
  await db.query("COMMIT");
  console.log("Banco preparado.");
} catch (error) {
  await db.query("ROLLBACK");
  console.error("Falha ao preparar o banco:", error.message);
  process.exitCode = 1;
} finally {
  await db.end();
}
