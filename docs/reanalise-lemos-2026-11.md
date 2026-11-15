# Reanálise do Lemos Automóvel — 15/11/2026

Revisão do backend e frontend locais, comparada com o starter após a primeira incorporação. Foram consultados código, testes, AGENTS, documentação de arquitetura, migrations, configuração Docker e guias operacionais. A revisão não executou o Lemos, seus testes completos, seus provedores externos ou seu banco. Os históricos Git do Lemos não estavam acessíveis neste ambiente; a análise usa o estado dos arquivos, sem atribuir alterações a commits.

## Resultado incorporado

| Evolução encontrada no Lemos | Adaptação no starter | Validação pertinente |
|---|---|---|
| Chamadas do navegador passam por Next.js | `/api/backend/[...path]` com destino fixo em `INTERNAL_API_URL`; sem contexto de loja | HTTP local com multipart, bytes binários, query, Bearer, erros e respostas sem corpo |
| URL privada em runtime | `server/backend.ts`, NextAuth, Compose e Dockerfile | Login/atualização da sessão preservados; URL configurável sem argumento de build |
| Opções adicionais do cliente HTTP | `baseUrl`, `headers` e autenticação opcional em PUT/DELETE/upload/download, mantendo assinaturas | Testes de chamadas públicas, URL de servidor e headers |
| Código de erro visível para suporte | Mensagem de falhas 5xx inclui `errorId`, preservando `body` | Teste do contrato de erro e da mensagem |
| Usuário de migrations separado do runtime | `application-prod.yml` exige `FLYWAY_USER`/`FLYWAY_PASSWORD` quando Flyway é executado | Suíte backend; grants reais dependem do provisionamento PostgreSQL |
| Upload excedente tratado como erro de entrada | Handler `413` com mensagem genérica, sem limite fixo no texto | Teste de status, `errorId`, caminho e ausência de detalhes internos |
| Fronteiras de frontend verificadas por ESLint | Regra `architecture/boundaries`, adaptada ao padrão atual `pages`/`features` | Imports por alias/relativos, reexports e import dinâmico literal |
| Artefatos de testes separados do produto | Gerador exclui cobertura, relatórios Playwright, caches e `artifacts` | Projeto descartável gerado com outro nome e pacote |

Nenhuma URL de implantação, credencial, domínio de loja, conta Meta, dado comercial ou seed do Lemos foi copiado.

## Comunicação frontend/backend

A referência no Lemos é `frontend/src/pages/api/backend/[...path].ts`. O starter aproveita o transporte, mas não o segredo de proxy, a seleção de concessionária, a instrumentação específica de estoque ou os redirects de fotos do produto.

O backend continua validando o JWT e as permissões. O proxy do starter não autentica por cookies NextAuth nem transforma uma sessão em autorização automática: ele encaminha o Bearer já utilizado pelo cliente. O contrato de sessão atual permanece; esta alteração não move o JWT da API para armazenamento exclusivamente no servidor.

O upstream só vem da configuração do servidor. Não encaminhar `Host`, cookies ou headers de infraestrutura fornecidos pelo navegador; não seguir redirects arbitrários. Query strings e corpos devem preservar o conteúdo original, incluindo multipart. Novas rotas públicas, webhooks assinados ou redirects de storage exigem política e testes próprios: não liberar headers ou destinos globalmente por conveniência.

O proxy atual recebe o corpo de upload como stream e lê a resposta em memória. Produtos com downloads grandes precisam de streaming/limites próprios. Falha de rede retorna `502` e timeout `504`; erros da API mantêm o corpo e status originais. `NEXT_PUBLIC_BASE_URL` permanece apenas como fallback legado do servidor; a configuração recomendada é `INTERNAL_API_URL`.

## Arquitetura e transações

O Lemos passou a separar CMS, plataforma, site e institucional em `modules`, com código realmente comum em `shared`. A regra `frontend/scripts/eslint-architecture.mjs` impede dependências entre áreas. Essa organização atende ao tamanho atual daquele produto, mas conflita com a decisão explícita do starter de manter telas em `pages`, hooks em `features` e contratos em `hooks/api`. Portanto, foram aproveitados o princípio e a verificação de fronteiras, sem mover os diretórios do starter.

No backend, `AGENTS.md`, `service/resultado/OfertaPublica.java` e o mapper `OfertaSiteResponse` mostram um critério útil: consultas compostas retornam valores materializados e podem encerrar a transação antes da apresentação ou do acesso ao storage. CRUD simples preserva o mapeamento existente; não se justifica duplicar todos os DTOs apenas para separá-los por pasta.

Resultados internos não guardam entidades/proxies JPA nem dependem da representação HTTP. Carregue os relacionamentos necessários dentro da transação e preserve OSIV desativado. Relatórios devem manter projeções e agregações eficientes. Aplique essa separação por caso de uso, com testes, sem refatorar toda a base simultaneamente.

## Padrões extraídos para uso conforme a necessidade

### Múltiplas organizações e plataforma

