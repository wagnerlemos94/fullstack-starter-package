import path from 'node:path';

const normalize = (value) => value.replaceAll('\\', '/');

export const boundaries = {
  meta: {
    type: 'problem', schema: [],
    messages: {
      routes: 'A funcionalidade não importa pages; a rota compõe a funcionalidade.',
      server: 'Código do navegador não importa infraestrutura de src/server.',
      presentation: 'Contratos de API, componentes e infraestrutura não dependem de features.',
    },
  },
  create(context) {
    const filename = normalize(context.filename);
    if (/\.test\.[cm]?[jt]sx?$/.test(filename)) return {};
    const index = filename.lastIndexOf('/src/');
    if (index < 0) return {};
    const src = filename.slice(0, index + 5);
    const local = filename.slice(index + 5);
    if (local.startsWith('pages/') || local.startsWith('server/')) return {};
    // Layouts podem compor funcionalidades, como o logout no cabeçalho existente.
    const infrastructure = /^(hooks\/api|components|services|schemas|utils|auth|config|types)\//.test(local);

    function check(node, source) {
      if (typeof source !== 'string') return;
      const resolved = source.startsWith('@/') ? path.resolve(src, source.slice(2))
        : source.startsWith('.') ? path.resolve(path.dirname(filename), source) : null;
      if (!resolved) return;
      const target = normalize(resolved);
      const messageId = target.startsWith(`${src}pages/`) ? 'routes'
        : target.startsWith(`${src}server/`) ? 'server'
        : infrastructure && target.startsWith(`${src}features/`) ? 'presentation' : null;
      if (messageId) context.report({ node, messageId });
    }

    return {
      ImportDeclaration: (node) => check(node.source, node.source.value),
      ExportNamedDeclaration: (node) => node.source && check(node.source, node.source.value),
      ExportAllDeclaration: (node) => check(node.source, node.source.value),
      ImportExpression: (node) => check(node.source, node.source.value),
    };
  },
};

const architecture = { rules: { boundaries } };
export default architecture;
