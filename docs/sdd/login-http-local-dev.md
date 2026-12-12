# SDD — Login HTTP no dev local

**Estado:** SDD revisado e aprovado pelo solicitante em 12/12/2026 para implementação desta mudança. A aprovação não autoriza HTTP em CI, hospedagem, operação real ou produção.

## Objetivo e rastreabilidade

Permitir que a SPA em `http://localhost:4200` execute login, consulta de sessão e logout durante desenvolvimento local, sem tornar a API acessível diretamente ao navegador nem relaxar a segurança do caminho HTTPS padrão.

| PRD | TDD | SDD | Deltas OpenSpec | Verificação |
| --- | --- | --- | --- | --- |
| RNF-07: HTTP opt-in, loopback, usuário sintético, sem CI/hospedagem/produção | DT-15: proxy `/api` ao edge TLS, origem exata, cookies distintos, proteções mantidas | Esta solução, limites e matriz abaixo | `identity/employee-session`: sessão/CSRF; `platform/edge-api-access`: proxy/transporte | Integração HTTP da API, Playwright pelo dev server e regressão HTTPS sem opt-in |

O PRD e o TDD foram atualizados e a decisão técnica foi validada pelo solicitante. O SDD foi revisado e aprovado pelo solicitante em 12/12/2026. O contrato das duas specs OpenSpec é a referência de implementação e deve permanecer coerente com este documento.

## Configuração exata

| Configuração | Valor/regra | Comportamento |
| --- | --- | --- |
| `ASPNETCORE_ENVIRONMENT` | `Development` | Obrigatório para ativar a exceção. Se a flag estiver ativa em outro ambiente, falhar no startup. |
| `Security:EnableHttpLocalDev` | `false` por padrão; `true` somente em execução local opt-in | Expor no Compose como `Security__EnableHttpLocalDev: ${ESTACIONAMENTO_ENABLE_HTTP_LOCAL_DEV:-false}`. Ausente/vazio mantém `false`; não definir no workflow de CI nem em configuração hospedada/produção. |
| `Security:AllowedOrigin` | HTTPS existente; no Compose, `https://localhost:8444` | Continua obrigatório e não pode ser substituído por HTTP. A origem HTTPS normal continua permitida nos dois modos. |
| Origem HTTP local | Literal fixa `http://localhost:4200` | Não é uma origem configurável. Com flag ativa, aceitar somente esse valor exato; não aceitar `127.0.0.1`, outra porta, host, esquema ou origem nula para mutações. |
| Bind do Angular | `127.0.0.1:4200` | Iniciar com `ng serve --host 127.0.0.1 --port 4200`; não escutar em interfaces LAN. Abrir no navegador exatamente `http://localhost:4200`. |
| Proxy Angular `/api` | target `https://localhost:8444`; `changeOrigin: true`; `secure: false`; path preservado | Somente no dev server. `changeOrigin` ajusta o `Host` ao edge, sem reescrever `Origin: http://localhost:4200`; preservar cookies e caminho, não expor API/SQL nem adicionar CORS. `secure: false` é limitado a este proxy por o certificado do Compose ser autoassinado; a conexão continua TLS. Não relaxar a verificação TLS edge→API. Se futuramente houver certificado confiável no host, preferir removê-lo. |
| Cookie de sessão no modo HTTP | `Estacionamento.Session.LocalHttp` | Host-only (sem `Domain`), `Path=/api`, HttpOnly, SameSite=Lax, sem `Secure`. |
| Cookie antiforgery no modo HTTP | `Estacionamento.Antiforgery.LocalHttp` | Host-only, `Path=/api`, HttpOnly, SameSite=Lax, sem `Secure`; token de requisição continua no cabeçalho `X-CSRF-TOKEN`. |
| Cookies padrão | `Estacionamento.Session` e `Estacionamento.Antiforgery` | Preservar nomes, `SecurePolicy.Always`, HttpOnly, SameSite=Lax e `Path=/api`. |

O `ng serve` encaminha `/api` ao edge com TLS. O edge existente continua escutando apenas em `127.0.0.1:8444`, usando certificado local, encaminhando `/api` à API por TLS com validação do certificado e reconhecendo apenas o proxy configurado. A API continua HTTPS (`ASPNETCORE_URLS=https://+:8443` no Compose); `Request.IsHttps`, forwarded headers confiáveis, fallback de autorização, autenticação, validação de credenciais, antiforgery e validação exata de origem permanecem obrigatórios. O modo HTTP muda apenas a origem permitida de navegador e os nomes/atributos dos cookies na instância opt-in.

## Fluxo e fronteiras de rede

```text
Navegador
  ├─ padrão: https://localhost:8444 ──────────────┐
  └─ opt-in: http://localhost:4200 (loopback)     │
       └─ dev server Angular: /api por TLS ───────┤
                                                  v
                                      edge 127.0.0.1:8444
                                                  │ TLS; certificado validado
                                                  v
                                      API :8443 (rede Docker privada)
                                                  │
                                                  v
                                      SQL (rede Docker privada)
```

