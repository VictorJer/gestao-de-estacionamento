# Spec Delta

## MODIFIED Requirements

### Requirement: Sessão de primeira parte revogável
O sistema SHALL manter a sessão do funcionário em cookie de primeira parte e HttpOnly, com atributo Secure por padrão; SHALL permitir cookie sem Secure exclusivamente no modo HTTP explicitamente habilitado para desenvolvimento local em `http://localhost:4200`; e SHALL invalidá-la no logout e na expiração.

#### Scenario: Consulta à sessão ativa
- **WHEN** um funcionário com sessão válida consulta o estado da sessão
- **THEN** o sistema informa identidade mínima e papel autorizado, sem expor credenciais nem dados pessoais de clientes

#### Scenario: Logout ou expiração
- **WHEN** o funcionário encerra a sessão ou a sessão expira
- **THEN** chamadas posteriores a recursos protegidos são negadas como não autenticadas

#### Scenario: Sessão no desenvolvimento HTTP local
- **WHEN** o modo HTTP local está explicitamente habilitado e um funcionário provisionado e ativo faz login em `http://localhost:4200`
- **THEN** o navegador recebe cookie de sessão de primeira parte, HttpOnly e utilizável nessa origem HTTP para consultar a sessão e efetuar logout

#### Scenario: Sessão no modo padrão
- **WHEN** o modo HTTP local não está habilitado e um funcionário faz login pela origem HTTPS configurada
- **THEN** o cookie de sessão permanece HttpOnly e Secure

### Requirement: Proteção de ações mutáveis contra CSRF
O sistema SHALL emitir um mecanismo de antiforgery na própria origem da aplicação e SHALL exigir sua validação e a origem esperada em todas as requisições mutáveis, incluindo login e logout. A origem HTTP local SHALL ser considerada esperada somente no modo de desenvolvimento local explicitamente habilitado.

#### Scenario: Mutação com proteção válida
- **WHEN** o navegador envia uma ação mutável com prova antiforgery válida e origem permitida
- **THEN** o sistema pode prosseguir para as demais validações de autenticação e autorização

#### Scenario: Mutação sem proteção ou com origem inválida
- **WHEN** uma ação mutável, inclusive login ou logout, chega sem prova antiforgery válida ou de origem não permitida
- **THEN** o sistema a rejeita sem realizar a alteração solicitada

#### Scenario: Origem de desenvolvimento não ativada
- **WHEN** uma requisição mutável com origem `http://localhost:4200` chega sem a habilitação explícita do modo HTTP local
- **THEN** o sistema a rejeita mesmo se apresentar credenciais válidas

#### Scenario: Login e logout protegidos no desenvolvimento local
- **WHEN** o modo HTTP local está habilitado e o navegador em `http://localhost:4200` envia login ou logout com prova antiforgery válida e origem esperada
- **THEN** o sistema aplica as validações usuais de credenciais, sessão e autorização sem dispensar a proteção antiforgery
