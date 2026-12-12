# Proposal

## Why

Quem abre a SPA de desenvolvimento em `http://localhost:4200` vê o formulário de login, mas as chamadas `/api` não são encaminhadas à API e o backend só admite a origem HTTPS do edge. Isso produz uma mensagem genérica de erro mesmo quando o usuário possui credenciais de teste; precisamos permitir o fluxo local de ponta a ponta sem enfraquecer o modo HTTPS existente.

## What Changes

- Disponibilizar um modo **explícito e somente de desenvolvimento local** para login, consulta de sessão e logout pela origem `http://localhost:4200`, preservando `/api` como caminho de mesma origem e o servidor de desenvolvimento Angular.
- Restringir o modo HTTP ao loopback e a contas sintéticas previamente provisionadas, mantendo verificação de origem, antiforgery, autenticação e autorização no servidor. Credenciais em `secrets.json` não criam contas automaticamente.
- Manter o edge HTTPS `https://localhost:8444`, os cookies `Secure` e as regras de transporte/origem atuais como padrão no Compose e no CI; recusar ativação da exceção fora de desenvolvimento local.
- Documentar execução, riscos do HTTP local e testes de regressão dos dois modos. **BREAKING** apenas se uma instância de desenvolvimento optar pelo modo HTTP: suas configurações de sessão deixam de satisfazer o contrato HTTPS estrito naquela instância; não alterar o contrato dos demais ambientes.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `identity/employee-session`: exceção delimitada para cookies de sessão sem `Secure` no modo HTTP local explícito, mantendo cookie HttpOnly, antiforgery e o requisito de provisionamento.
- `platform/edge-api-access`: acesso a `/api` pela origem do Angular em `http://localhost:4200` apenas no modo local explícito; HTTPS continua obrigatório no caminho padrão local/CI e fora desse modo.

## Impact

- Configuração do servidor de desenvolvimento Angular (`frontend/angular.json` e proxy local), API (`backend/src/Estacionamento.Api/Program.cs`) e, se necessário, configuração local de execução/Compose; nenhuma rota de negócio nova ou cadastro público.
- Testes de integração da API e Playwright para login real em HTTP loopback e regressão em HTTPS, documentação de desenvolvimento (`docs/runbooks/fase-1-local.md` ou instrução dedicada).
- Risco conhecido: HTTP pode expor credenciais e sessão na rede; por isso somente loopback, dados sintéticos e opt-in, nunca ambientes hospedados, CI padrão ou produção.
