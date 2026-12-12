# Starter Package

Aplicação Next.js com interface e API no mesmo processo, autenticação por CPF, minha conta, dashboard, usuários e perfis. Use PostgreSQL 14 ou mais recente e Node.js 24.

## Executar localmente

```powershell
npm ci
Copy-Item .env.example .env
```

Configure `DATABASE_URL`, `NEXTAUTH_SECRET` e `NEXTAUTH_URL` no `.env`. O schema padrão é `starter_package` e pode ser alterado por `DB_SCHEMA`.

Defina `ADMIN_CPF`, `ADMIN_SENHA` e, opcionalmente, `ADMIN_NOME` no ambiente da primeira execução da migration. O CPF tem 11 dígitos. Use uma senha com pelo menos 8 caracteres e até 72 bytes.

```powershell
npm run db:migrate
npm run dev
```

A migration cria o schema, registra as versões aplicadas e cria o administrador inicial quando as credenciais são fornecidas e a tabela de usuários está vazia. Depois da criação, retire as variáveis `ADMIN_*` do ambiente. Acesse http://localhost:3000 e entre com as credenciais configuradas.

## Produção

Aplique as migrations antes de iniciar a aplicação. `npm run db:migrate` lê `.env` quando presente e também aceita as variáveis pelo ambiente. Use uma conexão de migração com permissão de DDL e configure a aplicação com um usuário com permissão de acesso ao schema e aos dados. Configure `NEXTAUTH_URL` com a URL HTTPS do deploy.

```powershell
npm run build
npm start
```

O `Dockerfile` também empacota o processo Next.js na porta 3000. Execute as migrations a partir do código do projeto antes de subir a imagem.

## API e evolução

As rotas em `src/pages/api` chamam os módulos de `src/server/services`. Os serviços validam dados, aplicam regras de negócio e coordenam transações. As consultas e gravações PostgreSQL ficam em `src/server/repositories`.

O browser chama `/api/backend` na mesma origem. O NextAuth mantém a sessão em cookie e a API consulta permissões e situação da conta no banco a cada requisição. As listagens administrativas preservam o contrato `content`, `page`, `size`, `totalElements` e `totalPages`, com índice inicial zero.

Para extrair um domínio para Spring Boot, mantenha o caminho e os contratos que os hooks consomem, encaminhe as rotas desse domínio pelo Next.js e planeje a migração de dados e autenticação. O monólito tem migrations próprias e a sessão do NextAuth usa o cookie da aplicação.
