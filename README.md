# FastBroker

Corretora de opções binárias com conta real e conta demo. O cliente escolhe o ativo, o valor, a direção (CALL ou PUT) e o prazo. O servidor fixa o preço de entrada e fecha a operação pelo preço do provedor no segundo do vencimento. Depósitos e saques são feitos por PIX.

Feita em **Laravel 13**, **Inertia** e **React 19** (TypeScript, Tailwind 4).

## Destaques

- **Terminal de negociação:** gráfico ao vivo (Lightweight Charts) com velas, barras, linha e área, indicadores (médias, Bollinger, RSI, MACD, estocástico) e ferramentas de desenho. Arraste fluido, com inércia e histórico que carrega sozinho conforme o gráfico volta no tempo.
- **Cotações em tempo real:** feed WebSocket da Binance, repassado ao navegador pelo Reverb. Cada operação fecha pelo preço da vela de 1 segundo anterior ao vencimento.
- **Conta real e conta demo:** saldos separados que nunca se misturam. A demo começa com saldo virtual e pode ser reiniciada.
- **Depósito e saque em cards:** os dois abrem por cima de qualquer tela, sem sair do gráfico. Quem ainda não tem conta real abre a conta dentro do próprio card.
- **PIX pela AmploPay:** a cobrança tem QR Code e copia-e-cola. O saldo só é creditado quando o webhook confirma o pagamento, e PIX de outro CPF fica retido para análise. Saques vão para uma chave PIX do titular (digitada ou escolhida entre as salvas), com aprovação automática até um limite configurável.
- **Histórico de transações com ledger:** cada movimentação é registrada em sequência, com conferência diária de consistência. A página `/transacoes` mostra depósitos e saques com a situação de cada um e todas as movimentações do saldo, com filtro por tipo.
- **Bônus e promoções:** cupons de bônus de depósito por nível de fidelidade, com rollover. O saldo de bônus fica bloqueado para saque até o volume exigido ser cumprido.
- **Torneios:** disputados na conta real, pelo lucro líquido das operações feitas durante o torneio. Cada torneio pode ter taxa de inscrição, saldo real mínimo para participar e limite de participantes. Os prêmios caem no saldo real.
- **Painéis laterais:** histórico de trading, promoções, torneios, calendário econômico (exportação gratuita e não oficial da Forex Factory), tabela de líderes da conta real e central de ajuda com perguntas frequentes.
- **Chat de suporte por IA:** botão Suporte no menu lateral. A assistente responde com base na central de ajuda (`lang/*/support.php`) e nas configurações vigentes, e consulta, só para leitura, operações, saldo, depósitos, saques e bônus de quem está logado. Sem chave da Groq, ou com o limite gratuito esgotado, responde com os textos da central de ajuda.
- **Segurança:** verificação em duas etapas, histórico de acessos, dispositivos conectados, CPF e chaves PIX criptografados e trilha de auditoria.
- **Painel administrativo:** clientes (busca por e-mail, nome ou ID de perfil), depósitos, saques, operações, ativos (retorno e ativação), promoções, torneios, configurações da plataforma e auditoria.
- **Central jurídica:** termos de uso, política de privacidade (LGPD), política de cookies, divulgação de riscos e prevenção à lavagem de dinheiro.

## Ativos

O catálogo tem 309 instrumentos. O que pode ser operado depende do provedor de dados de cada um:

| Categoria | Quantidade | Provedor | Operável |
|---|---|---|---|
| Criptomoedas | 60 | Binance | Sim, 24 horas por dia, 7 dias por semana, em demo e real |
| Forex | 40 | Forex Lab | Sim, em demo; na conta real, os 13 pares com cotação direta, ou os 40 com `FOREXLAB_REAL_MONEY_ALL_PAIRS` |
| Forex OTC | 62 | Reaforex (preço simulado) | Sim, em demo; na conta real só com `REAFOREX_ALLOW_REAL_MONEY` |
| Ações | 114 | Twelve Data | Ainda não |
| Índices | 10 | Sem provedor | Ainda não |
| Commodities | 13 | Sem provedor | Ainda não |
| ETFs | 10 | Twelve Data | Ainda não |

