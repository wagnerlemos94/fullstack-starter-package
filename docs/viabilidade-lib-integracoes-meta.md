# Viabilidade de biblioteca para Instagram e WhatsApp

Análise de 15/11/2026 do código local do Lemos Automóvel, seus testes e documentação, comparada com a estrutura Maven/JAR da `crud-core`. A avaliação é estática: não executou os testes do Lemos, não chamou contas reais e não confirmou o estado do aplicativo na Meta.

## Conclusão

É viável extrair uma biblioteca Java reutilizável. A melhor fronteira inicial é o protocolo de integração: clientes HTTP, OAuth, assinatura e interpretação de webhooks, tipos próprios e erros seguros. Os services atuais não devem ser transportados inteiros, pois combinam essas tarefas com leads, ofertas, lojas, credenciais persistidas e regras de atendimento.

Recomenda-se um primeiro JAR Maven independente da `crud-core`, com Java 21 e Spring Web/RestClient, compatível com a stack atual. Comece com um artefato e pacotes separados por canal; não é necessário criar vários módulos, um broker, controllers genéricos ou um serviço remoto para validar a extração. Um starter Spring Boot e um pacote frontend podem surgir depois, quando houver consumidores que justifiquem isso.

## O que foi encontrado

| Área | Evidência no Lemos | Avaliação para extração |
|---|---|---|
| Instagram HTTP | `IInstagramClient` / `InstagramClient` | Operações de conta, mensagem, criação de container, status e publicação são reutilizáveis; remover `DealerContext` e exceções da aplicação |
| Instagram OAuth | `IInstagramOAuthClient` / `InstagramOAuthClient` | Troca/renovação de token, identificação da conta e inscrição no webhook são bons candidatos |
| Publicação | `InstagramService` / `InstagramPublicacao` | Controle de tentativa e resultado incerto é valioso; legenda de oferta, seleção de foto, validação comercial, JPA e executor pertencem ao produto |
| WhatsApp HTTP | `IWhatsappClient` / `WhatsappClient` | Validação do número e envio textual são reutilizáveis; substituir `WhatsappConexao` por credenciais e tipos da biblioteca |
| Templates WhatsApp | `WhatsappModeloClient` / `WhatsappModeloParser` | Listagem, interpretação e envio são candidatos; o parser atual aceita um subconjunto textual, não todos os templates possíveis |
| Cadastro WhatsApp | `WhatsappCadastroClient` / `WhatsappCadastroService` | Cliente de autorização, validação dos ativos e inscrição pode ser extraído; sessão, loja, estado persistido e tela continuam na aplicação |
| Webhooks | `InstagramWebhookService` / `WhatsappWebhookService` | HMAC, challenge e parsing podem ser isolados; registro de lead, resolução da loja e saudação devem permanecer fora |
| Frontend | Configuração, retorno OAuth, chat, `metaSdk.ts` e publicação de ofertas | Fluxos visuais estão acoplados ao CMS/plataforma; não pertencem ao JAR Java |

Há testes de clientes, OAuth, assinatura, parser de templates, conexões, publicação, persistência e atendimento. São uma boa base de regressão, mas precisam separar testes de protocolo dos testes do negócio antes de migrarem para a biblioteca. Sua existência não comprova aprovação ou funcionamento em produção.

## Pontos fortes a preservar

- Interfaces de clientes e construtores para testes HTTP já permitem substituir o transporte.
- Timeouts explícitos de conexão/leitura e versão da API configurável.
- HMAC sobre os bytes originais, comparação segura e limite do corpo antes do parsing.
- Tokens protegidos no `toString` de alguns tipos e cuidado para não registrar respostas/URLs sensíveis.
- Reservas persistidas antes de envios, distinção de rejeição e ausência de confirmação e consultas de reconciliação na publicação Instagram.
- Transações separadas das chamadas HTTP em fluxos de atendimento.

## Ajustes necessários antes de publicar

1. **Credenciais explícitas e isolamento.** `InstagramClient` lê o token de `DealerContext`; `WhatsappClient` recebe um tipo que inclui loja e saudação. Clientes reutilizáveis devem receber conta/token explicitamente, sem ThreadLocal, repositório ou cache global de credenciais. Testar dois clientes/contas em paralelo para detectar vazamento entre organizações.
2. **Erros próprios.** Hoje vários clientes lançam `BusinessException` e mensagens do Lemos. A biblioteca precisa representar erro HTTP, código/subcódigo do provedor, falha de transporte e resultado incerto sem expor token, destinatário, corpo completo ou URLs sensíveis. A aplicação traduz isso para português e `ErrorResponse`.
3. **Resultado de envio bem definido.** Um ID devolvido pelo envio indica aceitação da chamada; não comprova entrega ou leitura. O webhook WhatsApp atual percorre mensagens recebidas e não processa a coleção de status de saída. A v1 precisa explicitar essa limitação ou incluir eventos de status separados, sem declarar uma API completa.
4. **Retentativas por operação.** Não repetir publicação/envio indiscriminadamente após timeout: a operação pode ter sido executada. A biblioteca deve preservar o resultado incerto. Persistência de tentativas, deduplicação, reconciliação e recuperação após reinício continuam sendo responsabilidades explícitas da aplicação na primeira versão.
5. **Webhooks sem efeitos de negócio.** Atualmente, o recebimento registra leads e pode consultar perfil/enviar saudação antes de retornar. Separar verificação e parsing da execução. Quando necessário, a aplicação persiste uma inbox e responde ao provedor antes de processar; isso exige deduplicação e recuperação duráveis, não somente eventos em memória.
6. **Não congelar políticas locais como protocolo universal.** Corte de texto em 2000 caracteres, margem de 23 horas, saudação, placeholder para anexos e subconjunto de templates são decisões/limitações locais. Declare as capacidades suportadas e preserve identificadores e campos necessários sem impor regras do CRM ao parser genérico.
7. **Versões independentes.** No código analisado, atendimento utiliza padrão `v25.0` e cadastro WhatsApp `v27.0`; a documentação diferencia versão Graph da versão do fluxo incorporado. Não substituir tudo por uma única versão global sem testes de compatibilidade.
8. **Onboarding ainda não inteiramente validado.** O guia de cadastro incorporado registra implementação local desativada por padrão e validação real/deploy pendentes. Esse fluxo deve permanecer experimental na biblioteca até sua validação, sem ser anunciado como integração homologada.

