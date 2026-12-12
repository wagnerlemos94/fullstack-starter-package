import { z } from "zod";
import { parse, requireRow } from "../api-error";
import { countCatalogs, findCatalogEntry, findPage, type Catalog } from "../repositories/catalog.repository";

const pagination = z.object({
  page: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().max(2147483647)).default(0),
  size: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(100)).default(10),
});

export async function list(catalog: Catalog, query: unknown) {
  const { page, size } = parse(pagination, query);
  const { content, total } = await findPage(catalog, page, size);
  return { content, page, size, totalElements: total, totalPages: Math.ceil(total / size) };
}

export async function readCatalogEntry(catalog: "recurso" | "permissao", id: string) {
  return requireRow(await findCatalogEntry(catalog, id));
}

export { countCatalogs as dashboard };
