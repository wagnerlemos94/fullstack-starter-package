import { database } from "../db";
import { usersSelect } from "./users.repository";
import { profilesSelect } from "./profiles.repository";

const catalogs = {
  usuario: { label: "Usuários", select: usersSelect },
  perfil: { label: "Perfis", select: profilesSelect },
  recurso: { label: "Recursos", select: "SELECT id, nome, chave, descricao, ativo FROM recurso" },
  permissao: { label: "Permissões", select: "SELECT id, nome, chave, descricao, ativo FROM permissao" },
};
export type Catalog = keyof typeof catalogs;

export async function findPage(catalog: Catalog, page: number, size: number) {
  const { select } = catalogs[catalog];
  const { rows: [{ content, total }] } = await database().query<{ content: unknown[]; total: number }>(
    `WITH records AS NOT MATERIALIZED (${select})
     SELECT (SELECT count(*)::int FROM records) AS total,
            COALESCE((SELECT jsonb_agg(items ORDER BY nome, id) FROM (
              SELECT * FROM records ORDER BY nome, id LIMIT $1 OFFSET $2
            ) items), '[]'::jsonb) AS content`, [size, page * size],
  );
  return { content, total };
}

export async function findCatalogEntry(catalog: "recurso" | "permissao", id: string) {
  const { rows } = await database().query(`SELECT * FROM (${catalogs[catalog].select}) AS records WHERE id = $1`, [id]);
  return rows[0];
}

export async function countCatalogs() {
  const { rows } = await database().query(
    Object.entries(catalogs).map(([table, { label }]) =>
      `SELECT '${label}' AS nome, NULL::text AS descricao, count(*)::int AS total,
       count(*) FILTER (WHERE ativo)::int AS ativos,
       count(*) FILTER (WHERE NOT ativo)::int AS inativos FROM ${table}`,
    ).join(" UNION ALL "),
  );
  return rows;
}

