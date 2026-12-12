import bcrypt from "bcryptjs";
import type { ResourcePermissions } from "../../auth/permissions";
import { findActiveIdentity, findCredentials, findPermissions } from "../repositories/identity.repository";

export { findActiveIdentity as activeIdentity };

export async function permissions(perfilId: string): Promise<ResourcePermissions> {
  const rows = await findPermissions(perfilId);
  return Object.fromEntries(rows.map(({ recurso, permissoes }) => [recurso, permissoes]));
}

// Mantém uma comparação BCrypt para CPFs inexistentes.
const dummyHash = "$2b$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW";

export async function authenticate(cpf: string, senha: string) {
  const normalized = cpf.replace(/\D/g, "");
  if (normalized.length !== 11 || !senha || Buffer.byteLength(senha) > 72) return null;

  const account = await findCredentials(normalized);
  const valid = await bcrypt.compare(senha, account?.senha ?? dummyHash);
  if (!account || !valid) return null;
  return findActiveIdentity(account.id);
}
