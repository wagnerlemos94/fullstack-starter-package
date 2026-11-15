# Padrões incorporados do Lemos Automóvel

Análise do código local, dos `AGENTS.md`, da documentação de implantação e das conversas de desenvolvimento disponíveis em 10/10/2026. Este guia registra o que pode beneficiar novos projetos; os contratos executáveis continuam no backend e no frontend.

A evolução posterior está registrada na [reanálise de 15/11/2026](reanalise-lemos-2026-11.md), incluindo proxy Next.js, credenciais de migrations e fronteiras de arquitetura. As validações abaixo pertencem à primeira incorporação.

## Incorporado ao starter

| Melhoria | Implementação no starter | Motivo |
|---|---|---|
| Timeout e cancelamento HTTP | `frontend/src/services/api.ts`, `RequestOptions` | Evitar carregamento indefinido; permitir cancelar consultas antigas |
| Consulta de sessão compartilhada | Mesmo cliente HTTP | Compartilhar apenas a consulta em andamento, sem guardar uma sessão obsoleta |
| Chamadas públicas, multipart e binários | `apiGet`/`apiPost`, `apiUpload`, `apiBlob` | Reutilizar `ApiResult`, autenticação e tratamento de erros |
| Otimização opcional de fotos | `frontend/src/utils/otimizarImagem.ts` | Reduzir dimensão e tamanho antes do upload, com fallback ao arquivo original |
| Preservação de permissões na edição | `features/perfil/preservarAssociacoes.ts`, `useFormPerfil` | Manter associações fora da página visível e impedir salvar após falha de carga |
| Ações específicas na tabela | `DataTable.action.render` | Compor ações por linha sem duplicar a tabela nem remover edição/exclusão existentes |
| Paginação em português e rolagem horizontal | `DataTable` | Rótulos acessíveis e tabelas utilizáveis em telas estreitas |
| Autorização declarativa da própria conta | `UsuarioController`, `SecurityConfig` | Preservar endpoints próprios e CRUD herdado através de proxies de classe |
| Erros HTTP de entrada | `ApiExceptionHandler` | Retornar `400` para JSON/tipos inválidos e `405` para método não suportado |
| Mensagens de diagnóstico centralizadas | `MessageConstants`, JWT, CORS, validador arquitetural e controller base | Reutilizar textos sem misturar valores de protocolo com mensagens |
| Build Docker de produção | `backend/Dockerfile`, `.dockerignore` | Executar `clean verify`, usar credenciais temporárias de build e usuário sem privilégios |
| Instruções nos projetos gerados | `criar-projeto.ps1` | Transportar guia e AGENTS; excluir `.env`, logs e caches; renomear também o teste principal |

Os formulários continuam consultando uma página de 20 opções. A correção dos perfis preserva vínculos invisíveis, mas não oferece edição de todas as opções: isso exige uma consulta específica ou seleção paginada quando o projeto precisar.

## Instruções de desenvolvimento preservadas

- Cada tela pertence a `src/pages`; seus hooks de estado e comportamento ficam em `src/features/<domínio>`, e contratos HTTP em `src/hooks/api/<domínio>`.
- Amplie métodos e componentes existentes com parâmetros opcionais sem alterar o tipo de retorno. Evite frameworks genéricos de CRUD e serviços adicionais sem necessidade concreta.
- Services colaboram por interfaces. Regras de negócio e normalização ficam no backend; autorização visual não substitui autorização no servidor.
- Endpoints próprios usam `@PreAuthorize`; CRUD herdado preserva as checagens da biblioteca. Testes de anotações precisam executar o proxy Spring.
- Centralize mensagens, consulte contratos reais e mantenha validações de comportamento. Não reduza cobertura para acomodar testes quebrados.
- Ao diagnosticar falhas, confirme versão do processo, breakpoints, migrations e dados enviados. Um endpoint novo no código não prova que o processo em execução o carregou.
- Documente regras e usabilidade junto às funcionalidades. Capturas de tela para treinamento devem ocultar dados pessoais e segredos.

## Padrões para adotar conforme a necessidade

### Banco compartilhado e schemas

O Lemos Automóvel isola suas tabelas em um schema próprio. Para um projeto novo que compartilhe PostgreSQL, alinhe schema da conexão Hikari, `hibernate.default_schema`, schemas/default schema do Flyway e todas as consultas SQL. O usuário da aplicação deve ter somente as permissões necessárias ao schema.

O starter usa `starter_package` por padrão, configurável por `DB_SCHEMA`. Hikari, Hibernate e Flyway apontam para esse schema. A inicialização está em `db/project-migration`, sem referências a `public.`; o gerador adapta o nome padrão ao projeto. O histórico antigo em `db/migration` é preservado e não é executado pela configuração atual. Instalações existentes exigem planejamento da transferência de dados e reconciliação do histórico: a nova V1 consolidada não corresponde às V1–V8 anteriores. Não use `repair` para esconder incompatibilidades, nem copie host, usuário ou credenciais de outro projeto.