Somente o edge publica porta no host. No modo HTTP, o navegador não chama a porta `8444` diretamente para `/api`; o proxy do dev server é o único componente que encaminha a chamada. API e SQL continuam sem portas publicadas. `Origin` do navegador não é reescrita para HTTPS; o edge encaminha os cabeçalhos recebidos, e a API valida a origem HTTP local apenas quando a flag estiver ativa. O proxy local não se torna uma fronteira de autenticação e não pode encaminhar para destinos arbitrários.

O nome `localhost` é requisito contratual: cookies são compartilhados entre portas no mesmo host, portanto nomes diferentes impedem colisão com a instância HTTPS. Não usar credenciais reais, perfil de navegador de produção ou dados de cliente. `secrets.json` do .NET no host configura segredos da aplicação, mas não cria usuário no banco SQL do Compose; conta descartável deve ser provisionada pelo serviço `provision` com variáveis de ambiente.

## Matriz de testes e aceite

| Camada/caso | Configuração/ação | Resultado exigido |
| --- | --- | --- |
| Startup: default | Flag ausente/falsa; origem HTTPS usual | Aplicação inicia no modo padrão; configuração HTTPS é mantida. |
| Startup: fora de Development | Flag verdadeira em `Production`/outro ambiente | Falha de startup; nenhum modo HTTP é iniciado. |
| Startup: origem HTTPS inválida | `Security:AllowedOrigin` ausente, HTTP ou com caminho | Falha de startup; a exceção local não substitui a origem HTTPS configurada. |
| API: origem HTTP local sem opt-in | Requisição mutável com `Origin: http://localhost:4200`, sem flag | `403`, mesmo com credenciais corretas. |
| API: origem não exata | Flag ativa, origem `http://127.0.0.1:4200`, porta/host/esquema diferente ou ausência de Origin | `403`. |
| API: CSRF ausente/inválido | Flag e origem corretas, sem token ou token inválido | `403`; login/logout não alteram sessão. |
| API: credencial inválida | Flag, origem e antiforgery válidos; senha inválida | `401`, demonstrando que autenticação não foi dispensada. |
| API: ciclo HTTP local | Usuário sintético provisionado; obter antiforgery, login, GET sessão, logout, GET sessão | `200`, `200`, `204`, `401`; cookie da sessão e antiforgery host-only, HttpOnly, Path `/api`, SameSite=Lax, sem Secure e com nomes locais. Expiração também revoga sessão. |
| API: HTTPS padrão | Flag falsa; origem HTTPS e token válidos | Login e sessão funcionam; nomes originais e cookies `Secure`/HttpOnly permanecem. CSRF/origem continuam exigidos. |
| Proxy + Playwright | Browser em `http://localhost:4200`, API Compose com opt-in; interceptar todas as requisições `/api` | `/api/v1/session/antiforgery` retorna `200`; login/sessão/logout funcionam; chamadas do browser têm apenas origem `http://localhost:4200`, sem acesso direto a `:8444`; cookie sem `Secure`. Um POST sem CSRF retorna `403`. |
| Isolamento de rede | Inspecionar Compose e portas | Somente edge está publicado no loopback; API/SQL continuam privados. Proxy usa TLS e edge→API verifica o certificado. |
| Regressão padrão/CI | Flag ausente em Compose e CI; rodar integração e E2E HTTPS existentes | Nenhum comportamento HTTP é habilitado implicitamente; edge HTTPS, cookies `Secure`, autorização e CSRF permanecem iguais. |

Testes HTTP de integração devem usar `WebApplicationFactory` com transporte HTTPS até a API e `Origin` HTTP local; isso simula corretamente o proxy TLS sem remover a exigência de `Request.IsHttps`. O teste real de navegador valida o caminho HTTP público do dev server até o edge. Todas as credenciais são sintéticas; logs e evidências não podem incluir senha, token antiforgery ou cookie.

## Revisão e riscos remanescentes

- **Revisão do SDD:** aprovada pelo solicitante em 12/12/2026 para esta implementação. Validações de operação/segurança ainda dependem de responsáveis a designar e não são aprovação de produção.
- **Risco HTTP:** credenciais e cookies podem ser observados por processos/usuários locais; restringir a loopback, opt-in manual e dados sintéticos. Não usar em LAN, CI padrão, hospedagem ou produção.
- **Certificado autoassinado:** preferir confiança explícita no certificado local. Se `secure: false` for necessário, manter a exceção no proxy Angular local, documentá-la e preservar verificação TLS em Nginx/edge→API.
- **Configuração/CI:** Compose permanece falso por padrão; verificar que workflows não passam `ESTACIONAMENTO_ENABLE_HTTP_LOCAL_DEV=true`. Não editar configuração hospedada ou gates de produção.
- **Integração da branch de fundação:** antes do PR de implementação, confirmar integração da branch arquivada da fase 1 na `main` ou rebase revisado; não contornar proteções nem descartar commits alheios.

**Aprovação deste SDD:** solicitante, 12/12/2026, restrita a esta implementação. Não equivale a aprovação de operação real, hospedagem ou produção.
