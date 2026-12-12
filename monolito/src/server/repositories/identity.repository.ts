import { database } from "../db";
import type { Permission } from "../../auth/permissions";

type Identity = { id: string; cpf: string; nome: string; perfilId: string };

export async function findActiveIdentity(id: string): Promise<Identity | null> {
  const { rows } = await database().query<Identity>(
    `SELECT u.id, u.cpf, u.nome, u.perfil_id AS "perfilId"
     FROM usuario u JOIN perfil p ON p.id = u.perfil_id
     WHERE u.id = $1 AND u.ativo AND p.ativo`,
    [id],
  );
  return rows[0] ?? null;
}

export async function findPermissions(perfilId: string) {
  const { rows } = await database().query<{ recurso: string; permissoes: Permission[] }>(
    `SELECT r.chave AS recurso, array_agg(p.chave) AS permissoes
     FROM perfil_recurso pr
     JOIN recurso r ON r.id = pr.recurso_id AND r.ativo
     JOIN permissao p ON p.id = pr.permissao_id AND p.ativo
     WHERE pr.perfil_id = $1 GROUP BY r.chave`,
    [perfilId],
  );
  return rows;
}

export async function findCredentials(cpf: string) {
  const { rows: [account] } = await database().query<{ id: string; senha: string }>(
    "SELECT id, senha FROM usuario WHERE cpf = $1", [cpf],
  );
  return account;
}
