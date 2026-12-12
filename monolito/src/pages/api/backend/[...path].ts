import { randomUUID } from "node:crypto";
import { STATUS_CODES } from "node:http";
import type { NextApiRequest, NextApiResponse } from "next";
import { getToken } from "next-auth/jwt";
import { z } from "zod";
import { hasPermission, type Permission } from "../../../auth/permissions";
import { isAccessTokenExpired } from "../../../auth/session";
import { ApiError, parse } from "../../../server/api-error";
import { dashboard, list, readCatalogEntry } from "../../../server/services/catalog.service";
import { activeIdentity, permissions } from "../../../server/services/identity.service";
import { readProfile, removeProfile, saveProfile } from "../../../server/services/profiles.service";
import { readUser, removeUser, saveUser, updateAccount } from "../../../server/services/users.service";

const resources = {
  usuario: "USUARIO",
  perfil: "PERFIL",
  recurso: "RECURSO",
  permissao: "PERMISSOES",
} as const;

const operations: Record<string, Permission> = { GET: "VIEW", POST: "CREATE", PUT: "UPDATE", DELETE: "DELETE" };
function checkMethod(req: NextApiRequest, res: NextApiResponse, allowed: string[]) {
  if (!req.method || !allowed.includes(req.method)) {
    res.setHeader("Allow", allowed.join(", "));
    throw new ApiError(405, "Método não permitido.");
  }
  if (req.method !== "GET" && req.headers["content-type"]?.split(";")[0].trim() !== "application/json") {
    throw new ApiError(415, "Envie a requisição com Content-Type application/json.");
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
    if (!token?.sub || isAccessTokenExpired(token.accessTokenExpiresAt)) {
      throw new ApiError(401, "Sessão inválida ou expirada.");
    }
    const account = await activeIdentity(token.sub);
    if (!account) throw new ApiError(401, "Sessão inválida ou expirada.");

    const [route, item, extra] = Array.isArray(req.query.path) ? req.query.path : [];
    if (!route || extra) throw new ApiError(404, "Rota não encontrada.");

    if (route === "usuario" && item === "me") {
      checkMethod(req, res, ["GET", "PUT"]);
      return res.json(req.method === "GET" ? await readUser(account.id) : await updateAccount(account.id, req.body));
    }

    const grants = await permissions(account.perfilId);
    if (route === "dashboard" && !item) {
      checkMethod(req, res, ["GET"]);
      if (!hasPermission(grants, "DASHBOARD", "VIEW")) throw new ApiError(403, "Acesso negado.");
      return res.json(await dashboard());
    }

    if (!Object.hasOwn(resources, route)) throw new ApiError(404, "Rota não encontrada.");
    const catalog = route as keyof typeof resources;
    const editable = route === "usuario" || route === "perfil";
    const allowed = !editable ? ["GET"] : item ? ["GET", "PUT", "DELETE"] : ["GET", "POST"];
    checkMethod(req, res, allowed);
    if (!hasPermission(grants, resources[catalog], operations[req.method ?? ""])) {
      throw new ApiError(403, "Acesso negado.");
    }

    const id = item ? parse(z.uuid("Identificador inválido."), item) : undefined;
    if (req.method === "GET") {
      if (!id) return res.json(await list(catalog, req.query));
      if (catalog === "perfil") return res.json(await readProfile(id));
      if (catalog === "usuario") return res.json(await readUser(id));
      return res.json(await readCatalogEntry(catalog, id));
    }

    if (req.method === "DELETE" && id) {
      if (catalog === "usuario") await removeUser(id, account.id);
      else await removeProfile(id);
      return res.status(204).end();
    }

    const result = route === "usuario" ? await saveUser(req.body, id) : await saveProfile(req.body, id);
    return res.status(id ? 200 : 201).json(result);
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    const errorId = randomUUID();
    let failure: ApiError;
    if (error instanceof ApiError) {
      failure = error;
    } else if (code === "23505" || code === "23503") {
      failure = new ApiError(409, "Já existe um registro com esses dados ou há vínculos que impedem a operação.");
    } else {
      console.error("Erro na API", errorId, code ?? (error instanceof Error ? error.name : "desconhecido"));
      failure = new ApiError(500, "Erro interno do servidor. Tente novamente mais tarde.");
    }
    return res.status(failure.status).json({
      status: failure.status,
      error: STATUS_CODES[failure.status],
      message: failure.message,
      errorId,
      errors: failure.errors,
    });
  }
}
