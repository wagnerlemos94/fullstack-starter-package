import type { PoolClient } from "pg";
import { database } from "../db";

type ProfileData = { nome: string; descricao: string; ativo: boolean };
type Link = { resource: string; permission: string };

export const profilesSelect = "SELECT id, nome, chave, descricao, ativo FROM perfil";

export async function findProfile(id: string) {
  const { rows } = await database().query(
    `SELECT p.*, COALESCE((
       SELECT jsonb_object_agg(recurso_id, permissoes)
       FROM (
         SELECT recurso_id, array_agg(permissao_id) AS permissoes
         FROM perfil_recurso WHERE perfil_id = p.id GROUP BY recurso_id
       ) AS links
     ), '{}'::jsonb) AS "perfilRecurso" FROM perfil p WHERE p.id = $1`, [id],
  );
  return rows[0];
}

export async function persistProfile(db: PoolClient, { nome, descricao, ativo }: ProfileData, id?: string) {
  const { rows } = id
    ? await db.query<{ id: string }>("UPDATE perfil SET nome = $1, descricao = $2, ativo = $3 WHERE id = $4 RETURNING id",
        [nome, descricao, ativo, id])
    : await db.query<{ id: string }>("INSERT INTO perfil (nome, chave, descricao, ativo) VALUES ($1, $1, $2, $3) RETURNING id",
        [nome, descricao, ativo]);
  return rows[0];
}

export async function countActiveLinks(db: PoolClient, links: Link[]) {
  const { rows: [checked] } = await db.query<{ total: number }>(
    `SELECT count(DISTINCT (resource, permission))::int AS total
     FROM jsonb_to_recordset($1::jsonb) AS link(resource uuid, permission uuid)
     JOIN recurso r ON r.id = resource AND r.ativo
     JOIN permissao p ON p.id = permission AND p.ativo`,
    [JSON.stringify(links)],
  );
  return checked.total;
}

export async function replaceLinks(db: PoolClient, profileId: string, links: Link[]) {
  await db.query("DELETE FROM perfil_recurso WHERE perfil_id = $1", [profileId]);
  await db.query(
    `INSERT INTO perfil_recurso (perfil_id, recurso_id, permissao_id)
     SELECT $1, resource, permission
     FROM jsonb_to_recordset($2::jsonb) AS link(resource uuid, permission uuid)`,
    [profileId, JSON.stringify(links)],
  );
}

export async function deleteProfile(id: string) {
  const { rows } = await database().query("DELETE FROM perfil WHERE id = $1 RETURNING id", [id]);
  return rows[0];
}