Um ativo só fica operável quando o provedor entrega cotação ao vivo e o preço exato do segundo do vencimento. Hoje a Binance, a Forex Lab e a Reaforex cumprem as duas condições. Veja [docs/INTEGRACOES.md](docs/INTEGRACOES.md).

## Requisitos

- PHP 8.3 ou superior, com `intl`, `bcmath`, `pdo_mysql` ou `pdo_sqlite`, e um bundle de certificados em `curl.cainfo` e `openssl.cafile`
- MySQL 8 em produção; SQLite serve para desenvolvimento
- Composer e Node.js
- Relógio sincronizado por NTP. O `market:stream` avisa se o relógio estiver diferente do da Binance, e a hora do vencimento depende disso.

## Instalação

```sh
composer install
npm install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate --seed
npm run build
```

No Windows, sem Git Bash, use `copy` em vez de `cp` e crie `database\database.sqlite` vazio manualmente. Para MySQL, ajuste as variáveis `DB_*` do `.env` e pule o `touch`.

Para entrar no painel administrativo, crie sua conta no site e rode:

```sh
php artisan admin:grant seu@email.com
```

## Configuração

As principais variáveis do `.env`:

| Variável | Função |
|---|---|
| `REAL_MONEY_ENABLED` | Liga a conta real. Também pode ser ligada e desligada pelo painel admin. |
| `AMPLOPAY_PUBLIC_KEY`, `AMPLOPAY_SECRET_KEY` | Credenciais do PIX. Sem elas, depósitos e saques ficam indisponíveis. |
| `AMPLOPAY_WEBHOOK_TOKEN` | Token que autentica as notificações de pagamento. |
| `REAL_MIN_DEPOSIT_CENTS`, `REAL_MAX_DEPOSIT_CENTS` | Depósito mínimo e máximo. Padrão: R$ 50 e R$ 50.000. |
| `REAL_MIN_WITHDRAWAL_CENTS`, `REAL_MAX_WITHDRAWAL_CENTS`, `REAL_DAILY_WITHDRAWAL_LIMIT_CENTS` | Saque mínimo, máximo por pedido e limite em 24 horas. Padrão: R$ 20, R$ 50.000 e R$ 100.000. |
| `REAL_AUTO_APPROVE_WITHDRAWAL_MAX_CENTS` | Saques até esse valor saem sem aprovação manual. `0` = todo saque espera aprovação. |
| `DEMO_INITIAL_BALANCE_CENTS`, `DEMO_DEFAULT_PAYOUT_BPS` | Saldo inicial da conta demo e retorno padrão das operações. |
| `GROQ_API_KEY` | Assistente do chat de suporte. Sem ela, o chat responde só com a central de ajuda. |
| `GROQ_DAILY_ANSWERS_PER_USER` | Respostas da IA por cliente a cada 24 horas. Padrão: 30. |
| `FOREXLAB_URL`, `FOREXLAB_API_KEY` | Endereço e chave da API Forex Lab, que fornece 40 pares de forex. 13 aceitam saldo real; os outros, só a conta demo, a não ser que `FOREXLAB_REAL_MONEY_ALL_PAIRS=true` libere todos. |
| `REAFOREX_API_KEY`, `REAFOREX_REST_URL`, `REAFOREX_STREAM_URL` | API própria de pares OTC, com preço simulado, só na conta demo. |
| `TWELVEDATA_API_KEY` | Cotações de ações e ETFs. |
| `REVERB_APP_KEY`, `REVERB_APP_SECRET` | WebSocket do navegador. Troque o segredo. Depois de mudar qualquer `VITE_*`, rode `npm run build`. |

A AmploPay só confirma pagamentos por webhook, e as notificações precisam chegar a um domínio público com HTTPS (`POST /webhooks/amplopay`). Limites de depósito, saque, valores por operação, prazos e dados da empresa exibidos nas políticas são editados no painel admin, em Configurações. Os níveis e cupons de bônus ficam em Promoções, e os torneios em Torneios. O que for salvo no painel vale sobre o `.env`.

## Execução

```sh
npm run dev:all
```

Abra http://localhost:8000. O comando inicia:

