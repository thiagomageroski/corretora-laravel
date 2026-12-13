import { usePage } from '@inertiajs/react';
import { Bullets, Callout, CompanyCard, DocLink, LegalDocument, type LegalSection } from '@/components/legal/LegalDocument';
import { formatCents } from '@/lib/format';
import type { LegalEntity } from '@/lib/legal';
import type { SharedProps, TradingRules } from '@/lib/types';

type RealLimits = {
    minimum_age: number;
    min_deposit_cents: number;
    min_withdrawal_cents: number;
    daily_withdrawal_limit_cents: number;
    require_payer_match: boolean;
};

type BonusRules = { rollover_multiplier: number; coupon_days: number };

export default function Terms({ trading, real, bonus, company }: { trading: TradingRules; real: RealLimits; bonus: BonusRules; company: LegalEntity }) {
    const { appName } = usePage<SharedProps>().props;
    const operator = company.name ?? appName;

    const sections: LegalSection[] = [
        {
            id: 'aceitacao',
            title: 'Aceitação e definições',
            body: (
                <>
                    <p>
                        Estes termos regem o uso da plataforma {appName}, mantida por {operator}. Ao criar uma conta, você declara que leu, entendeu e concorda com eles, com a <DocLink href="/privacidade">política de privacidade</DocLink>,
                        com a <DocLink href="/cookies">política de cookies</DocLink>, com a <DocLink href="/riscos">divulgação de riscos</DocLink> e com a <DocLink href="/pld">política de prevenção à lavagem de dinheiro</DocLink>, que fazem
                        parte destes termos.
                    </p>
                    <Bullets
                        items={[
                            <>
                                <strong className="text-text-1">Plataforma:</strong> o site, o painel de negociação e os serviços oferecidos pela {appName}.
                            </>,
                            <>
                                <strong className="text-text-1">Usuário ou você:</strong> a pessoa física titular da conta.
                            </>,
                            <>
                                <strong className="text-text-1">Operação:</strong> a previsão, feita por você, de que o preço de um ativo terminará acima (CALL) ou abaixo (PUT) do preço de entrada ao fim do prazo escolhido.
                            </>,
                            <>
                                <strong className="text-text-1">Conta demo e conta real:</strong> a conta de treino, com saldo virtual, e a conta com dinheiro, formada pelos seus depósitos e resultados.
                            </>,
                        ]}
                    />
                    <p>Se você não concordar com algum ponto, não crie a conta ou encerre-a a qualquer momento.</p>
                </>
            ),
        },
        {
            id: 'elegibilidade',
            title: 'Elegibilidade e cadastro',
            body: (
                <Bullets
                    items={[
                        'O cadastro é gratuito e pessoal. Cada pessoa pode manter uma única conta, e a conta não pode ser cedida, vendida ou usada por terceiros.',
                        `A conta real é exclusiva para maiores de ${real.minimum_age} anos, plenamente capazes, e exige CPF válido. Um CPF só pode estar vinculado a uma conta.`,
                        'Os dados informados devem ser verdadeiros, completos e mantidos atualizados. Dados falsos ou de outra pessoa levam ao bloqueio da conta.',
                        'É sua responsabilidade verificar se a legislação do lugar onde você está permite operar este tipo de produto. A plataforma pode recusar ou encerrar cadastros de regiões onde o serviço não é permitido.',
                    ]}
                />
            ),
        },
        {
            id: 'seguranca',
            title: 'Segurança da conta',
            body: (
                <Bullets
                    items={[
                        'Você é responsável por manter sua senha em sigilo e por tudo o que for feito com o seu acesso. Use uma senha exclusiva para a plataforma.',
                        'Recomendamos ativar a verificação em duas etapas, disponível em Minha conta. Lá você também vê os dispositivos conectados e o histórico de acessos, e pode desconectar sessões.',
                        'Se suspeitar de acesso indevido, troque a senha imediatamente e fale com o atendimento. A plataforma nunca pede sua senha por e-mail, telefone ou mensagem.',
                    ]}
                />
            ),
        },
        {
            id: 'contas',
            title: 'Conta demo e conta real',
            body: (
                <Bullets
                    items={[
                        'Toda conta recebe uma conta demo com saldo virtual, sem valor econômico. Ela pode ser reiniciada a qualquer momento e não pode ser sacada, transferida ou convertida em dinheiro.',
                        'A conta real tem saldo próprio, formado pelos seus depósitos e pelos resultados das suas operações. Os dois saldos nunca se misturam, e resultados obtidos na demo não garantem resultados na conta real.',
                        'O saldo da conta real não rende juros nem correção e não é um investimento. Ele existe para pagar operações e saques.',
                    ]}
                />
            ),
        },
        {
            id: 'depositos',
            title: 'Depósitos',
            body: (
                <Bullets
                    items={[
                        `Depósitos são feitos por PIX, a partir de ${formatCents(real.min_deposit_cents)}. O saldo só é creditado quando o provedor de pagamentos confirma o pagamento.`,
                        'Cada cobrança PIX tem validade. Pagamentos feitos depois do prazo, ou com valor diferente do cobrado ficam retidos para análise antes de qualquer crédito.',
                        real.require_payer_match
                            ? 'O pagamento deve sair de uma conta bancária no CPF do titular. Pagamentos feitos por outra pessoa não são creditados e ficam retidos para análise e devolução.'
                            : 'O pagamento deve sair de uma conta bancária no CPF do titular. Pagamentos feitos por outra pessoa podem ser retidos para análise.',
                        'Em caso de estorno, devolução ou contestação de um depósito, o valor é retirado do saldo. Se o saldo não for suficiente, a conta real pode ser bloqueada até a regularização.',
                        <>
                            Cupons de bônus aplicados a um depósito seguem as regras de{' '}
                            <a href="#bonus" className="font-medium text-text-1 underline decoration-ink-600 underline-offset-2 hover:decoration-accent">
                                Bônus e promoções
                            </a>
                            .
                        </>,
                    ]}
                />
            ),
        },
        {
            id: 'saques',
            title: 'Saques',
            body: (
                <Bullets
                    items={[
                        `Saques são feitos por PIX para uma chave registrada no CPF do titular, a partir de ${formatCents(real.min_withdrawal_cents)} e com limite de ${formatCents(real.daily_withdrawal_limit_cents)} por dia.`,
                        'O valor fica reservado no momento do pedido. Por segurança, o pedido passa por verificação antes do envio e só é considerado concluído quando a transferência é confirmada pela instituição de pagamento.',
                        'Saques recusados ou que falharem têm o valor devolvido ao saldo. A tarifa da transferência, quando houver, é informada antes da solicitação.',
                        'A plataforma pode pedir informações ou documentos adicionais antes de liberar um saque, conforme a política de prevenção à lavagem de dinheiro.',
                    ]}
                />
            ),
        },
        {
            id: 'operacoes',
            title: 'Operações',
            body: (
                <>
                    <Bullets
                        items={[
                            <>
                                Cada operação vai de {formatCents(trading.min_stake_cents)} a {formatCents(trading.max_stake_cents)}. O preço de entrada, o vencimento e o resultado são definidos pelo servidor a partir dos preços do provedor
                                de dados, conforme as regras publicadas na <DocLink href="/riscos">divulgação de riscos</DocLink>.
                            </>,
                            'O retorno de cada ativo é mostrado antes da confirmação e fica fixado na operação aberta. Mudanças posteriores no retorno não afetam operações já abertas.',
                            'Uma operação aberta não pode ser cancelada. Operações encerradas e movimentações do extrato não podem ser alteradas.',
                            `Se não houver preço de referência até ${trading.settlement_grace_seconds} segundos depois do vencimento, a operação é anulada e o valor volta ao saldo.`,
                            'Erros evidentes de preço, causados por falha do provedor de dados ou da plataforma, podem levar à anulação da operação afetada, com devolução do valor investido.',
                        ]}
                    />
                    <Callout tone="risk">Opções binárias são produtos de alto risco. Você pode perder todo o valor investido em cada operação. A plataforma não presta consultoria nem recomendação de investimento.</Callout>
                </>
            ),
        },
        {
            id: 'bonus',
            title: 'Bônus e promoções',
            body: (
                <>
                    <p>A {operator} pode oferecer cupons que dão um bônus sobre depósitos na conta real. Ao usar um cupom, você aceita estas regras.</p>
                    <Bullets
                        items={[
                            'Cupons: cada cupom mostra o percentual do bônus, o valor máximo, o depósito mínimo e a validade. Alguns são pessoais e intransferíveis, como o de boas-vindas, entregue no cadastro, e os que a plataforma concede conforme a atividade da conta, a seu critério. Os critérios de concessão podem mudar a qualquer momento.',
                            `Validade: o cupom de boas-vindas vale por ${bonus.coupon_days} dias a partir do cadastro, e os demais cupons pessoais pelo prazo indicado em cada um. Vale a validade no momento em que a cobrança PIX é gerada.`,
                            'Uso: cada cupom pode ser usado uma única vez por cliente e um cupom por depósito. Depois de usado, ele fica no histórico e não pode ser usado de novo. Enquanto uma cobrança PIX com o cupom aguarda pagamento, ele fica reservado para ela.',
                            'Crédito: o bônus é creditado somente quando o depósito é confirmado pelo provedor de pagamentos e desde que o valor pago atinja o depósito mínimo do cupom. Mais de um bônus pode estar em andamento ao mesmo tempo.',
                            'Saldo de bônus: o bônus fica em um saldo separado do seu dinheiro real, dentro da conta real. Nas operações, o dinheiro real é usado primeiro e o saldo de bônus depois. O que uma operação usou do bônus volta para o saldo de bônus quando ela se encerra, com o resultado da operação. O saldo de bônus não pode ser sacado, transferido nem usado para pagar inscrições de torneios.',
                            `Volume para liberar (roll-over): para liberar o bônus, é preciso operar ${bonus.rollover_multiplier} vezes o valor do depósito mais o valor do bônus. Exemplo: um depósito de R$ 200,00 com bônus de R$ 200,00 exige ${formatCents(bonus.rollover_multiplier * 40_000)} em operações. Contam apenas operações na conta real encerradas com ganho ou perda; operações empatadas, anuladas ou na conta demo não contam. Com mais de um bônus em andamento, o volume é contado primeiro para o mais antigo. O multiplicador vigente é informado em cada cupom, e cada bônus mantém o volume exigido no momento em que foi creditado.`,
                            'Liberação: ao atingir o volume, e depois que todas as operações que usam aquele bônus se encerrarem, o saldo de bônus vira dinheiro real, limitado ao valor do bônus recebido. O que passar desse limite é retirado. Se o saldo de bônus chegar a zero antes, o bônus se encerra sem valor a liberar.',
                            'Seu dinheiro real continua disponível para saque a qualquer momento, sem depender do volume do bônus.',
                            'Cancelamento: você pode cancelar um bônus em andamento a qualquer momento, na área de promoções. O saldo de bônus é retirado, assim como o que voltaria ao bônus de operações ainda abertas, e seu dinheiro real permanece.',
                            'Estorno: se o depósito que gerou o bônus for estornado, devolvido ou contestado, o bônus é retirado.',
                            'Abuso: a plataforma pode recusar, cancelar ou retirar bônus, e o que dele resultou, em caso de fraude ou abuso, como manter mais de uma conta, combinar operações em direções opostas para cumprir o volume sem risco, agir em conjunto com outros clientes ou explorar falhas da plataforma. Nesses casos valem também as regras de condutas proibidas.',
                            'Alterações: promoções e cupons podem ser alterados, suspensos ou encerrados pela plataforma. Bônus já creditados mantêm as condições com que foram concedidos.',
                        ]}
                    />
                    <Callout tone="risk">O bônus não reduz o risco das operações. Você pode perder o dinheiro real depositado e todo o saldo de bônus.</Callout>
                </>
            ),
        },
        {
            id: 'torneios',
            title: 'Torneios',
            body: (
                <Bullets
                    items={[
                        'A página de cada torneio informa o período, a taxa de inscrição (quando houver), o saldo mínimo exigido para participar (quando houver), o limite de participantes (quando houver), a premiação total e a divisão dos prêmios por colocação.',
                        'Cada cliente pode se inscrever uma única vez em cada torneio. As inscrições ficam abertas até o fim do torneio; quem entra depois tem menos tempo para operar. Para participar é preciso ter uma conta real ativa. Quando o torneio exige saldo mínimo, a conta real precisa ter pelo menos esse valor em dinheiro real disponível no momento da inscrição; o saldo de bônus não conta. O saldo mínimo é só conferido, não é debitado nem fica bloqueado.',
                        'A taxa de inscrição é debitada do dinheiro real disponível da conta real no momento da inscrição; o saldo de bônus não pode ser usado. A inscrição não pode ser desfeita e a taxa não é devolvida, exceto se o torneio for cancelado.',
                        'O torneio é disputado na conta real, com o seu próprio saldo: não existe saldo de torneio separado. Contam todas as operações com dinheiro real abertas depois da sua inscrição e antes do fim do torneio. Elas são operações normais da conta real: o ganho ou a perda de cada uma fica na sua conta, valem as mesmas regras das demais operações e elas contam para o volume de bônus. Operações na conta demo não contam.',
                        'A classificação é feita pelo lucro líquido dessas operações: a soma dos ganhos menos a soma dos valores perdidos. Operações empatadas contam como operação feita, com resultado zero; operações anuladas não contam. Durante o torneio, a classificação considera só as operações já encerradas. O resultado final é apurado depois do fim do torneio, quando todas as operações que contam estiverem encerradas. Em caso de empate, fica à frente quem se inscreveu primeiro.',
                        'Só recebe prêmio quem fez pelo menos uma operação no torneio. Se uma colocação premiada for de quem não operou, o prêmio passa para a próxima colocação de quem operou.',
                        'Os prêmios são pagos pela plataforma em dinheiro real, na conta real dos premiados, quando o resultado é apurado, e podem ser sacados conforme as regras de saque.',
                        'Depois da primeira inscrição, a taxa e o horário de início não mudam. A premiação e o horário de término podem ser ajustados pela plataforma, e as condições atualizadas ficam na página do torneio.',
                        'A plataforma pode cancelar um torneio antes da apuração; nesse caso, todas as taxas de inscrição são devolvidas e não há prêmios.',
                        'A plataforma pode desclassificar participantes e reter prêmios em caso de fraude ou abuso, como manter mais de uma conta, agir em conjunto com outros participantes ou explorar falhas da plataforma.',
                    ]}
                />
            ),
        },
        {
            id: 'disponibilidade',
            title: 'Disponibilidade do serviço',
            body: (
                <Bullets
                    items={[
                        'Trabalhamos para manter a plataforma disponível, mas ela pode passar por manutenções, atualizações e falhas de terceiros, como provedores de dados, de pagamento e de internet.',
                        'Ativos podem ficar indisponíveis para negociação quando não houver cotações recentes, fora do horário do mercado ou por decisão da plataforma.',
                        'Limites, prazos, retornos e ativos oferecidos podem mudar. As mudanças valem para novas operações e são exibidas na plataforma.',
                    ]}
                />
            ),
        },
        {
            id: 'condutas',
            title: 'Condutas proibidas',
            body: (
                <>
                    <p>É proibido, entre outras práticas:</p>
                    <Bullets
                        items={[
                            'tentar burlar controles, explorar falhas, atrasos de cotação ou erros da plataforma;',
                            'usar robôs, scripts ou qualquer automação abusiva, ou sobrecarregar os sistemas;',
                            'manter mais de uma conta, usar a conta ou os meios de pagamento de outra pessoa;',
                            'usar a plataforma para lavagem de dinheiro, financiamento de atividades ilícitas ou qualquer fraude;',
                            'copiar, modificar ou explorar comercialmente a plataforma ou seu conteúdo sem autorização.',
                        ]}
                    />
                    <p>Nesses casos, a conta pode ser suspensa ou encerrada, operações podem ser anuladas e valores podem ser retidos para apuração, sem prejuízo de comunicação às autoridades competentes.</p>
                </>
            ),
        },
        {
            id: 'encerramento',
            title: 'Encerramento da conta',
            body: (
                <Bullets
                    items={[
                        'Você pode fechar sua conta ou pedir a exclusão dos seus dados a qualquer momento, em Minha conta. Antes, é preciso esperar o fim das operações abertas e dos saques em andamento e sacar o saldo da conta real.',
                        'A conta fechada não permite novos acessos até ser reaberta pelo atendimento. Os registros financeiros são guardados pelo prazo exigido em lei, conforme a política de privacidade.',
                        'A plataforma pode suspender ou encerrar contas que descumpram estes termos ou a lei, ou por exigência de autoridade. Nesses casos, o saldo legítimo é devolvido ao titular, ressalvados valores retidos por ordem legal ou em apuração.',
                    ]}
                />
            ),
        },
        {
            id: 'responsabilidade',
            title: 'Responsabilidades',
            body: (
                <Bullets
                    items={[
                        'As decisões de operar, o valor, o ativo, a direção e o prazo são exclusivamente suas, assim como os resultados delas.',
                        'A plataforma não responde por perdas decorrentes de oscilações de mercado, de falhas da sua conexão ou do seu dispositivo, nem de acesso feito com a sua senha.',
                        'Nada nestes termos afasta os direitos garantidos pelo Código de Defesa do Consumidor e pela legislação aplicável.',
                    ]}
                />
            ),
        },
        {
            id: 'propriedade',
            title: 'Propriedade intelectual',
            body: (
                <p>
                    A marca {appName}, o layout, os textos, os gráficos e o software da plataforma são protegidos por lei. O uso da plataforma não transfere a você nenhum direito sobre eles. Os gráficos usam a biblioteca TradingView
                    Lightweight Charts, sob sua própria licença.
                </p>
            ),
        },
        {
            id: 'comunicacoes',
            title: 'Comunicações',
            body: (
                <p>
                    Avisos sobre depósitos, saques, segurança e mudanças nestes termos são exibidos na plataforma e podem ser enviados ao e-mail cadastrado. Mensagens de novidades e ofertas só são enviadas conforme as suas preferências, que
                    podem ser alteradas a qualquer momento em Minha conta.
                </p>
            ),
        },
        {
            id: 'alteracoes',
            title: 'Alterações destes termos',
            body: (
                <p>
                    Estes termos podem ser atualizados. Mudanças relevantes serão avisadas com antecedência pelos canais acima, e a data no topo desta página indica a versão em vigor. Se não concordar com a nova versão, você pode encerrar a
                    conta antes que ela passe a valer.
                </p>
            ),
        },
        {
            id: 'lei-e-foro',
            title: 'Lei aplicável e foro',
            body: <p>Estes termos são regidos pelas leis da República Federativa do Brasil. Fica eleito o foro do domicílio do usuário para resolver qualquer controvérsia, conforme o Código de Defesa do Consumidor.</p>,
        },
        {
            id: 'contato',
            title: 'Contato',
            body: <CompanyCard company={company} />,
        },
    ];

    return (
        <LegalDocument
            title="Termos de uso"
            summary={<p>As regras para usar a {appName}: quem pode abrir conta, como funcionam depósitos, saques, operações, bônus e torneios, o que não é permitido e como encerrar a conta.</p>}
            sections={sections}
        />
    );
}
