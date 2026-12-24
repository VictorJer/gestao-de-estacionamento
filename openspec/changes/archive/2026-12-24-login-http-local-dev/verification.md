# Evidências de verificação

**Data:** 12/12/2026

**Escopo:** login HTTP opt-in somente para desenvolvimento local; esta evidência não aprova hospedagem, operação real ou produção.

## Modo HTTP local

- API/edge foram iniciados com `Security__EnableHttpLocalDev=true`; a conta usada foi sintética e provisionada no SQL local. As credenciais permanecem apenas em `local-secrets/test-credentials.json`, arquivo ignorado pelo Git; nenhum valor foi incluído nesta evidência.
- `http://localhost:4200/api/v1/session/antiforgery` respondeu `200 application/json`; corpo e token não foram registrados.
- Em `tests/e2e`, `ESTACIONAMENTO_HTTP_LOCAL_DEV=1 npm test -- specs/http-local-session.spec.ts`: **1 passou**. O cenário real verificou login, consulta de sessão, `403` para logout sem CSRF, logout válido seguido de `401`, nomes/atributos dos cookies locais (`HttpOnly`, `SameSite=Lax`, `Path=/api`, sem `Secure`) e chamadas do navegador somente à origem `http://localhost:4200`.

## Regressão HTTPS e modo padrão

- Após o E2E HTTP, o opt-in foi explicitamente desativado e API/edge recriados. A API em execução confirmou `Security__EnableHttpLocalDev=false`; `docker compose config --quiet` passou com o opt-in ausente. O container SQL manteve a mesma identidade e volume.
- `dotnet test Estacionamento.slnx -p:BaseOutputPath=bin/OpenCodeTests/`: **12 passaram** (1 unitário e 11 de integração).
- Em `tests/e2e`, com `ESTACIONAMENTO_EDGE_URL=https://localhost:8444` e `ESTACIONAMENTO_REAL_SESSION=1`, `npm test`: **4 passaram, 1 ignorado** (o E2E exclusivo de HTTP, protegido por opt-in separado). Foram exercitados bootstrap HTTPS, login/sessão reais, rejeição CSRF, logout e estado não autenticado; os testes verificaram cookies HTTPS `Secure`/HttpOnly.
- `frontend/`: `npm test -- --watch=false` passou (**3 testes em 2 arquivos**) e `npm run build` concluiu sem erro.
- Configuração/inspeção confirmam apenas o edge publicado em `127.0.0.1:8444`; API e SQL não têm bindings de porta no host. Nenhum arquivo de workflow CI ou `appsettings` hospedado/produção foi alterado.

## Verificação de segredos e riscos

- Inspeção final dos logs de API/edge não encontrou a senha sintética nem marcadores de cabeçalho CSRF, token antiforgery ou valor `Set-Cookie`. Os comandos de teste não imprimiram credenciais nem corpos com token.
- A conta sintética permanece no SQL local persistente para reprodução; suas credenciais ficam no arquivo ignorado pelo Git. Não houve alteração nem recriação do container/volume SQL.
- O modo HTTP transmite credenciais e cookies sem criptografia entre navegador e proxy local; restringir ao loopback, opt-in manual e dados sintéticos. Nunca usar em LAN, CI padrão, hospedagem ou produção.
- `secure: false` está limitado ao proxy do dev server para o certificado autoassinado local; o tráfego proxy→edge permanece TLS e a verificação edge→API não foi relaxada.
- O build anterior reportou advisories de dependências (moderado `GHSA-47j5-f64q-w7xc`, alto `GHSA-fq9x-gv3c-8fxr` e um moderado no edge npm). Permanecem risco conhecido para triagem separada; não foram corrigidos por esta mudança.
- PRD RNF-07, TDD DT-15 e SDD foram revisados/validados pelo solicitante para **esta implementação local**. Isso não elimina validações operacionais/de segurança nem gates de produção descritos nesses documentos.
- **Base do PR:** o PR #2 da fase 1 foi integrado em `main` (head remoto `57886dd`). A branch usada para este PR foi criada a partir de `origin/main`; os commits locais anteriores de sincronização/arquivo não serão reapresentados. A alteração pré-existente em `backend/src/Estacionamento.Api/Estacionamento.Api.csproj` foi preservada e fica fora dos commits desta feature.

Esta evidência registra validações locais; a integração da feature continua sujeita à revisão, aprovações e checks do PR.