| Processo | Comando | Função |
|---|---|---|
| web | `php artisan serve` | Aplicação |
| ws | `php artisan reverb:start` | WebSocket para o navegador |
| feed | `php artisan market:stream` | Cotações da Binance |
| forex | `php artisan market:stream-forex` | Cotações de forex da Forex Lab |
| otc | `php artisan market:stream reaforex` | Preços simulados dos pares OTC |
| settle | `php artisan trading:settle` | Fechamento das operações vencidas |
| cron | `php artisan schedule:work` | Rotinas agendadas |
| vite | `npm run dev` | Frontend com recarga automática |

Sem o `feed`, nenhuma cotação nova chega e as operações são recusadas. Sem o `settle`, as operações ficam abertas depois do vencimento. Sem o `ws`, o terminal continua funcionando por polling a cada 3 segundos.

Em produção, mantenha `reverb:start`, `market:stream`, `market:stream-forex` e `trading:settle` sempre rodando, por exemplo com Supervisor ou cron com `flock`, e agende `php artisan schedule:run` a cada minuto. As rotinas agendadas são:

| Rotina | Frequência |
|---|---|
| `trading:settle --once` | A cada minuto, como reserva do processo contínuo |
| `market:poll twelvedata` | A cada minuto, dentro do limite de créditos |
| `payments:reconcile` | A cada 2 minutos |
| `tournaments:finalize` | A cada minuto: apura os torneios encerrados e paga os prêmios |
| `market:sync-catalog` | Diária |
| `wallet:reconcile` | Diária, às 03:00 |

## Rotas principais

| Rota | Página |
|---|---|
| `/` | Página inicial |
| `/negociar` | Terminal de negociação, com os painéis laterais |
| `/operacoes` | Histórico de operações |
| `/transacoes` | Histórico de transações: depósitos, saques e movimentações do saldo, na conta real ou demo |
| `/conta` | Perfil, segurança, preferências, chaves PIX e encerramento da conta |
| `/conta/extrato` | Extrato mensal em CSV |
| `/admin` | Painel administrativo |
| `/termos`, `/privacidade`, `/cookies`, `/riscos`, `/pld` | Central jurídica |

Os endereços antigos `/dashboard` e `/carteira` redirecionam para `/negociar` e `/transacoes`.

## Comandos

| Comando | Função |
|---|---|
| `php artisan admin:grant {email}` | Dá acesso ao painel admin. Com `--revoke`, remove. |
| `php artisan payments:deposits` | Lista depósitos em análise. Com `credit`, `confirm` ou `dismiss`, decide um deles. |
| `php artisan payments:withdrawals` | Lista saques pendentes. Com `approve`, `reject` ou `retry`, decide um deles. |
| `php artisan payments:reconcile` | Consulta o provedor sobre depósitos e saques em aberto. |
| `php artisan market:sync-catalog` | Desativa ativos que a Binance deixou de listar e reativa os que voltaram. |
| `php artisan wallet:reconcile` | Confere a consistência dos ledgers. |
| `php artisan trading:settle --once` | Fecha o que estiver vencido e encerra. |
| `php artisan tournaments:finalize` | Apura os torneios encerrados e paga os prêmios, depois que as últimas operações fecham. |
| `php artisan db:transfer-from-sqlite` | Copia os dados de um banco SQLite antigo para o MySQL. |

Toda decisão manual de pagamento exige `--operator` e `--note`, que ficam registrados na auditoria.

## Testes

```sh
php artisan test
npm test
npm run types
```

Os testes do backend usam SQLite em memória e respostas HTTP simuladas dos provedores.

## Documentação

- [Integrações externas e credenciais](docs/INTEGRACOES.md)
- [Planejamento inicial, arquitetura e banco de dados](docs/ETAPA-1-PLANEJAMENTO.md). É o documento da primeira etapa, de antes da conta real; a arquitetura continua valendo.

## Aviso

Opções binárias são produtos de alto risco: o cliente pode perder todo o valor de cada operação. Quem operar esta plataforma com dinheiro real é responsável por verificar e cumprir a regulamentação aplicável no seu país, inclusive licenças de dados de mercado e de pagamentos.
