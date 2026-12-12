import { database } from "../db";

type UserData = { cpf: string; nome: string; perfilId: string; ativo: boolean; hash: string | null };

export const usersSelect = `SELECT u.id, u.cpf, u.nome, u.ativo, u.perfil_id AS "perfilId", p.nome AS perfil
  FROM usuario u JOIN perfil p ON p.id = u.perfil_id`;

export async function findUser(id: string) {
  const { rows } = await database().query(`${usersSelect} WHERE u.id = $1`, [id]);
  return rows[0];
}

export async function persistUser({ cpf, nome, perfilId, ativo, hash }: UserData, id?: string) {
  const { rows } = id
    ? await database().query<{ id: string }>(
        `UPDATE usuario SET cpf = $1, nome = $2, perfil_id = $3, ativo = $4, senha = COALESCE($5, senha)
         WHERE id = $6 RETURNING id`, [cpf, nome, perfilId, ativo, hash, id],
      )
    : await database().query<{ id: string }>(
        "INSERT INTO usuario (cpf, nome, perfil_id, ativo, senha) VALUES ($1, $2, $3, $4, $5) RETURNING id",
        [cpf, nome, perfilId, ativo, hash],
      );
  return rows[0];
}

export async function findPassword(id: string) {
  const { rows: [current] } = await database().query<{ senha: string }>(
    "SELECT senha FROM usuario WHERE id = $1", [id],
  );
  return current;
}

export async function changePassword(id: string, nome: string, hash: string, previousHash: string) {
  const { rowCount } = await database().query(
    "UPDATE usuario SET nome = $1, senha = $2 WHERE id = $3 AND senha = $4",
    [nome, hash, id, previousHash],
  );
  return rowCount;
}

export async function updateName(id: string, nome: string) {
  await database().query("UPDATE usuario SET nome = $1 WHERE id = $2", [nome, id]);
}

export async function deleteUser(id: string) {
  const { rows } = await database().query("DELETE FROM usuario WHERE id = $1 RETURNING id", [id]);
  return rows[0];
}
