# Executar Fase 1 localmente

Somente desenvolvimento/testes. Nenhum recurso Azure é criado. Requer Docker Desktop com daemon Linux, Docker Compose, navegador/Playwright, .NET 10 e Node 24 para testes locais. Configure uma senha temporária forte do SQL Server em `.env` (arquivo ignorado pelo Git): `ESTACIONAMENTO_SQL_PASSWORD=<senha exclusiva de teste>`. Nunca publique esse arquivo nem imprima a senha no terminal/CI. A senha de CI deve estar no segredo de repositório `FASE1_SQL_TEST_PASSWORD` antes do PR.

1. Execute `docker compose up --build -d`. O edge fica em `https://localhost:8444` (certificado autoassinado local); a API e o SQL Server não são publicados. Confira `docker compose ps` e o status do endpoint sem imprimir o token antiforgery: `curl.exe --silent --show-error --insecure --output NUL --write-out "HTTP %{http_code}\n" https://localhost:8444/api/v1/session/antiforgery` (Windows). O navegador deve aceitar *somente em desenvolvimento* o certificado local. Não copie esta exceção para produção.
2. Para criar uma conta descartável, defina `ESTACIONAMENTO_TEST_USER`, `ESTACIONAMENTO_TEST_PASSWORD` (forte, não padrão) e `ESTACIONAMENTO_TEST_ROLE` (`manobrista`, `caixa` ou `administrador`) como variáveis de ambiente; execute `docker compose --profile test-user run --build --rm provision`. O provisionamento não é um endpoint público e rejeita usuários preexistentes. Guarde as credenciais em local seguro fora do repositório. `local-secrets/` é ignorado e usado pelos testes E2E de integração.
3. Em `frontend/`, execute `npm ci`, `npm test -- --watch=false` e `npm run build`. Em `backend/`, `dotnet restore Estacionamento.slnx`, `dotnet build Estacionamento.slnx` e `dotnet test Estacionamento.slnx` (Windows usa `.\\SQLEXPRESS` com banco de teste único; Linux precisa de `ESTACIONAMENTO_TEST_SQL` com SQL Server real). Em `tests/e2e/`, execute `npm ci`, `npx playwright install chromium` e `npm test`. Para E2E real, defina `ESTACIONAMENTO_EDGE_URL=https://localhost:8444` e `ESTACIONAMENTO_REAL_SESSION=1`; coloque JSON `{ "username": "...", "password": "..." }` em `local-secrets/test-credentials.json`. Opcional: `ESTACIONAMENTO_RESTART_TEST=1` reinicia a API durante o teste.
4. A API aplica migrações ao iniciar **somente** com `ASPNETCORE_ENVIRONMENT=Development` e `Database:ApplyMigrations=true` na topologia Compose. Para banco descartável local independente, configure `ConnectionStrings__DefaultConnection` para o banco exclusivo e execute `dotnet tool run dotnet-ef database update --project src/Estacionamento.Infrastructure --startup-project src/Estacionamento.Api` em `backend/`. Nunca execute migração contra banco de terceiros.
5. Reiniciar apenas o app: `docker compose restart api` ou `docker compose up --build -d api edge` para atualização; o volume `sql-data` preserva registros e `key-ring` preserva cookies existentes. Reverter o aplicativo: reimplante a imagem anterior da API/edge, preservando volumes e mantendo migrações aditivas compatíveis; não reverta dados por exclusão do banco. `docker compose stop` interrompe serviços sem apagar dados. **Não** use `down -v` em ambiente com dados que queira manter.

## Login HTTP pelo dev server Angular (opt-in local)

O modo é **desativado por padrão**. Use somente `http://localhost:4200`, com dados sintéticos e uma conta previamente provisionada. Não habilite em CI, LAN, hospedagem ou produção. O Compose mantém `Security__AllowedOrigin=https://localhost:8444`; o opt-in só acrescenta a origem HTTP literal e não altera a origem HTTPS exigida pela API.

Antes, configure `ESTACIONAMENTO_SQL_PASSWORD` em `.env` com uma senha temporária forte, exclusiva deste ambiente local e nunca exibida no terminal. Para ativar e recriar somente API/edge:

```powershell
$env:ESTACIONAMENTO_ENABLE_HTTP_LOCAL_DEV = 'true'
docker compose up --build -d api edge
Remove-Item Env:ESTACIONAMENTO_ENABLE_HTTP_LOCAL_DEV
```

O Compose passa essa variável como `Security__EnableHttpLocalDev`; omitida ou falsa, a aplicação permanece no modo padrão. A API recusa a flag fora de `ASPNETCORE_ENVIRONMENT=Development`. Para voltar ao padrão, defina-a explicitamente como `false` e recrie API/edge:

```powershell
$env:ESTACIONAMENTO_ENABLE_HTTP_LOCAL_DEV = 'false'
docker compose up --build -d api edge
Remove-Item Env:ESTACIONAMENTO_ENABLE_HTTP_LOCAL_DEV
```

No dev server, interrompa qualquer `ng serve` anterior para recarregar a configuração e, em `frontend/`, inicie:

```powershell
npm ci
npm run start -- --host 127.0.0.1 --port 4200
```

Abra `http://localhost:4200`. O proxy Angular encaminha somente `/api` por TLS a `https://localhost:8444`, preservando path, cookies e `Origin: http://localhost:4200`; o navegador não chama a porta `8444` diretamente. Como o certificado do edge Compose é autoassinado, `secure: false` está limitado ao proxy do dev server. O tráfego continua TLS; não desative a verificação do certificado no edge→API. Verifique sem mostrar o corpo/token:

```powershell
curl.exe --silent --show-error --output NUL --write-out "HTTP %{http_code}`n" http://localhost:4200/api/v1/session/antiforgery
```

O resultado esperado é `HTTP 200`. Os cookies locais são host-only, HttpOnly, SameSite=Lax, Path `/api`, sem `Secure` e com nomes distintos; no modo padrão permanecem os nomes originais e `Secure`.

Para criar uma conta descartável, use o perfil `provision` com usuário, senha forte e papel sintéticos em variáveis de ambiente e execute `docker compose --profile test-user run --build --rm provision`. Para este E2E, use o papel `caixa`. A senha deve ser lida de forma oculta (`Read-Host -AsSecureString`) e não deve ser impressa. O provisionador grava a conta no SQL; `secrets.json` do .NET configura a aplicação e **não** cria usuários no SQL. Para Playwright, credenciais de teste podem ficar em `local-secrets/test-credentials.json`, ignorado pelo Git; não as inclua em logs, commits ou evidências. Com o modo HTTP ativado, dev server já iniciado e esse arquivo preenchido, execute:

```powershell
$env:ESTACIONAMENTO_HTTP_LOCAL_DEV = '1'
npm --prefix tests/e2e test
Remove-Item Env:ESTACIONAMENTO_HTTP_LOCAL_DEV
```

Não há garantia de backup/restore, continuidade ou proteção gerenciada das chaves nesta fase. Para produção são exigidas decisões e testes próprios, listados em `docs/decisions/fase-1.md`.
