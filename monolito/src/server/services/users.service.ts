import bcrypt from "bcryptjs";
import { z } from "zod";
import { usuarioContaSchema, usuarioFormSchema } from "../../schemas/usuarioSchema";
import { changePassword, deleteUser, findPassword, findUser, persistUser, updateName } from "../repositories/users.repository";
import { ApiError, parse, requireRow } from "../api-error";

const password = usuarioFormSchema.shape.senha.refine(
  (value) => Buffer.byteLength(value) <= 72 && (value === "" || !!value.trim()),
  "Informe uma senha válida de até 72 bytes.",
);
const userSchema = usuarioFormSchema.extend({
  nome: usuarioFormSchema.shape.nome.trim().min(1, "Nome é obrigatório"),
  senha: password.optional(),
});
const accountSchema = z.object({
  nome: z.string(),
  senha: password.default(""),
  senhaAtual: z.string().default(""),
}).pipe(usuarioContaSchema);

export async function readUser(id: string) {
  return requireRow(await findUser(id));
}

export async function saveUser(body: unknown, id?: string) {
  const { cpf, nome, perfilId, senha, ativo } = parse(userSchema, body);
  if (!id && !senha) {
    throw new ApiError(400, "Informe uma senha.", [{ field: "senha", message: "Senha é obrigatória." }]);
  }
  const normalized = cpf.replace(/\D/g, "");
  const hash = senha ? await bcrypt.hash(senha, 12) : null;
  const saved = await persistUser({ cpf: normalized, nome, perfilId, ativo, hash }, id);
  return readUser(requireRow(saved).id);
}

export async function updateAccount(id: string, body: unknown) {
  const { nome, senha, senhaAtual } = parse(accountSchema, body);
  if (senha) {
    const current = await findPassword(id);
    if (!current || Buffer.byteLength(senhaAtual) > 72 || !await bcrypt.compare(senhaAtual, current.senha)) {
      throw new ApiError(400, "Senha atual incorreta.", [{ field: "senhaAtual", message: "Senha atual incorreta." }]);
    }
    const rowCount = await changePassword(id, nome, await bcrypt.hash(senha, 12), current.senha);
    if (!rowCount) throw new ApiError(409, "A senha já foi alterada. Tente novamente.");
  } else {
    await updateName(id, nome);
  }
  return readUser(id);
}

export async function removeUser(id: string, accountId: string) {
  if (id === accountId) throw new ApiError(409, "Você não pode excluir sua própria conta.");
  requireRow(await deleteUser(id));
}
