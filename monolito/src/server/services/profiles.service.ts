import { z } from "zod";
import { perfilFormSchema } from "../../schemas/perfilSchema";
import { transaction } from "../db";
import { countActiveLinks, deleteProfile, findProfile, persistProfile, replaceLinks } from "../repositories/profiles.repository";
import { ApiError, parse, requireRow } from "../api-error";

const uuid = z.string().uuid();
const profileSchema = perfilFormSchema.extend({
  perfilRecurso: z.record(uuid, z.array(uuid)).refine(
    (links) => Object.values(links).some((items) => items.length),
    "Inclua pelo menos uma permissão para salvar o perfil.",
  ),
});

export async function readProfile(id: string) {
  return requireRow(await findProfile(id));
}

export async function saveProfile(body: unknown, id?: string) {
  const { nome, descricao, ativo, perfilRecurso } = parse(profileSchema, body);
  const links = Object.entries(perfilRecurso).flatMap(([resource, items]) =>
    items.map((permission) => ({ resource, permission })),
  );
  const profileId = await transaction(async (db) => {
    const saved = requireRow(await persistProfile(db, { nome, descricao, ativo }, id));
    const total = await countActiveLinks(db, links);
    if (total !== links.length) {
      throw new ApiError(400, "Confira se os recursos e permissões são válidos, ativos e sem duplicatas.");
    }
    await replaceLinks(db, saved.id, links);
    return saved.id;
  });
  return readProfile(profileId);
}

export async function removeProfile(id: string) {
  requireRow(await deleteProfile(id));
}
