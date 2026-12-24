# Design

## Context

Ver `proposal.md` para a motivação e os deltas em `specs/identity/employee-session/spec.md` e `specs/platform/edge-api-access/spec.md` para o contrato. Hoje `frontend/angular.json` inicia o dev server sem proxy; `frontend/src/app/session/session.service.ts` usa URLs relativas `/api`. O Compose publica só o edge TLS em `127.0.0.1:8444`, com API e SQL internos. `backend/src/Estacionamento.Api/Program.cs` exige `Security:AllowedOrigin=https://localhost:8444`, `Request.IsHttps`, cookies Secure/HttpOnly e antiforgery em mutações. O provisionador de usuários é separado e não lê automaticamente o `secrets.json` do host. O TDD e o SDD da fase 1 descrevem HTTPS/cookies Secure para o caminho padrão; a exceção aqui exige revisão desses documentos antes de ser considerada aprovada.

## Goals / Non-Goals

**Goals:**
- Manter a experiência de desenvolvimento Angular em `http://localhost:4200` com hot reload, login/logout reais e `/api` de mesma origem.
- Fazer o modo HTTP depender de opt-in local explícito, verificável no startup, sem mudar o comportamento seguro por padrão da instância HTTPS/CI.
- Preservar transporte TLS entre proxy local e edge, entre edge e API e todas as verificações de sessão, origem e CSRF.

**Non-Goals:**
- Expor a API/SQL diretamente na rede do host, criar usuários automaticamente a partir de segredos, dar suporte a HTTP em LAN/produção ou mudar arquitetura de hospedagem Azure.
- Usar o HTTP local como evidência de homologação de segurança ou substituir o teste E2E HTTPS existente.

## Decisions

### 1. Proxy de desenvolvimento para o edge HTTPS existente

Configurar um proxy exclusivo do `ng serve` para `/api` -> `https://localhost:8444/api`, preservando path, cookies, corpo e cabeçalho `Origin` original (`http://localhost:4200`). Definir `Host` de upstream esperado pelo edge sem fabricar uma `Origin` HTTPS; manter frontend vinculado a `127.0.0.1` e URL do navegador em `localhost`. O navegador acessa somente `http://localhost:4200/api`; edge continua encaminhando por TLS à API interna. O certificado autoassinado do edge requer confiança explícita no dev server ou exceção de verificação **somente no proxy local**, nunca na API nem no edge->API. Alternativas rejeitadas: expor diretamente a API e habilitar CORS/cookies cross-site; substituir o edge HTTPS por HTTP no Compose (regressão do CI); servir apenas build estático em 4200 (perde hot reload).

### 2. Exceção de origem por opt-in fechado

Introduzir uma configuração específica, por exemplo `Security:EnableHttpLocalDev`, desativada por padrão; aceitar somente a origem exata `http://localhost:4200` além da origem HTTPS já configurada **quando** `ASPNETCORE_ENVIRONMENT=Development` e a flag estiver ativa. Falhar na inicialização se a flag for usada fora de Development, se a origem HTTPS existente for substituída por HTTP ou se a configuração local tentar outro host/porta. Manter `Request.IsHttps` no recebimento da API: o proxy de desenvolvimento usa TLS até o edge, e o edge confia apenas em proxy conhecido. Não reescrever `Origin` no proxy para passar pela validação; antiforgery permanece obrigatório no login/logout. Rejeitar origem `127.0.0.1`, outra porta, host externo e HTTP sem opt-in. Alternativa rejeitada: desabilitar checagem de origem/CSRF em Development.

### 3. Cookies isolados no modo local

Na instância com flag HTTP ativa, configurar os cookies de sessão e antiforgery como HttpOnly, host-only, `SameSite=Lax`, `Path=/api` e sem `Secure`, permitindo round-trip no HTTP da porta 4200; usar nomes distintos dos cookies do modo padrão. Na instância padrão manter os nomes e `SecurePolicy.Always` atuais. A porta não isola cookies para o mesmo host; nomes distintos evitam colisão entre modos. Instâncias no mesmo host não devem compartilhar a chave/configuração de sessão do modo HTTP como se fossem uma validação HTTPS; os testes de HTTPS devem rodar com a flag desligada. Alternativa rejeitada: confiar na possível exceção dos navegadores para cookies Secure em `localhost` sobre HTTP, que não é um contrato portátil.

### 4. Execução e evidência

Documentar ativação explícita da flag na API do Compose só para execução local, sem alterar o default/CI, e os comandos do Angular com proxy e bind loopback. Continuar usando `provision` com variáveis de ambiente e SQL do Compose para criar contas sintéticas (segredos fora do Git); `secrets.json` do .NET no host não cria usuários no contêiner. Exercitar login real, CSRF inválido, GET de sessão, logout, 401/403, nomes/atributos de cookies, nenhuma chamada direta do navegador a `8444`, rejeição de origens alternativas e startup fora de Development. Rodar a suíte HTTPS existente com flag desligada e conferir `Secure`/TLS/proxy sem regressão.

## Risks / Trade-offs

- [HTTP expõe credenciais/cookies no host] -> Limitar estritamente a loopback, credenciais/dados descartáveis e opt-in local; não habilitar em CI padrão, rede compartilhada ou ambiente hospedado.
- [Certificado local autoassinado não confiável no dev server] -> Preferir configurar confiança local; se inviável, limitar a exceção TLS ao proxy de desenvolvimento e documentar que esse modo não atesta a segurança do upstream. Edge->API continua verificando certificado.
- [Cookies de localhost são compartilhados entre portas] -> Separar nomes por modo; não usar perfis de navegador/credenciais reais no modo HTTP.
- [Host ou Origin manipulados e fallback silencioso] -> Validação exata de configuração, origem e ambiente; testes negativos e falha no startup; não relaxar middleware de CSRF/HTTPS interno.
- [Dependência de mudança anterior ainda não integrada] -> Esta branch parte do commit que sincronizou/arquivou as specs da fase 1; antes do PR, garantir integração da branch de arquivo na `main` ou rebase revisado sem descartar trabalho alheio.

## Migration Plan

1. Antes de implementar, revisar PRD aplicável, atualizar TDD e SDD para registrar a exceção de desenvolvimento e solicitar validação; OpenSpec não substitui essas aprovações.
2. Implementar proxy/flag isolados; manter a configuração antiga como default. Provisionar somente usuário descartável no banco local se necessário.
3. Validar testes HTTP local e regressões HTTPS/CI; retirar a flag para rollback, preservando volumes e contas sem migração de dados.
4. Abrir PR com rastreabilidade PRD -> TDD -> SDD -> deltas, resultados e risco do HTTP; só integrar após revisões e verificações, sem afetar gates de produção.
