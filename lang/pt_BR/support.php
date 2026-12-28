<?php

/*
| What the support chat knows. Each topic is searched by its question and
| keywords, and its answer is what the assistant may rely on. The :placeholders
| are filled from the live platform settings (App\Domain\Support\KnowledgeBase).
| Keep the same topics and placeholders in every language.
*/

return [
    'withdrawal_fee_user' => 'A tarifa do PIX é descontada do valor recebido.',
    'withdrawal_fee_platform' => 'A tarifa do PIX é por conta da FastBroker.',

    'topics' => [
        'what_is' => [
            'question' => 'O que é negociação de opções binárias?',
            'keywords' => 'call put prever preço subir cair acima abaixo funciona fastbroker fast broker corretora plataforma',
            'answer' => 'É prever se o preço de um ativo vai terminar acima (CALL) ou abaixo (PUT) do preço de entrada ao fim do prazo escolhido. Se acertar, você recebe de volta o valor da operação mais o retorno mostrado antes de confirmar. Se errar, perde o valor da operação. Se o preço terminar exatamente igual ao de entrada, o valor volta para você. Você não compra o ativo.',
        ],
        'risk' => [
            'question' => 'A negociação de opções binárias é arriscada?',
            'keywords' => 'perder risco perda prejuízo garantido lucro ganhar dinheiro seguro confiável vício',
            'answer' => 'Sim, o risco é alto: você pode perder todo o valor de cada operação, e a maioria das pessoas que opera esse tipo de produto perde dinheiro. Com retorno de :payout, é preciso acertar mais de :break_even das operações só para empatar. Resultados passados não garantem resultados futuros. Treine na conta demo e opere apenas com dinheiro que pode perder. Os detalhes estão na página Divulgação de riscos.',
        ],
        'demo' => [
            'question' => 'O que é a conta demo?',
            'keywords' => 'virtual treinar praticar reiniciar recarregar saldo trocar mudar conta real',
            'answer' => 'É uma conta com saldo virtual para treinar, sem valor em dinheiro. Ela pode ser reiniciada quando quiser, mas não pode ser sacada nem transferida para a conta real. Troque entre as duas nos botões CONTA DEMO e CONTA REAL, no topo da tela. Os dois saldos nunca se misturam.',
        ],
        'balance' => [
            'question' => 'Onde vejo meu saldo?',
            'keywords' => 'saldo dinheiro disponível reservado conta ocultar extrato movimentações',
            'answer' => 'O saldo da conta em uso aparece no topo da tela. Troque entre CONTA DEMO e CONTA REAL para ver o de cada uma. O valor das operações abertas e dos saques em andamento fica reservado e não entra no saldo disponível. Depósitos, saques, bônus e ajustes estão em Histórico de transações, no menu da conta; as operações ficam em Histórico.',
        ],
        'how_to_trade' => [
            'question' => 'Como faço uma operação?',
            'keywords' => 'abrir operar negociar comprar call put entrada botão gráfico',
            'answer' => '1. Escolha o ativo no gráfico, em Negociar. 2. No painel de negociação, defina o valor e o prazo. 3. Confira o retorno mostrado para o ativo. 4. Clique em CALL se acha que o preço vai subir, ou em PUT se acha que vai cair.',
        ],
        'trade_limits' => [
            'question' => 'Quais são os valores e prazos de uma operação?',
            'keywords' => 'mínimo máximo limite valor entrada aposta prazo tempo duração expiração minutos simultâneas abertas',
            'answer' => 'Cada operação vai de :min_stake a :max_stake. Os prazos disponíveis são :durations. Dá para manter até :max_open operações abertas ao mesmo tempo.',
        ],
        'payout' => [
            'question' => 'Quanto uma operação paga?',
            'keywords' => 'retorno payout porcentagem percentual lucro ganho paga rende',
            'answer' => 'O retorno padrão é de :payout do valor da operação, e cada ativo mostra o seu próprio retorno antes da confirmação. O retorno fica fixado quando a operação é aberta; mudanças posteriores não afetam operações abertas.',
        ],
        'result' => [
            'question' => 'Como o resultado de uma operação é calculado?',
            'keywords' => 'preço entrada encerramento fechamento vencimento vela cotação errado diferente manipulação empate neutro binance',
            'answer' => 'O preço de entrada é a última cotação recebida do provedor de dados. O vencimento é o próximo segundo cheio após essa cotação mais o prazo escolhido. O preço de encerramento é o fechamento da vela de 1 segundo imediatamente anterior ao vencimento, consultado no provedor. Preço igual ao de entrada devolve o valor. Entrada, vencimento e resultado são definidos pelo servidor, e os dois preços aparecem nos detalhes da operação, no Histórico.',
        ],
        'otc' => [
            'question' => 'O que são os pares de moedas OTC?',
            'keywords' => 'otc forex moeda simulado simulação preço real mercado manipulação reaforex par fim de semana',
            'answer' => 'Os pares com OTC no nome têm cotação própria da plataforma, formada por um modelo. Ela pode ser diferente da cotação do mercado de câmbio. O modelo parte da taxa de referência do Banco Central Europeu e usa sorteios públicos; ele não recebe nenhuma informação sobre operações ou clientes. Funcionam 24 horas por dia, todos os dias.',
        ],
        'voided' => [
            'question' => 'Por que minha operação foi anulada?',
            'keywords' => 'anulada anulou cancelada devolvida devolveu operação sem preço erro',
            'answer' => 'Uma operação é anulada quando não há preço de referência até :grace segundos depois do vencimento, ou quando há um erro evidente de preço. Nesses casos, o valor da operação volta para o saldo.',
        ],
        'cancel_trade' => [
            'question' => 'Posso cancelar uma operação depois de aberta?',
            'keywords' => 'cancelar desfazer anular fechar encerrar antes operação aberta',
            'answer' => 'Não. Uma operação aberta vai até o vencimento e não pode ser cancelada nem encerrada antes.',
        ],
        'follow_trades' => [
            'question' => 'Onde vejo minhas operações?',
            'keywords' => 'histórico abertas resultado última últimas operação trades extrato estatísticas',
            'answer' => 'As abertas e as últimas encerradas ficam na barra de operações embaixo do gráfico (Exibir operações) e no painel Histórico, no menu lateral. O histórico completo, com filtros por instrumento, conta, resultado e período, fica em Histórico de operações, no menu da conta.',
        ],
        'assets' => [
            'question' => 'Quais ativos posso negociar?',
            'keywords' => 'moedas cripto criptomoedas bitcoin forex ações indisponível fechado mercado horário par pares',
            'answer' => 'A lista completa, com o retorno de cada ativo, fica no seletor de ativos do gráfico. Hoje, os ativos liberados para operar são as criptomoedas, que funcionam 24 horas, todos os dias, e os pares de forex. Na conta real, valem os principais pares, como EUR/USD, GBP/USD e USD/JPY; os demais pares de forex, como USD/BRL, operam só na conta demo. Os pares com iene e dólar neozelandês fecham no fim de semana. Os outros ativos aparecem como indisponíveis. Um ativo também fica indisponível quando não há cotação recente.',
        ],
        'deposit_how' => [
            'question' => 'Como faço para depositar na minha conta?',
            'keywords' => 'pix qr code depositar depósito colocar dinheiro adicionar saldo pagar cartão boleto cripto',
            'answer' => 'Clique em Depositar, no topo da tela, informe o valor e o CPF e gere o QR Code PIX. Depois é só pagar no app do seu banco, com uma conta no seu próprio CPF. No primeiro depósito, o CPF e o celular informados ficam vinculados à sua conta. O PIX é a única forma de depósito.',
        ],
        'deposit_limits' => [
            'question' => 'Qual é o valor mínimo de depósito? Existe taxa?',
            'keywords' => 'depósito depositar mínimo máximo limite taxa tarifa custo',
            'answer' => 'O depósito vai de :min_deposit a :max_deposit e não tem taxa.',
        ],
        'deposit_time' => [
            'question' => 'Quanto tempo leva para o depósito aparecer?',
            'keywords' => 'depósito demora não caiu confirmar crédito pendente análise pix pago expirado qr code',
            'answer' => 'Normalmente segundos: o saldo entra assim que o banco confirma o pagamento. Cada QR Code vale por :deposit_minutes minutos. Pagamentos feitos por outro CPF, com valor diferente do cobrado ou depois da validade ficam em análise antes de qualquer crédito. Você acompanha a situação em Histórico de transações, no menu da conta.',
        ],
        'withdraw_how' => [
            'question' => 'Como faço para sacar?',
            'keywords' => 'retirar sacar saque pix chave tirar dinheiro transferir banco',
            'answer' => 'No menu da sua conta, escolha Sacar fundos, informe o valor e uma chave PIX registrada no seu CPF. Só o dinheiro real pode ser sacado: o saldo demo e o de bônus bloqueado não. Você acompanha o pedido em Histórico de transações.',
        ],
        'withdraw_limits' => [
            'question' => 'Existe um valor mínimo para sacar? Há taxa?',
            'keywords' => 'saque sacar mínimo máximo limite diário taxa tarifa custo',
            'answer' => 'O saque mínimo é de :min_withdrawal e o máximo é de :max_withdrawal por saque e :daily_withdrawal em 24 horas. :withdrawal_fee',
        ],
        'withdraw_time' => [
            'question' => 'Quanto tempo leva um saque?',
            'keywords' => 'saque demora prazo análise pendente não caiu cancelar recusado falhou reservado',
            'answer' => 'O valor sai do saldo disponível na hora e fica reservado. Por segurança, o pedido passa por verificação antes do envio e só fica concluído quando a transferência é confirmada; não há prazo fixo. Enquanto está em análise, você pode cancelar e o valor volta na hora. Saques recusados ou que falharem têm o valor devolvido ao saldo.',
        ],
        'bonus' => [
            'question' => 'Como funciona o bônus? Posso sacar?',
            'keywords' => 'bônus rollover volume liberar bloqueado sacar promoção cancelar',
            'answer' => 'O bônus fica bloqueado até você cumprir o volume de operações exigido (rollover): :rollover vezes a soma do depósito com o bônus. Contam só operações da conta real encerradas com ganho ou perda. Ao atingir o volume, o saldo de bônus vira dinheiro real, limitado ao valor do bônus recebido. As operações usam primeiro o dinheiro real e depois o bônus. Seu dinheiro real pode ser sacado a qualquer momento, e um bônus em andamento pode ser cancelado em Promoção.',
        ],
        'coupons' => [
            'question' => 'Como uso um cupom?',
            'keywords' => 'cupom código promoção boas-vindas desconto oferta prata ouro diamante nível',
            'answer' => 'Seus cupons ficam no painel Promoção, no menu lateral, com o percentual, o valor máximo, o depósito mínimo e a validade de cada um. Aplique o cupom ao gerar o depósito. Cada cupom vale uma única vez por cliente, e só um por depósito. O de boas-vindas vale por :coupon_days dias a partir do cadastro. O bônus entra quando o depósito é confirmado.',
        ],
        'tournaments' => [
            'question' => 'Como funcionam os torneios?',
            'keywords' => 'torneio competição ranking classificação prêmio inscrição taxa participar campeonato',
            'answer' => 'Os torneios são disputados na conta real, com o seu próprio saldo. Contam as operações com dinheiro real abertas depois da inscrição e antes do fim. A classificação é pelo lucro líquido dessas operações. A taxa de inscrição, quando existe, sai do dinheiro real e só é devolvida se o torneio for cancelado. Os prêmios são pagos em dinheiro real na conta real. Período, taxa, saldo mínimo e prêmios ficam no painel Torneios.',
        ],
        'cpf' => [
            'question' => 'Por que preciso informar meu CPF?',
            'keywords' => 'cpf documento titular identidade verificação terceiro outra pessoa conta bancária',
            'answer' => 'A conta real é ligada a uma pessoa: os depósitos precisam sair de uma conta no seu CPF e os saques só vão para chaves PIX registradas nele. Isso protege o seu dinheiro. Um CPF só pode estar vinculado a uma conta.',
        ],
        'eligibility' => [
            'question' => 'Quem pode ter conta na FastBroker?',
            'keywords' => 'idade menor maior anos cadastro duas contas família outra conta elegível',
            'answer' => 'O cadastro é gratuito e pessoal, com uma única conta por pessoa. A conta real é exclusiva para maiores de :minimum_age anos e exige CPF válido. A conta não pode ser cedida, vendida ou usada por terceiros.',
        ],
        'change_data' => [
            'question' => 'Como altero meus dados ou minha senha?',
            'keywords' => 'senha email telefone perfil dados alterar trocar esqueci nome foto configurações idioma',
            'answer' => 'Abra o menu da sua conta, no canto superior direito, e escolha Dados pessoais ou Todas as definições. Se esqueceu a senha, use a recuperação de senha na tela de entrada.',
        ],
        'security' => [
            'question' => 'Como deixo minha conta mais segura?',
            'keywords' => 'segurança invadiram hackeado verificação duas etapas 2fa dispositivos sessões acesso indevido golpe',
            'answer' => 'Use uma senha exclusiva e ative a verificação em duas etapas em Minha conta. Lá você também vê os dispositivos conectados e pode desconectar sessões. Se suspeitar de acesso indevido, troque a senha imediatamente e escreva para o atendimento. A FastBroker nunca pede sua senha por e-mail, telefone ou mensagem.',
        ],
        'chart_tools' => [
            'question' => 'Quais indicadores e ferramentas o gráfico tem?',
            'keywords' => 'indicador indicadores rsi macd bollinger média móvel estocástico volume fibonacci tendência suporte resistência desenhar linha velas barras timeframe período escala zoom análise técnica',
            'answer' => 'Na tela Negociar, as ferramentas do gráfico oferecem: tipo de gráfico (velas, barras, linha e área); período das velas de 1 segundo a 1 dia; escala normal, percentual e logarítmica; indicadores Volume (quando o provedor informa), Média móvel 20, Média exponencial 50, Bandas de Bollinger, RSI 14, MACD e Estocástico; e desenhos de suporte ou resistência, linha de tendência e retração de Fibonacci.',
        ],
        'calendar' => [
            'question' => 'O que é o calendário econômico?',
            'keywords' => 'calendário econômico análise notícias eventos agenda impacto indicadores econômicos juros inflação payroll',
            'answer' => 'No painel Análise, no menu lateral, ficam os eventos econômicos da semana, com horário no seu fuso, importância, previsão, valor anterior e ativos afetados. Dá para filtrar por impacto.',
        ],
        'leaderboard' => [
            'question' => 'Como funciona a tabela de líderes?',
            'keywords' => 'líderes ranking classificação melhores traders anônimo aparecer nome lucro',
            'answer' => 'O painel Líderes mostra os clientes com maior resultado líquido na conta real hoje, na semana e no mês. Você aparece com o primeiro nome e a inicial do sobrenome, ou como “Trader anônimo” se desligar a opção Aparecer na tabela de líderes em Minha conta.',
        ],
        'preferences' => [
            'question' => 'Como personalizo a plataforma?',
            'keywords' => 'personalizar configurar preferências atalhos teclado confirmação valor padrão prazo padrão ocultar saldo escala tamanho aparência restaurar animações lento fuso horário',
            'answer' => 'Em Minha conta, na seção Negociação e aparência, você define período, tipo e indicadores com que o gráfico abre, valor e prazo padrão, a confirmação antes de operar, os atalhos do teclado, a escala da interface e se o saldo fica oculto. Se a tela estiver lenta, desligue ali as animações em tempo real. A zona horária fica em Dados pessoais.',
        ],
        'notifications' => [
            'question' => 'Como ligo ou desligo notificações e sons?',
            'keywords' => 'notificação notificações aviso som email comprovante promoções desligar ativar',
            'answer' => 'Em Minha conta, na seção Notificações. Há e-mails de depósitos e saques, novidades e ofertas, e, na plataforma, o aviso e o som ao encerrar uma operação. Avisos de segurança por e-mail são sempre enviados.',
        ],
        'pix_keys' => [
            'question' => 'Como cadastro ou removo uma chave PIX?',
            'keywords' => 'chave pix cadastrar salvar remover adicionar trocar métodos pagamento banco',
            'answer' => 'Em Minha conta, na seção Métodos de pagamento, você salva até 5 chaves registradas no seu CPF e escolhe uma delas na hora do saque.',
        ],
        'statement' => [
            'question' => 'Como baixo o extrato da minha conta?',
            'keywords' => 'extrato baixar planilha csv mensal comprovante imposto renda relatório exportar',
            'answer' => 'Em Minha conta, você baixa o extrato mensal em planilha (CSV), da conta real ou da demo, com data, tipo, valores e saldo após cada lançamento.',
        ],
        'app' => [
            'question' => 'Tem aplicativo para celular?',
            'keywords' => 'aplicativo app celular baixar instalar android iphone ios play store computador programa navegador',
            'answer' => 'Não há aplicativo para baixar. A FastBroker funciona direto no navegador, no computador e no celular, com a mesma conta.',
        ],
        'close_account' => [
            'question' => 'Como fecho minha conta ou excluo meus dados?',
            'keywords' => 'fechar encerrar excluir apagar deletar conta dados lgpd parar pausa',
            'answer' => 'Em Minha conta, você pode fechar a conta ou pedir a exclusão dos seus dados. Antes, é preciso esperar o fim das operações abertas e dos saques em andamento e sacar o saldo da conta real. A conta fechada só volta a funcionar por pedido ao atendimento.',
        ],
    ],
];