O Lemos agora possui cadastro central, resolução de loja, schema por organização e JWT vinculado à loja. `tenant/SchemaConnectionProvider` restaura o schema ao devolver a conexão ao pool; falhas de restauração abortam a conexão. O contexto deve ser limpo ao final da requisição e capturado explicitamente em tarefas assíncronas, sem depender de uma thread de requisição que já terminou.

Quando um novo produto precisar dessa arquitetura, resolva a organização no servidor a partir de um cadastro autorizado, vincule sessão/token à organização e teste acessos cruzados usando duas organizações que funcionam independentemente. O header do navegador não pode escolher livremente o schema. O starter continua com um schema próprio configurado por `DB_SCHEMA`; não recebeu catálogo central, cobrança, planos, cotas ou tenants dinâmicos.

### Storage externo e banco

`SpacesImagemArquivoService` remove o objeto externo após o commit da exclusão no banco e tenta compensar um upload quando a transação reverte. O guia `backend/docs/exclusao-imagens-spaces.md` explicita a limitação: banco e storage não são uma transação distribuída, e interrupções podem deixar objetos órfãos.

Capture e valide a chave do objeto antes de sair da transação/contexto. Use URLs temporárias e DTOs públicos sem campos internos. Quando uma falha após o commit exigir recuperação garantida, use fila/outbox persistente e reconciliação; um callback em memória não oferece essa garantia. O starter não recebeu dependências AWS, buckets ou credenciais de storage.

### Webhooks, tarefas e concorrência

`WhatsappWebhookService` e `InstagramWebhookService` validam HMAC sobre os bytes originais e usam comparação segura da assinatura. Repositórios de mensagens usam restrições e operações idempotentes no banco para absorver reentregas. Uma integração reutilizável deve separar validação do webhook, deduplicação e processamento, sem registrar corpo completo, tokens ou dados pessoais desnecessários.

Operações comerciais do Lemos também usam bloqueios e restrições no banco. Use o mecanismo mais simples que proteja o invariante: unicidade, atualização condicional, versionamento ou bloqueio transacional. Desabilitar um botão não impede concorrência entre requisições. Não copie bloqueios ou estados de venda para domínios que não tenham essa necessidade.

### Notificações e e-mail

`EmailNotificacaoService` reserva itens de uma fila, encerra a transação antes do SMTP e registra conclusão ou falha depois. O serviço evita registrar exceções SMTP completas, que podem conter informações sensíveis. Para adotar o padrão, defina deduplicação, retentativas, limites e recuperação de itens reservados; uma fila persistente não elimina sozinha o risco de entrega duplicada após uma confirmação perdida.

Notificações internas também precisam separar o evento da leitura por usuário e filtrar o conteúdo pelas permissões. A central de suporte e as regras de cotas do Lemos são específicas do produto e não foram adicionadas ao template.

### Diagnóstico e testes de ponta a ponta

O Lemos tem instrumentação de desempenho opt-in com identificadores de correlação, tempos por etapa e amostras do pool. Os números distinguem tempo de service, espera de upstream e leitura do corpo; não equivalem automaticamente a tempo de SQL. Adote instrumentação com objetivo definido, sem capturar segredos, sem SQL com parâmetros e sem deixar diagnóstico temporário habilitado indefinidamente.

A suíte E2E do Lemos cobre fluxos comerciais, permissões e isolamento entre lojas com dados controlados. Reutilize a estratégia de ambiente descartável, identificação dos registros criados, limpeza e evidências de erro. Não transporte CPFs, senhas, IDs, banco ou destinos do Lemos. Só acrescente Playwright ao novo produto quando houver fluxos e ambiente preparados para validar comportamento real; os testes de HTTP local do proxy já são executados pelo Vitest existente.

## Aplicação nos próximos projetos

Os AGENTS do backend e frontend registram as decisões estáveis. Os READMEs descrevem variáveis, execução e limitações. O gerador transporta estes documentos e a implementação genérica, renomeando pacote, aplicação e schema. Novas consultas completas de opções continuam sendo específicas do caso; as listagens preservam paginação e `ApiResult<PageResponse<T>>`.

Esta incorporação não altera o Lemos, seus deploys, seu banco ou seus provedores externos. Também não executa publicação do starter ou migrations em PostgreSQL real.

## Validação desta incorporação

- Backend: Java 21, Maven `clean verify` offline — 99 testes passaram e limites JaCoCo atendidos.
- Frontend: 56 testes passaram, incluindo transporte HTTP local e fronteiras de arquitetura; `typecheck`, ESLint e build de produção aprovados.
- Gerador: nome, pacote e schema distintos, proxy, configuração de produção, regras e documentação presentes; segredos locais, dependências, build e relatórios excluídos.
- Docker Compose: `docker compose config --quiet` aprovado. Imagens não foram construídas nem publicadas.
- `git diff --check` nos três repositórios sem erros. Arquivos preexistentes da raiz foram preservados; não houve commit nem push.

Testes com HTTP local e o compilador Next.js precisaram executar fora do sandbox devido às restrições de conexão e acesso a diretórios desse ambiente. A configuração de roles/grants deve ser validada no PostgreSQL do projeto antes de produção.
