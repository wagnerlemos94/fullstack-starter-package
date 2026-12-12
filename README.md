# Starter Pack

Starter com duas variantes.

| Variante | Diretórios no starter | Projeto gerado |
| --- | --- | --- |
| Full stack | `backend/` e `frontend/` | Spring Boot e Next.js em diretórios separados |
| Monólito | `monolito/` | Next.js com interface e API na raiz do projeto, usando PostgreSQL |

## Criar um projeto

No PowerShell, execute o gerador interativo:

```powershell
.\criar-projeto.ps1
```

Escolha **1** para Spring Boot + Next.js ou **2** para o monólito. Para gerar o monólito diretamente:

```powershell
.\criar-projeto.ps1 -Variante Monolito -Nome "Meu Projeto" -NaoInterativo
```

Consulte o [README do monólito](monolito/README.md) para preparar o banco e rodar a aplicação. O gerador aplica a identidade escolhida, incluindo o nome do pacote npm e o schema PostgreSQL, e copia as instruções do monólito para a raiz gerada.

Para gerar a variante full stack por linha de comando, use `-Variante FullStack` ou mantenha o padrão de `-NaoInterativo`:

```powershell
.\criar-projeto.ps1 `
  -Nome "Meu Projeto" `
  -Descricao "Descricao do meu projeto" `
  -PacoteJava "br.com.empresa.meuprojeto" `
  -GrupoMaven "br.com.empresa" `
  -Destino "C:\projetos\meu-projeto" `
  -NaoInterativo
```

Na variante full stack, o script cria uma nova pasta e atualiza:

- nomes dos pacotes npm e Maven;
- nome e descricao das aplicacoes;
- pacote Java, imports e arvore de diretorios;
- classe principal e classe de teste;
- nome padrao sugerido para o banco;
- schema próprio padrão da aplicação, usado por Hikari, Hibernate e Flyway;
- documentacao README e OpenAPI.

O destino precisa ser uma pasta nova, fora deste starter pack. Se `-Destino` for omitido, o projeto sera criado ao lado do starter usando o nome normalizado (por exemplo, `Meu Projeto` vira `meu-projeto`).

O gerador transporta os `AGENTS.md` da raiz, backend e frontend e o guia de padrões em `docs/`. Exclui `.env` locais, logs, caches e históricos Git; `.env.example` é preservado. O teste principal também recebe o nome da nova aplicação.

## Melhorias provenientes do Lemos Automóvel

Foram incorporados timeout/cancelamento e upload/download no cliente HTTP, preservação de permissões na edição de perfis, ações específicas nas tabelas, autorização dos endpoints próprios, erros HTTP padronizados e build Docker com segredos temporários e validação de cobertura.

O [guia de padrões reutilizáveis](docs/padroes-reutilizaveis.md) registra a análise, as instruções de desenvolvimento e os critérios para adotar auditoria, imagens, schemas, publicação externa e áreas públicas em novos projetos.

A [reanálise de novembro](docs/reanalise-lemos-2026-11.md) acrescenta proxy Next.js de mesma origem com URL privada em runtime, opções HTTP compatíveis, código de diagnóstico nos erros, separação das credenciais Flyway em produção e regras de imports verificadas pelo ESLint. Registra também os critérios para múltiplas lojas, resultados internos de consulta, storage externo, webhooks, notificações e testes E2E.
## Repositórios e documentação

- [Backend Spring Boot](https://github.com/wagnerlemos94/starter-package-api): configuração, autenticação e contrato REST no [README do backend](backend/README.md).
- [Frontend Next.js](https://github.com/wagnerlemos94/starter-package-app): execução, sessão NextAuth e integração no [README do frontend](frontend/README.md).

O projeto raiz registra as referências Git dos repositórios `backend` e `frontend`. Publique os commits desses repositórios antes de atualizar as referências no projeto raiz. Cada repositório mantém seu próprio histórico e remoto.

## Contrato de paginação

O backend usa `crud-core` 2.0.0 e recebe `page` (começando em zero) e `size` nas listagens. A resposta contém `content`, `page`, `size`, `totalElements` e `totalPages`.

O frontend mantém `ApiResult<PageResponse<T>>` nos métodos `list`, com parâmetros opcionais e padrão `{ page: 0, size: 10 }`. As tabelas de usuários e perfis usam paginação do servidor; os formulários carregam uma única página de 20 opções. Consultas completas sem paginação devem ser implementadas por caso específico.

## Marca do starter

A aplicação de referência utiliza **Lemos Integra — Soluções em Sistemas**. Paleta, tema Material UI, logos e favicon ficam no frontend. O gerador continua substituindo nome e descrição para cada projeto; os identificadores técnicos e pacotes Java existentes foram preservados.