### Atualização de identificadores WhatsApp

A documentação oficial consultada informa que webhooks podem fornecer identificadores BSUID e omitir `from`/`wa_id` quando o usuário adota username. O normalizador atual exige `event.from` numérico; portanto, descartaria eventos desse formato. Isso não comprova falha nas contas atuais do Lemos: é um risco de compatibilidade a verificar com as versões/capacidades usadas antes de definir um contrato genérico. Acrescente fixtures para identidades por telefone e por identificador de negócio, sem tratar todo contato como telefone.

Fonte: [Meta — WhatsApp webhooks](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview).

## Desenho inicial recomendado

Nome proposto, ainda não criado/publicado: `br.com.digidata:meta-integration-core`.

```text
meta-integration-core
  common/      configuração HTTP, assinatura e erros técnicos seguros
  instagram/   cliente de mensagens/publicação, OAuth e eventos Instagram
  whatsapp/    cliente de mensagens/templates, onboarding e eventos WhatsApp
```

Os nomes são uma proposta de responsabilidade, não exigem três subprojetos. Manter Instagram Login separado do onboarding WhatsApp/Facebook Login for Business. Compartilhar apenas o que for comprovadamente comum, como HMAC e tipos de falha; não forçar as autenticações e endpoints de canais diferentes em um cliente universal.

Na primeira versão:

- Reutilizar `RestClient` e os testes de contrato existentes; permitir injeção de transporte para testes e configuração de timeout/versão. Documentar a compatibilidade com Spring, sem impor atualizações incompatíveis aos consumidores.
- Usar tipos imutáveis próprios para credenciais, IDs, tokens, respostas e eventos, com proteção contra exposição acidental de segredos.
- Retornar eventos decodificados ao consumidor, sem chamar `LeadService`, resolver schema ou gravar entidades.
- Deixar controllers, permissões, secrets manager/criptografia, armazenamento e renovação agendada no aplicativo. A biblioteca pode oferecer a operação de renovação, sem decidir onde guardar tokens ou quando iniciar o job.
- Não depender de `crud-core`, Spring Data JPA, Flyway, Material UI ou código dos módulos Lemos.

O JAR poderá ser publicado e versionado em GitHub Packages como a `crud-core`, com testes, changelog e releases próprias. Isso compartilha implementação entre aplicações; não centraliza automaticamente a operação de webhooks e contas. Se essa centralização virar requisito, deverá ser avaliado um serviço de integrações separado.

## Migração incremental

1. Criar o JAR mínimo com tipos/erros, assinatura, `WhatsappClient`, `InstagramClient` e clientes OAuth, preservando a cobertura de contrato. Não incluir componentes experimentais como promessa estável.
2. Adaptar as interfaces existentes do Lemos para delegarem à biblioteca, mantendo URLs, respostas, permissões, banco e comportamento de tentativas. Dessa forma, a migração não exige reescrever o CRM.
3. Extrair parsers de webhook e templates com capacidades documentadas, testes de payloads reais anonimizados e eventos desconhecidos. Manter limites de entrada e nenhum segredo em logs.
4. Consumir o mesmo artefato em uma aplicação mínima sem lojas/leads/JPA. Essa prova verifica o desacoplamento antes de tornar a dependência parte opcional do starter.
5. Validar os fluxos completos em contas de teste. Só depois estabilizar a v1 e avaliar auto-configuração Spring ou um pacote TypeScript para onboarding em vários frontends.

Critério de aceite: a biblioteca compila e funciona em um consumidor sem imports `lemosautomovel`, `DealerContext`, `Lead`, `Oferta`, tabelas ou DTOs HTTP da aplicação; tokens não aparecem em logs; falhas incertas não provocam duplicações automáticas; a migração preserva os contratos existentes.

## Limites externos

Uma biblioteca não concede permissões na Meta, não aprova aplicativos nem elimina a configuração de callback, domínio, contas, tokens e acesso de clientes. O WhatsApp distingue Cloud API e Embedded Signup; permissões e requisitos de App Review para provedores continuam necessários. Consulte a [coleção oficial Meta](https://www.postman.com/meta/whatsapp-business-platform/overview) e a [documentação de webhooks](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview).

Decisão recomendada: **seguir com a extração técnica em etapas, usando o Lemos como primeiro consumidor, sem copiar sua camada de negócio nem transformar o starter em uma plataforma Meta obrigatória.** Este documento não cria biblioteca, altera integrações ou publica artefatos.