### Consultas e desempenho

Use projeções para listagens que precisam de poucos campos e planeje o carregamento de relacionamentos dentro da transação, com OSIV desativado. Evite inicializar a árvore inteira de permissões em consultas que só exibem o nome do perfil. Meça consultas por página; fetch join de coleções pode comprometer a paginação. Histórico e consultas em lote devem ser paginados quando crescerem. Em JPQL, compare enums com valores tipados, sem tratá-los como strings arbitrárias.

### Auditoria de alterações

O histórico do Lemos registra autor, entidade, registro, campo, valor anterior/novo e data. Quando o projeto exigir auditoria, defina campos auditáveis explicitamente, normalize valores monetários e registre a alteração na mesma transação. Exclua senhas, tokens, conteúdo binário e dados sensíveis desnecessários. Não aplique o snapshot reflexivo do Lemos indiscriminadamente aos usuários do starter.

### Upload e publicação em etapas

O Lemos salva ofertas como rascunho, envia fotos e só então ativa a publicação. Quando a operação envolver múltiplas requisições, preserve o ID já criado, permita retomar falhas sem duplicar o registro e valide os pré-requisitos de ativação no backend. Não permita remover o último arquivo obrigatório de um registro publicado.

No servidor, valide tamanho, quantidade e conteúdo real dos arquivos, além de propriedade/permissão do registro. A otimização do navegador é opcional e não substitui essas verificações. Consulte metadados sem carregar todos os bytes e use ETag/revalidação quando adequado. Limites, armazenamento, retenção e backup devem ser definidos para cada produto.

### Integrações externas

A integração Instagram do Lemos preserva tentativas e consulta seu status quando a confirmação não chega. Para qualquer integração com efeitos externos, separe o cliente HTTP da regra de negócio, configure timeout, mantenha credenciais no servidor e evite repetição automática quando o resultado é desconhecido. Use estados persistidos, idempotência e controle de concorrência conforme o contrato externo. Simule sucesso, rejeição, demora e ausência de confirmação nos testes.

### Área pública e administrativa

Quando houver catálogo público, use DTOs próprios sem custo interno, dados pessoais ou permissões administrativas. Defina rotas públicas explicitamente e teste o acesso anônimo; mantenha o restante protegido. Formulários públicos precisam de validação e proteção contra abuso apropriadas. Metadados, canonical, sitemap, robots e renderização no servidor pertencem ao catálogo específico. Preserve `/api/auth` do NextAuth ao encaminhar `/api` para Spring em um proxy.

### Dashboard e navegação

O Lemos possui indicadores específicos de estoque e agrupamento de menus. O starter já consulta seus indicadores na API e mostra atalhos conforme permissões. Ao crescer, agrupe menus por finalidade, esconda grupos vazios e renderize indicadores a partir de contratos tipados. Preserve dados anteriores durante falhas de atualização e ignore respostas de consultas obsoletas.

### Implantação

Use tags únicas por release e configure banco, JWT, CORS e NextAuth por ambiente. Variáveis `NEXT_PUBLIC_*` precisam estar corretas no build; a URL usada pelo servidor Next.js deve ser acessível a partir do container. Configure o health check em `/api/actuator/health`, acompanhe migrations e valide login/permissões após publicar. Preserve as rotas NextAuth no roteamento, tenha backup antes de mudanças no banco e avalie compatibilidade das migrations ao reverter uma imagem. Exemplos preenchidos do provedor devem permanecer fora do Git.

## Escopo da incorporação

Veículos, placas, marcas/modelos/versões, estoque, despesas, vendas, ofertas, leads, Instagram e a identidade visual preto/dourado são funcionalidades do produto Lemos. Seus modelos, seeds, migrations, assets e credenciais de implantação não fazem parte da base universal. Os padrões acima permitem reutilizar as decisões quando um novo projeto tiver a mesma necessidade.

Revogação de JWT após troca de senha, proteção contra tentativas repetidas de login e testes de migrations com PostgreSQL foram oportunidades identificadas na revisão do Lemos; não devem ser apresentados como implementações já disponíveis nesta incorporação.

## Validação da incorporação

- Backend: `clean verify` com Java 21 e cache Maven local — 97 testes passaram e limites JaCoCo atendidos.
- Frontend: 29 testes passaram, TypeScript, lint e build de produção aprovados.
- Gerador: projeto descartável com outro nome/pacote; teste principal renomeado, três AGENTS e guia presentes, `.env`/logs/caches excluídos.
- Revisão dos diffs: `git diff --check` nos três repositórios.

A suíte Mockito e o build Next.js precisaram executar fora do sandbox devido a limitações locais de inicialização do agente e acesso do compilador ao diretório. A imagem Docker não foi construída, não houve implantação nem execução de migrations em PostgreSQL real.
