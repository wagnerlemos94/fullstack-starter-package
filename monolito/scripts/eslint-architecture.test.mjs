import path from 'node:path';
import { Linter } from 'eslint';
import { expect, it } from 'vitest';
import architecture from './eslint-architecture.mjs';

function lint(code, filename) {
  return new Linter().verify(code, [{
    files: ['**/*.{ts,tsx}'],
    plugins: { architecture },
    rules: { 'architecture/boundaries': 'error' },
  }], { filename: path.resolve(filename) });
}

it.each([
  ['src/features/usuario/useUsuario.ts', "import page from '../../pages/usuario';", 'routes'],
  ['src/features/usuario/useUsuario.ts', "import api from '@/server/backend';", 'server'],
  ['src/hooks/api/usuario/useApiUsuario.ts', "export * from '@/features/usuario/useUsuario';", 'presentation'],
  ['src/components/Modal.tsx', "export { default } from '../features/usuario/useUsuario';", 'presentation'],
  ['src/services/api.ts', "const backend = import('../server/backend');", 'server'],
])('impede dependência indevida em %s', (filename, code, messageId) => {
  expect(lint(code, filename)).toEqual([expect.objectContaining({ messageId })]);
});

it.each([
  ['src/pages/usuario/index.tsx', "import useUsuario from '@/features/usuario/useUsuario';"],
  ['src/pages/api/backend/proxy.ts', "import { getBackendUrl } from '@/server/backend';"],
  ['src/features/usuario/useUsuario.ts', "import api from '@/hooks/api/usuario/useApiUsuario';"],
  ['src/layout/components/Head/index.tsx', "import { useLogin } from '@/features/auth/useLogin';"],
  ['src/auth/account-session.test.ts', "import { authOptions } from '../pages/api/auth/nextauth';"],
])('preserva dependência permitida em %s', (filename, code) => {
  expect(lint(code, filename)).toEqual([]);
});
