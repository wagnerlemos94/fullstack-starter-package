# Instruções do monólito Next.js

- Use Pages Router. Telas ficam em `src/pages`, hooks de apresentação em `src/features/<domínio>` e contratos HTTP em `src/hooks/api/<domínio>`.
- Preserve `ApiResult<T>`, a paginação iniciada em zero e os nomes dos campos consumidos pelas telas. Use os componentes, schemas Zod e utilitários existentes.
- As rotas em `src/pages/api/backend` atendem a API local. Mantenha consultas e regras de servidor em `src/server`; código do navegador não pode importar esse diretório.
- Rotas tratam HTTP, sessão e autorização. Organize as regras de negócio e os limites de transação em `src/server/services`, e as consultas SQL e gravações em `src/server/repositories`. Os repositórios recebem dados já validados pelos serviços.
- NextAuth mantém a sessão em cookie. A API verifica a conta ativa e as permissões no banco em cada requisição. Preserve a consulta pela identidade autenticada em `/usuario/me` e valide a senha atual ao alterá-la.
- Use consultas parametrizadas e transações para alterações de perfis e permissões. Adicione novas migrations versionadas em `db/` sem editar as já aplicadas.
- Execute `npm run typecheck`, `npm test` e `npm run lint`. Execute `npm run build` para mudanças em rotas, configuração, renderização ou compilação.
- Consulte o guia local de Next.js em `node_modules/next/dist/docs/` antes de alterar código específico do framework.
