# Tasks

## 1. Requisitos e decisões antes do código

- [x] 1.1 Revisar `docs/prd/PRD.md` para delimitar o login HTTP ao desenvolvimento local com dados sintéticos e registrar critério de aceite e validação do responsável; verificar que o PRD não autoriza HTTP em CI padrão/hospedagem/produção.
- [x] 1.2 Atualizar `docs/tdd/tdd.md` a partir do PRD revisado: registrar proxy do dev server, opt-in e isolamento dos cookies, riscos/alternativas; solicitar revisão da decisão técnica e verificar rastreabilidade com `identity/employee-session` e `platform/edge-api-access`.
- [x] 1.3 Atualizar ou criar seção complementar em `docs/sdd/` a partir do PRD/TDD revisados com configuração exata, limites de rede e matriz de testes; solicitar revisão sem presumir aprovação e verificar vínculo PRD -> TDD -> SDD -> deltas antes do código.

## 2. Isolamento da sessão e da segurança da API

- [x] 2.1 Adicionar flag desativada por padrão e validação de startup em `backend/src/Estacionamento.Api/Program.cs`; verificar com teste que fora de Development ou com origem diferente de `http://localhost:4200` a exceção falha e que a origem HTTPS normal continua exigida.
- [x] 2.2 Permitir a origem HTTP exata somente com opt-in, sem desligar `Request.IsHttps`, antiforgery, fallback de autorização ou verificação de credenciais; verificar em testes HTTP da API 403 para Origin inválida, token ausente e modo desligado, e 401 para senha inválida com token/origem válidos.
- [x] 2.3 Configurar cookies de sessão e antiforgery host-only/HttpOnly isolados por nome e sem Secure somente na instância local ativada; verificar em testes HTTP login, consulta de sessão, logout/expiração e atributos dos cookies, preservando `Secure` e nomes originais no modo padrão.

## 3. SPA local e instruções de execução

- [x] 3.1 Configurar proxy `/api` apenas no dev server Angular (`frontend/angular.json` e arquivo de proxy) apontando ao edge TLS, sem reescrever `Origin`, preservando path/cookies e bind loopback; verificar por requisição que `http://localhost:4200/api/v1/session/antiforgery` alcança a API com 200 sem expor diretamente API/SQL.
- [x] 3.2 Documentar em `docs/runbooks/fase-1-local.md` (ou guia dedicado) como ativar/desativar o modo, confiar no certificado local ou limitar eventual exceção TLS ao proxy de desenvolvimento, provisionar conta descartável com `provision` e diferenciar `secrets.json` de conta criada no SQL; verificar os comandos e URLs no ambiente local sem imprimir segredos.
- [x] 3.3 Ajustar testes do frontend/interceptor somente se necessário para a origem HTTP e garantir que `/api` permaneça relativo; verificar com `npm test -- --watch=false` e `npm run build` em `frontend/`.

## 4. Integração e regressão dos dois modos

- [x] 4.1 Adicionar E2E Playwright real com SQL provisionado para `http://localhost:4200`: login de usuário sintético, GET sessão, logout, 401 posterior, 403 para CSRF ausente e nenhuma chamada direta do navegador à porta 8444; verificar execução e atributos do cookie HTTP sem usar credenciais reais.
- [x] 4.2 Rodar integração .NET e E2E HTTPS existentes com opt-in desligado, incluindo `Secure`/HttpOnly, CSRF, origem e proxy; verificar que a suíte padrão e o Compose continuam HTTPS e que HTTP sem opt-in não autentica.
- [x] 4.3 Registrar evidências sanitizadas dos dois modos e riscos remanescentes para revisão do PR; verificar que não há senha/token nos logs nem alteração de configurações de produção/CI e que todos os bloqueios documentais de PRD/TDD/SDD estão resolvidos antes de solicitar integração.

## Workflow follow-up

- Confirmar que os commits de arquivo/sincronização da fase 1, atualmente ausentes da `main`, foram integrados antes de basear o PR desta feature; preservar a modificação pré-existente no `.csproj` sem incorporá-la por acidente.
- Abrir PR da feature branch em commits pequenos e coesos, vincular PRD, TDD, SDD e deltas, apresentar testes/riscos e pedir revisão; integrar na `main` somente após aprovações e checks. Arquivar/sincronizar a mudança OpenSpec conforme o fluxo do repositório depois da implementação e das revisões.
