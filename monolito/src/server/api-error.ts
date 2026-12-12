import { z } from "zod";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly errors: Array<{ field: string; message: string }> = [],
  ) {
    super(message);
  }
}

export function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const errors = result.error.issues.map(({ path, message }) => ({ field: path.join("."), message }));
  throw new ApiError(400, "Confira os dados informados.", errors);
}

export function requireRow<T>(row: T | undefined): T {
  if (!row) throw new ApiError(404, "Registro não encontrado.");
  return row;
}
