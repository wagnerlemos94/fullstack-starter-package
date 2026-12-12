export function preservarAssociacoes(atuais: Record<string, string[]>, recursos: { id: string }[]) {
  const ids = new Set([...recursos.map((recurso) => recurso.id), ...Object.keys(atuais)]);
  return [...ids].map((recursoId) => ({ recursoId, permissaoIds: atuais[recursoId] ?? [] }));
}
