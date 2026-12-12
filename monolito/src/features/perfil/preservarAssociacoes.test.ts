import { expect, it } from 'vitest';
import { preservarAssociacoes } from './preservarAssociacoes';
it('preserva vínculos fora da lista visível e permite remoção explícita', () => {
  const recursos = Array.from({ length: 25 }, (_, i) => ({ id: String(i) }));
  const linhas = preservarAssociacoes({ '24': ['view'], oculto: ['update'], '0': [] }, recursos.slice(0, 20));
  expect(linhas).toHaveLength(22);
  expect(linhas.find((l) => l.recursoId === '24')?.permissaoIds).toEqual(['view']);
  expect(linhas.find((l) => l.recursoId === 'oculto')?.permissaoIds).toEqual(['update']);
  expect(linhas.find((l) => l.recursoId === '0')?.permissaoIds).toEqual([]);
});
