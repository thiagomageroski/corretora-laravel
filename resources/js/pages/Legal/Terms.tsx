import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { Bullets, Callout, CompanyCard, DocLink, LegalDocument, type LegalSection } from '@/components/legal/LegalDocument';
import { formatCents } from '@/lib/format';
import { useLocalized } from '@/lib/i18n';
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

function Lead({ children }: { children: string }) {
    return <strong className="text-text-1">{children}</strong>;
}

function SectionLink({ href, children }: { href: string; children: ReactNode }) {
    return (
        <a href={href} className="font-medium text-text-1 underline decoration-ink-600 underline-offset-2 hover:decoration-accent">
            {children}
        </a>
    );
}

export default function Terms({ trading, real, bonus, company }: { trading: TradingRules; real: RealLimits; bonus: BonusRules; company: LegalEntity }) {
    const { appName } = usePage<SharedProps>().props;
    const l = useLocalized();
    const operator = company.name ?? appName;
    const minDeposit = formatCents(real.min_deposit_cents);
    const minWithdrawal = formatCents(real.min_withdrawal_cents);
    const dailyLimit = formatCents(real.daily_withdrawal_limit_cents);
    const minStake = formatCents(trading.min_stake_cents);
    const maxStake = formatCents(trading.max_stake_cents);
    const rolloverExample = formatCents(bonus.rollover_multiplier * 40_000);

    const sections: LegalSection[] = [
        {
            id: 'aceitacao',
            title: l('Aceitação e definições', 'Acceptance and definitions', 'Aceptación y definiciones'),
            body: (
                <>
                    {l(
                        <p>
                            Estes termos regem o uso da plataforma {appName}, mantida por {operator}. Ao criar uma conta, você declara que leu, entendeu e concorda com eles, com a <DocLink href="/privacidade">política de privacidade</DocLink>
                            , com a <DocLink href="/cookies">política de cookies</DocLink>, com a <DocLink href="/riscos">divulgação de riscos</DocLink> e com a{' '}
                            <DocLink href="/pld">política de prevenção à lavagem de dinheiro</DocLink>, que fazem parte destes termos.
                        </p>,
                        <p>
                            These terms govern the use of the {appName} platform, run by {operator}. By creating an account, you declare that you have read, understood and agree to them, to the{' '}
                            <DocLink href="/privacidade">privacy policy</DocLink>, the <DocLink href="/cookies">cookie policy</DocLink>, the <DocLink href="/riscos">risk disclosure</DocLink> and the{' '}
                            <DocLink href="/pld">anti-money laundering policy</DocLink>, which are part of these terms.
                        </p>,
                        <p>
                            Estos términos rigen el uso de la plataforma {appName}, mantenida por {operator}. Al crear una cuenta, declaras que los leíste, entendiste y aceptas, junto con la{' '}
                            <DocLink href="/privacidade">política de privacidad</DocLink>, la <DocLink href="/cookies">política de cookies</DocLink>, la <DocLink href="/riscos">divulgación de riesgos</DocLink> y la{' '}
                            <DocLink href="/pld">política de prevención del lavado de dinero</DocLink>, que forman parte de estos términos.
                        </p>,
                    )}
                    <Bullets
                        items={l(
                            [
                                <>
                                    <Lead>Plataforma:</Lead> o site, o painel de negociação e os serviços oferecidos pela {appName}.
                                </>,
                                <>
                                    <Lead>Usuário ou você:</Lead> a pessoa física titular da conta.
                                </>,
                                <>
                                    <Lead>Operação:</Lead> a previsão, feita por você, de que o preço de um ativo terminará acima (CALL) ou abaixo (PUT) do preço de entrada ao fim do prazo escolhido.
                                </>,
                                <>
                                    <Lead>Conta demo e conta real:</Lead> a conta de treino, com saldo virtual, e a conta com dinheiro, formada pelos seus depósitos e resultados.
                                </>,
                            ],
                            [
                                <>
                                    <Lead>Platform:</Lead> the website, the trading panel and the services offered by {appName}.
                                </>,
                                <>
                                    <Lead>User or you:</Lead> the individual who holds the account.
                                </>,
                                <>
                                    <Lead>Trade:</Lead> your prediction that the price of an asset will end above (CALL) or below (PUT) the entry price at the end of the chosen expiry.
                                </>,
                                <>
                                    <Lead>Demo account and real account:</Lead> the practice account, with a virtual balance, and the account with money, made up of your deposits and results.
                                </>,
                            ],
                            [
                                <>
                                    <Lead>Plataforma:</Lead> el sitio, el panel de negociación y los servicios ofrecidos por {appName}.
                                </>,
                                <>
                                    <Lead>Usuario o tú:</Lead> la persona física titular de la cuenta.
                                </>,
                                <>
                                    <Lead>Operación:</Lead> tu predicción de que el precio de un activo terminará por encima (CALL) o por debajo (PUT) del precio de entrada al final del plazo elegido.
                                </>,
                                <>
                                    <Lead>Cuenta demo y cuenta real:</Lead> la cuenta de práctica, con saldo virtual, y la cuenta con dinero, formada por tus depósitos y resultados.
                                </>,
                            ],
                        )}
                    />
                    <p>
                        {l(
                            'Se você não concordar com algum ponto, não crie a conta ou encerre-a a qualquer momento.',
                            'If you disagree with any point, do not create the account, or close it at any time.',
                            'Si no estás de acuerdo con algún punto, no crees la cuenta o ciérrala en cualquier momento.',
                        )}
                    </p>
                </>
            ),
        },
        {
            id: 'elegibilidade',
            title: l('Elegibilidade e cadastro', 'Eligibility and registration', 'Elegibilidad y registro'),
            body: (
                <Bullets
                    items={l(
                        [
                            'O cadastro é gratuito e pessoal. Cada pessoa pode manter uma única conta, e a conta não pode ser cedida, vendida ou usada por terceiros.',
                            `A conta real é exclusiva para maiores de ${real.minimum_age} anos, plenamente capazes, e exige CPF válido. Um CPF só pode estar vinculado a uma conta.`,
                            'Os dados informados devem ser verdadeiros, completos e mantidos atualizados. Dados falsos ou de outra pessoa levam ao bloqueio da conta.',
                            'É sua responsabilidade verificar se a legislação do lugar onde você está permite operar este tipo de produto. A plataforma pode recusar ou encerrar cadastros de regiões onde o serviço não é permitido.',
                        ],
                        [
                            'Registration is free and personal. Each person may keep a single account, and the account cannot be transferred, sold or used by third parties.',
                            `The real account is only for people over ${real.minimum_age} with full legal capacity, and requires a valid CPF (Brazilian taxpayer ID). A CPF can only be linked to one account.`,
                            'The details you provide must be true, complete and kept up to date. False details or someone else’s details lead to the account being blocked.',
                            'It is your responsibility to check whether the law where you are allows trading this type of product. The platform may refuse or close registrations from regions where the service is not allowed.',
                        ],
                        [
                            'El registro es gratuito y personal. Cada persona puede mantener una sola cuenta, y la cuenta no puede cederse, venderse ni ser usada por terceros.',
                            `La cuenta real es exclusiva para mayores de ${real.minimum_age} años, con plena capacidad legal, y exige un CPF (número fiscal brasileño) válido. Un CPF solo puede estar vinculado a una cuenta.`,
                            'Los datos informados deben ser verdaderos, completos y mantenerse actualizados. Los datos falsos o de otra persona llevan al bloqueo de la cuenta.',
                            'Es tu responsabilidad verificar si la legislación del lugar donde estás permite operar este tipo de producto. La plataforma puede rechazar o cerrar registros de regiones donde el servicio no está permitido.',
                        ],
                    )}
                />
            ),
        },
        {
            id: 'seguranca',
            title: l('Segurança da conta', 'Account security', 'Seguridad de la cuenta'),
            body: (
                <Bullets
                    items={l(
                        [
                            'Você é responsável por manter sua senha em sigilo e por tudo o que for feito com o seu acesso. Use uma senha exclusiva para a plataforma.',
                            'Recomendamos ativar a verificação em duas etapas, disponível em Minha conta. Lá você também vê os dispositivos conectados e o histórico de acessos, e pode desconectar sessões.',
                            'Se suspeitar de acesso indevido, troque a senha imediatamente e fale com o atendimento. A plataforma nunca pede sua senha por e-mail, telefone ou mensagem.',
                        ],
                        [
                            'You are responsible for keeping your password secret and for everything done with your access. Use a password that is unique to the platform.',
                            'We recommend turning on two-step verification, available in My account. There you can also see connected devices and your sign-in history, and sign out sessions.',
                            'If you suspect unauthorized access, change your password right away and contact support. The platform never asks for your password by e-mail, phone or message.',
                        ],
                        [
                            'Eres responsable de mantener tu contraseña en secreto y de todo lo que se haga con tu acceso. Usa una contraseña exclusiva para la plataforma.',
                            'Recomendamos activar la verificación en dos pasos, disponible en Mi cuenta. Allí también ves los dispositivos conectados y el historial de accesos, y puedes cerrar sesiones.',
                            'Si sospechas de un acceso indebido, cambia la contraseña de inmediato y contacta con atención al cliente. La plataforma nunca pide tu contraseña por correo, teléfono o mensaje.',
                        ],
                    )}
                />
            ),
        },
        {
            id: 'contas',
            title: l('Conta demo e conta real', 'Demo account and real account', 'Cuenta demo y cuenta real'),
            body: (
                <Bullets
                    items={l(
                        [
                            'Toda conta recebe uma conta demo com saldo virtual, sem valor econômico. Ela pode ser reiniciada a qualquer momento e não pode ser sacada, transferida ou convertida em dinheiro.',
                            'A conta real tem saldo próprio, formado pelos seus depósitos e pelos resultados das suas operações. Os dois saldos nunca se misturam, e resultados obtidos na demo não garantem resultados na conta real.',
                            'O saldo da conta real não rende juros nem correção e não é um investimento. Ele existe para pagar operações e saques.',
                        ],
                        [
                            'Every account gets a demo account with a virtual balance that has no economic value. It can be reset at any time and cannot be withdrawn, transferred or converted into money.',
                            'The real account has its own balance, made up of your deposits and the results of your trades. The two balances never mix, and results on the demo do not guarantee results on the real account.',
                            'The real account balance earns no interest or inflation adjustment and is not an investment. It exists to pay for trades and withdrawals.',
                        ],
                        [
                            'Toda cuenta recibe una cuenta demo con saldo virtual, sin valor económico. Se puede reiniciar en cualquier momento y no se puede retirar, transferir ni convertir en dinero.',
                            'La cuenta real tiene saldo propio, formado por tus depósitos y por los resultados de tus operaciones. Los dos saldos nunca se mezclan, y los resultados obtenidos en la demo no garantizan resultados en la cuenta real.',
                            'El saldo de la cuenta real no genera intereses ni actualización y no es una inversión. Existe para pagar operaciones y retiros.',
                        ],
                    )}
                />
            ),
        },
        {
            id: 'depositos',
            title: l('Depósitos', 'Deposits', 'Depósitos'),
            body: (
                <Bullets
                    items={[
                        l(
                            `Depósitos são feitos por PIX, a partir de ${minDeposit}. O saldo só é creditado quando o provedor de pagamentos confirma o pagamento.`,
                            `Deposits are made by PIX, from ${minDeposit}. The balance is only credited when the payment provider confirms the payment.`,
                            `Los depósitos se hacen por PIX, a partir de ${minDeposit}. El saldo solo se acredita cuando el proveedor de pagos confirma el pago.`,
                        ),
                        l(
                            'Cada cobrança PIX tem validade. Pagamentos feitos depois do prazo, ou com valor diferente do cobrado ficam retidos para análise antes de qualquer crédito.',
                            'Each PIX charge has an expiry. Payments made after it, or for a different amount than charged, are held for review before any credit.',
                            'Cada cobro PIX tiene validez. Los pagos hechos después del plazo, o por un importe distinto del cobrado, quedan retenidos para análisis antes de cualquier crédito.',
                        ),
                        real.require_payer_match
                            ? l(
                                  'O pagamento deve sair de uma conta bancária no CPF do titular. Pagamentos feitos por outra pessoa não são creditados e ficam retidos para análise e devolução.',
                                  'The payment must come from a bank account under the holder’s CPF. Payments made by someone else are not credited and are held for review and return.',
                                  'El pago debe salir de una cuenta bancaria a nombre del CPF del titular. Los pagos hechos por otra persona no se acreditan y quedan retenidos para análisis y devolución.',
                              )
                            : l(
                                  'O pagamento deve sair de uma conta bancária no CPF do titular. Pagamentos feitos por outra pessoa podem ser retidos para análise.',
                                  'The payment must come from a bank account under the holder’s CPF. Payments made by someone else may be held for review.',
                                  'El pago debe salir de una cuenta bancaria a nombre del CPF del titular. Los pagos hechos por otra persona pueden quedar retenidos para análisis.',
                              ),
                        l(
                            'Em caso de estorno, devolução ou contestação de um depósito, o valor é retirado do saldo. Se o saldo não for suficiente, a conta real pode ser bloqueada até a regularização.',
                            'If a deposit is reversed, returned or disputed, the amount is taken from the balance. If the balance is not enough, the real account may be blocked until it is settled.',
                            'En caso de reversión, devolución o impugnación de un depósito, el importe se retira del saldo. Si el saldo no es suficiente, la cuenta real puede bloquearse hasta su regularización.',
                        ),
                        l(
                            <>
                                Cupons de bônus aplicados a um depósito seguem as regras de <SectionLink href="#bonus">Bônus e promoções</SectionLink>.
                            </>,
                            <>
                                Bonus coupons applied to a deposit follow the rules in <SectionLink href="#bonus">Bonuses and promotions</SectionLink>.
                            </>,
                            <>
                                Los cupones de bono aplicados a un depósito siguen las reglas de <SectionLink href="#bonus">Bonos y promociones</SectionLink>.
                            </>,
                        ),
                    ]}
                />
            ),
        },
        {
            id: 'saques',
            title: l('Saques', 'Withdrawals', 'Retiros'),
            body: (
                <Bullets
                    items={l(
                        [
                            `Saques são feitos por PIX para uma chave registrada no CPF do titular, a partir de ${minWithdrawal} e com limite de ${dailyLimit} por dia.`,
                            'O valor fica reservado no momento do pedido. Por segurança, o pedido passa por verificação antes do envio e só é considerado concluído quando a transferência é confirmada pela instituição de pagamento.',
                            'Saques recusados ou que falharem têm o valor devolvido ao saldo. A tarifa da transferência, quando houver, é informada antes da solicitação.',
                            'A plataforma pode pedir informações ou documentos adicionais antes de liberar um saque, conforme a política de prevenção à lavagem de dinheiro.',
                        ],
                        [
                            `Withdrawals are made by PIX to a key registered under the holder’s CPF, from ${minWithdrawal} and up to ${dailyLimit} per day.`,
                            'The amount is reserved when you make the request. For security, the request is checked before it is sent, and it is only considered complete when the payment institution confirms the transfer.',
                            'Declined or failed withdrawals have their amount returned to the balance. The transfer fee, if any, is shown before you make the request.',
                            'The platform may ask for additional information or documents before releasing a withdrawal, under the anti-money laundering policy.',
                        ],
                        [
                            `Los retiros se hacen por PIX a una clave registrada a nombre del CPF del titular, a partir de ${minWithdrawal} y con un límite de ${dailyLimit} por día.`,
                            'El importe queda reservado al hacer la solicitud. Por seguridad, la solicitud se verifica antes del envío y solo se considera completada cuando la institución de pago confirma la transferencia.',
                            'Los retiros rechazados o fallidos devuelven el importe al saldo. La comisión de la transferencia, si la hay, se informa antes de la solicitud.',
                            'La plataforma puede pedir información o documentos adicionales antes de liberar un retiro, según la política de prevención del lavado de dinero.',
                        ],
                    )}
                />
            ),
        },
        {
            id: 'operacoes',
            title: l('Operações', 'Trades', 'Operaciones'),
            body: (
                <>
                    <Bullets
                        items={l(
                            [
                                <>
                                    Cada operação vai de {minStake} a {maxStake}. O preço de entrada, o vencimento e o resultado são definidos pelo servidor a partir dos preços do provedor de dados, conforme as regras publicadas na{' '}
                                    <DocLink href="/riscos">divulgação de riscos</DocLink>.
                                </>,
                                'O retorno de cada ativo é mostrado antes da confirmação e fica fixado na operação aberta. Mudanças posteriores no retorno não afetam operações já abertas.',
                                'Uma operação aberta não pode ser cancelada. Operações encerradas e movimentações do extrato não podem ser alteradas.',
                                `Se não houver preço de referência até ${trading.settlement_grace_seconds} segundos depois do vencimento, a operação é anulada e o valor volta ao saldo.`,
                                'Erros evidentes de preço, causados por falha do provedor de dados ou da plataforma, podem levar à anulação da operação afetada, com devolução do valor investido.',
                            ],
                            [
                                <>
                                    Each trade ranges from {minStake} to {maxStake}. The entry price, expiry and result are set by the server from the data provider’s prices, under the rules published in the{' '}
                                    <DocLink href="/riscos">risk disclosure</DocLink>.
                                </>,
                                'The return for each asset is shown before you confirm and is locked into the open trade. Later changes to the return do not affect trades already open.',
                                'An open trade cannot be canceled. Closed trades and statement entries cannot be changed.',
                                `If there is no reference price within ${trading.settlement_grace_seconds} seconds after expiry, the trade is voided and the amount goes back to the balance.`,
                                'Obvious price errors, caused by a failure of the data provider or the platform, may lead to the affected trade being voided, with the amount invested returned.',
                            ],
                            [
                                <>
                                    Cada operación va de {minStake} a {maxStake}. El precio de entrada, el vencimiento y el resultado los define el servidor a partir de los precios del proveedor de datos, según las reglas publicadas en la{' '}
                                    <DocLink href="/riscos">divulgación de riesgos</DocLink>.
                                </>,
                                'El retorno de cada activo se muestra antes de la confirmación y queda fijado en la operación abierta. Los cambios posteriores en el retorno no afectan a las operaciones ya abiertas.',
                                'Una operación abierta no se puede cancelar. Las operaciones cerradas y los movimientos del extracto no se pueden modificar.',
                                `Si no hay precio de referencia hasta ${trading.settlement_grace_seconds} segundos después del vencimiento, la operación se anula y el importe vuelve al saldo.`,
                                'Los errores evidentes de precio, causados por un fallo del proveedor de datos o de la plataforma, pueden llevar a la anulación de la operación afectada, con devolución del importe invertido.',
                            ],
                        )}
                    />
                    <Callout tone="risk">
                        {l(
                            'Opções binárias são produtos de alto risco. Você pode perder todo o valor investido em cada operação. A plataforma não presta consultoria nem recomendação de investimento.',
                            'Binary options are high-risk products. You can lose the whole amount invested in each trade. The platform does not provide investment advice or recommendations.',
                            'Las opciones binarias son productos de alto riesgo. Puedes perder todo el importe invertido en cada operación. La plataforma no presta asesoría ni recomendaciones de inversión.',
                        )}
                    </Callout>
                </>
            ),
        },
        {
            id: 'bonus',
            title: l('Bônus e promoções', 'Bonuses and promotions', 'Bonos y promociones'),
            body: (
                <>
                    <p>
                        {l(
                            `A ${operator} pode oferecer cupons que dão um bônus sobre depósitos na conta real. Ao usar um cupom, você aceita estas regras.`,
                            `${operator} may offer coupons that give a bonus on real-account deposits. By using a coupon, you accept these rules.`,
                            `${operator} puede ofrecer cupones que dan un bono sobre los depósitos en la cuenta real. Al usar un cupón, aceptas estas reglas.`,
                        )}
                    </p>
                    <Bullets
                        items={l(
                            [
                                'Cupons: cada cupom mostra o percentual do bônus, o valor máximo, o depósito mínimo e a validade. Alguns são pessoais e intransferíveis, como o de boas-vindas, entregue no cadastro, e os que a plataforma concede conforme a atividade da conta, a seu critério. Os critérios de concessão podem mudar a qualquer momento.',
                                `Validade: o cupom de boas-vindas vale por ${bonus.coupon_days} dias a partir do cadastro, e os demais cupons pessoais pelo prazo indicado em cada um. Vale a validade no momento em que a cobrança PIX é gerada.`,
                                'Uso: cada cupom pode ser usado uma única vez por cliente e um cupom por depósito. Depois de usado, ele fica no histórico e não pode ser usado de novo. Enquanto uma cobrança PIX com o cupom aguarda pagamento, ele fica reservado para ela.',
                                'Crédito: o bônus é creditado somente quando o depósito é confirmado pelo provedor de pagamentos e desde que o valor pago atinja o depósito mínimo do cupom. Mais de um bônus pode estar em andamento ao mesmo tempo.',
                                'Saldo de bônus: o bônus fica em um saldo separado do seu dinheiro real, dentro da conta real. Nas operações, o dinheiro real é usado primeiro e o saldo de bônus depois. O que uma operação usou do bônus volta para o saldo de bônus quando ela se encerra, com o resultado da operação. O saldo de bônus não pode ser sacado, transferido nem usado para pagar inscrições de torneios.',
                                `Volume para liberar (roll-over): para liberar o bônus, é preciso operar ${bonus.rollover_multiplier} vezes o valor do depósito mais o valor do bônus. Exemplo: um depósito de R$ 200,00 com bônus de R$ 200,00 exige ${rolloverExample} em operações. Contam apenas operações na conta real encerradas com ganho ou perda; operações empatadas, anuladas ou na conta demo não contam. Com mais de um bônus em andamento, o volume é contado primeiro para o mais antigo. O multiplicador vigente é informado em cada cupom, e cada bônus mantém o volume exigido no momento em que foi creditado.`,
                                'Liberação: ao atingir o volume, e depois que todas as operações que usam aquele bônus se encerrarem, o saldo de bônus vira dinheiro real, limitado ao valor do bônus recebido. O que passar desse limite é retirado. Se o saldo de bônus chegar a zero antes, o bônus se encerra sem valor a liberar.',
                                'Seu dinheiro real continua disponível para saque a qualquer momento, sem depender do volume do bônus.',
                                'Cancelamento: você pode cancelar um bônus em andamento a qualquer momento, na área de promoções. O saldo de bônus é retirado, assim como o que voltaria ao bônus de operações ainda abertas, e seu dinheiro real permanece.',
                                'Estorno: se o depósito que gerou o bônus for estornado, devolvido ou contestado, o bônus é retirado.',
                                'Abuso: a plataforma pode recusar, cancelar ou retirar bônus, e o que dele resultou, em caso de fraude ou abuso, como manter mais de uma conta, combinar operações em direções opostas para cumprir o volume sem risco, agir em conjunto com outros clientes ou explorar falhas da plataforma. Nesses casos valem também as regras de condutas proibidas.',
                                'Alterações: promoções e cupons podem ser alterados, suspensos ou encerrados pela plataforma. Bônus já creditados mantêm as condições com que foram concedidos.',
                            ],
                            [
                                'Coupons: each coupon shows the bonus percentage, the maximum amount, the minimum deposit and the expiry. Some are personal and non-transferable, such as the welcome coupon, given at registration, and those the platform grants based on account activity, at its discretion. The criteria for granting them may change at any time.',
                                `Expiry: the welcome coupon is valid for ${bonus.coupon_days} days from registration, and other personal coupons for the period shown on each one. The expiry that counts is the one in force when the PIX charge is created.`,
                                'Use: each coupon can be used only once per customer, and one coupon per deposit. Once used, it stays in the history and cannot be used again. While a PIX charge with the coupon is awaiting payment, the coupon is reserved for it.',
                                'Credit: the bonus is only credited when the payment provider confirms the deposit and as long as the amount paid reaches the coupon’s minimum deposit. More than one bonus can be in progress at the same time.',
                                'Bonus balance: the bonus sits in a balance separate from your real money, inside the real account. In trades, real money is used first and the bonus balance afterwards. Whatever a trade used from the bonus returns to the bonus balance when the trade closes, together with its result. The bonus balance cannot be withdrawn, transferred or used to pay tournament entry fees.',
                                `Volume to release (roll-over): to release the bonus, you must trade ${bonus.rollover_multiplier} times the deposit amount plus the bonus amount. Example: a deposit of R$ 200,00 with a bonus of R$ 200,00 requires ${rolloverExample} in trades. Only real-account trades closed with a win or a loss count; tied, voided or demo-account trades do not. With more than one bonus in progress, volume counts first toward the oldest. The current multiplier is shown on each coupon, and each bonus keeps the volume required when it was credited.`,
                                'Release: once the volume is reached, and after all trades using that bonus have closed, the bonus balance becomes real money, up to the amount of the bonus received. Anything above that limit is removed. If the bonus balance reaches zero first, the bonus ends with nothing to release.',
                                'Your real money remains available for withdrawal at any time, regardless of the bonus volume.',
                                'Cancellation: you can cancel a bonus in progress at any time in the promotions area. The bonus balance is removed, along with what would return to the bonus from trades still open, and your real money stays.',
                                'Reversal: if the deposit that generated the bonus is reversed, returned or disputed, the bonus is removed.',
                                'Abuse: the platform may refuse, cancel or remove bonuses, and whatever resulted from them, in case of fraud or abuse, such as keeping more than one account, combining trades in opposite directions to meet the volume risk-free, acting together with other customers or exploiting platform flaws. In these cases the rules on prohibited conduct also apply.',
                                'Changes: promotions and coupons may be changed, suspended or ended by the platform. Bonuses already credited keep the conditions under which they were granted.',
                            ],
                            [
                                'Cupones: cada cupón muestra el porcentaje del bono, el importe máximo, el depósito mínimo y la validez. Algunos son personales e intransferibles, como el de bienvenida, entregado en el registro, y los que la plataforma concede según la actividad de la cuenta, a su criterio. Los criterios de concesión pueden cambiar en cualquier momento.',
                                `Validez: el cupón de bienvenida vale ${bonus.coupon_days} días desde el registro, y los demás cupones personales durante el plazo indicado en cada uno. Vale la validez vigente en el momento en que se genera el cobro PIX.`,
                                'Uso: cada cupón puede usarse una sola vez por cliente y un cupón por depósito. Después de usado, queda en el historial y no puede usarse de nuevo. Mientras un cobro PIX con el cupón espera el pago, el cupón queda reservado para él.',
                                'Crédito: el bono se acredita solo cuando el proveedor de pagos confirma el depósito y siempre que el importe pagado alcance el depósito mínimo del cupón. Puede haber más de un bono en curso al mismo tiempo.',
                                'Saldo de bono: el bono queda en un saldo separado de tu dinero real, dentro de la cuenta real. En las operaciones se usa primero el dinero real y después el saldo de bono. Lo que una operación usó del bono vuelve al saldo de bono cuando se cierra, con el resultado de la operación. El saldo de bono no se puede retirar, transferir ni usar para pagar inscripciones de torneos.',
                                `Volumen para liberar (roll-over): para liberar el bono, hay que operar ${bonus.rollover_multiplier} veces el importe del depósito más el importe del bono. Ejemplo: un depósito de R$ 200,00 con un bono de R$ 200,00 exige ${rolloverExample} en operaciones. Solo cuentan las operaciones en la cuenta real cerradas con ganancia o pérdida; las empatadas, anuladas o en la cuenta demo no cuentan. Con más de un bono en curso, el volumen se cuenta primero para el más antiguo. El multiplicador vigente se informa en cada cupón, y cada bono mantiene el volumen exigido en el momento en que se acreditó.`,
                                'Liberación: al alcanzar el volumen, y después de que se cierren todas las operaciones que usan ese bono, el saldo de bono se convierte en dinero real, limitado al importe del bono recibido. Lo que supere ese límite se retira. Si el saldo de bono llega a cero antes, el bono termina sin importe a liberar.',
                                'Tu dinero real sigue disponible para retirar en cualquier momento, sin depender del volumen del bono.',
                                'Cancelación: puedes cancelar un bono en curso en cualquier momento, en el área de promociones. Se retira el saldo de bono, así como lo que volvería al bono de operaciones aún abiertas, y tu dinero real permanece.',
                                'Reversión: si el depósito que generó el bono se revierte, se devuelve o se impugna, el bono se retira.',
                                'Abuso: la plataforma puede rechazar, cancelar o retirar bonos, y lo que resultó de ellos, en caso de fraude o abuso, como mantener más de una cuenta, combinar operaciones en direcciones opuestas para cumplir el volumen sin riesgo, actuar en conjunto con otros clientes o explotar fallos de la plataforma. En esos casos también se aplican las reglas de conductas prohibidas.',
                                'Cambios: las promociones y los cupones pueden ser modificados, suspendidos o terminados por la plataforma. Los bonos ya acreditados mantienen las condiciones con las que se concedieron.',
                            ],
                        )}
                    />
                    <Callout tone="risk">
                        {l(
                            'O bônus não reduz o risco das operações. Você pode perder o dinheiro real depositado e todo o saldo de bônus.',
                            'The bonus does not reduce the risk of trading. You can lose the real money deposited and the entire bonus balance.',
                            'El bono no reduce el riesgo de las operaciones. Puedes perder el dinero real depositado y todo el saldo de bono.',
                        )}
                    </Callout>
                </>
            ),
        },
        {
            id: 'torneios',
            title: l('Torneios', 'Tournaments', 'Torneos'),
            body: (
                <Bullets
                    items={l(
                        [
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
                        ],
                        [
                            'Each tournament’s page shows the period, the entry fee (if any), the minimum balance required to take part (if any), the participant limit (if any), the total prize pool and how prizes are split by ranking.',
                            'Each customer can register only once per tournament. Registration stays open until the tournament ends; those who join later have less time to trade. To take part you need an active real account. When the tournament requires a minimum balance, the real account must have at least that amount in available real money at the time of registration; the bonus balance does not count. The minimum balance is only checked, not debited or blocked.',
                            'The entry fee is debited from the real account’s available real money at the time of registration; the bonus balance cannot be used. Registration cannot be undone and the fee is not refunded, unless the tournament is canceled.',
                            'The tournament is played on the real account, with your own balance: there is no separate tournament balance. All real-money trades opened after you register and before the tournament ends count. They are normal real-account trades: the win or loss of each one stays in your account, the same rules as other trades apply, and they count toward the bonus volume. Demo-account trades do not count.',
                            'Ranking is by the net profit of these trades: total winnings minus total amounts lost. Tied trades count as a trade made, with a zero result; voided trades do not count. During the tournament, the ranking only considers trades already closed. The final result is calculated after the tournament ends, once all trades that count have closed. In case of a tie, whoever registered first ranks higher.',
                            'Only those who made at least one trade in the tournament receive a prize. If a prize-winning position belongs to someone who did not trade, the prize goes to the next position held by someone who traded.',
                            'Prizes are paid by the platform in real money, into the winners’ real accounts, when the result is calculated, and can be withdrawn under the withdrawal rules.',
                            'After the first registration, the fee and the start time do not change. The prize pool and the end time may be adjusted by the platform, and the updated conditions are shown on the tournament’s page.',
                            'The platform may cancel a tournament before the result is calculated; in that case, all entry fees are refunded and there are no prizes.',
                            'The platform may disqualify participants and withhold prizes in case of fraud or abuse, such as keeping more than one account, acting together with other participants or exploiting platform flaws.',
                        ],
                        [
                            'La página de cada torneo informa el período, la cuota de inscripción (si la hay), el saldo mínimo exigido para participar (si lo hay), el límite de participantes (si lo hay), el premio total y el reparto de premios por posición.',
                            'Cada cliente puede inscribirse una sola vez en cada torneo. Las inscripciones están abiertas hasta el final del torneo; quien entra después tiene menos tiempo para operar. Para participar hay que tener una cuenta real activa. Cuando el torneo exige un saldo mínimo, la cuenta real debe tener al menos ese importe en dinero real disponible en el momento de la inscripción; el saldo de bono no cuenta. El saldo mínimo solo se verifica, no se debita ni queda bloqueado.',
                            'La cuota de inscripción se debita del dinero real disponible de la cuenta real en el momento de la inscripción; no se puede usar el saldo de bono. La inscripción no se puede deshacer y la cuota no se devuelve, salvo si el torneo se cancela.',
                            'El torneo se disputa en la cuenta real, con tu propio saldo: no existe un saldo de torneo separado. Cuentan todas las operaciones con dinero real abiertas después de tu inscripción y antes del final del torneo. Son operaciones normales de la cuenta real: la ganancia o la pérdida de cada una queda en tu cuenta, se aplican las mismas reglas que a las demás operaciones y cuentan para el volumen del bono. Las operaciones en la cuenta demo no cuentan.',
                            'La clasificación se hace por el beneficio neto de esas operaciones: la suma de las ganancias menos la suma de los importes perdidos. Las operaciones empatadas cuentan como operación hecha, con resultado cero; las anuladas no cuentan. Durante el torneo, la clasificación considera solo las operaciones ya cerradas. El resultado final se calcula después del final del torneo, cuando todas las operaciones que cuentan estén cerradas. En caso de empate, queda por delante quien se inscribió primero.',
                            'Solo recibe premio quien hizo al menos una operación en el torneo. Si una posición premiada es de alguien que no operó, el premio pasa a la siguiente posición de quien operó.',
                            'Los premios los paga la plataforma en dinero real, en la cuenta real de los premiados, cuando se calcula el resultado, y se pueden retirar según las reglas de retiro.',
                            'Después de la primera inscripción, la cuota y la hora de inicio no cambian. El premio y la hora de finalización pueden ser ajustados por la plataforma, y las condiciones actualizadas quedan en la página del torneo.',
                            'La plataforma puede cancelar un torneo antes del cálculo del resultado; en ese caso, se devuelven todas las cuotas de inscripción y no hay premios.',
                            'La plataforma puede descalificar participantes y retener premios en caso de fraude o abuso, como mantener más de una cuenta, actuar en conjunto con otros participantes o explotar fallos de la plataforma.',
                        ],
                    )}
                />
            ),
        },
        {
            id: 'disponibilidade',
            title: l('Disponibilidade do serviço', 'Service availability', 'Disponibilidad del servicio'),
            body: (
                <Bullets
                    items={l(
                        [
                            'Trabalhamos para manter a plataforma disponível, mas ela pode passar por manutenções, atualizações e falhas de terceiros, como provedores de dados, de pagamento e de internet.',
                            'Ativos podem ficar indisponíveis para negociação quando não houver cotações recentes, fora do horário do mercado ou por decisão da plataforma.',
                            'Limites, prazos, retornos e ativos oferecidos podem mudar. As mudanças valem para novas operações e são exibidas na plataforma.',
                        ],
                        [
                            'We work to keep the platform available, but it may go through maintenance, updates and third-party failures, such as data, payment and internet providers.',
                            'Assets may become unavailable for trading when there are no recent quotes, outside market hours or by decision of the platform.',
                            'Limits, expiries, returns and the assets offered may change. Changes apply to new trades and are shown on the platform.',
                        ],
                        [
                            'Trabajamos para mantener la plataforma disponible, pero puede pasar por mantenimientos, actualizaciones y fallos de terceros, como proveedores de datos, de pago y de internet.',
                            'Los activos pueden quedar no disponibles para negociar cuando no haya cotizaciones recientes, fuera del horario de mercado o por decisión de la plataforma.',
                            'Los límites, plazos, retornos y activos ofrecidos pueden cambiar. Los cambios se aplican a nuevas operaciones y se muestran en la plataforma.',
                        ],
                    )}
                />
            ),
        },
        {
            id: 'condutas',
            title: l('Condutas proibidas', 'Prohibited conduct', 'Conductas prohibidas'),
            body: (
                <>
                    <p>{l('É proibido, entre outras práticas:', 'The following, among other practices, are prohibited:', 'Está prohibido, entre otras prácticas:')}</p>
                    <Bullets
                        items={l(
                            [
                                'tentar burlar controles, explorar falhas, atrasos de cotação ou erros da plataforma;',
                                'usar robôs, scripts ou qualquer automação abusiva, ou sobrecarregar os sistemas;',
                                'manter mais de uma conta, usar a conta ou os meios de pagamento de outra pessoa;',
                                'usar a plataforma para lavagem de dinheiro, financiamento de atividades ilícitas ou qualquer fraude;',
                                'copiar, modificar ou explorar comercialmente a plataforma ou seu conteúdo sem autorização.',
                            ],
                            [
                                'trying to bypass controls, or exploit flaws, quote delays or platform errors;',
                                'using bots, scripts or any abusive automation, or overloading the systems;',
                                'keeping more than one account, or using someone else’s account or payment methods;',
                                'using the platform for money laundering, financing unlawful activities or any fraud;',
                                'copying, modifying or commercially exploiting the platform or its content without authorization.',
                            ],
                            [
                                'intentar burlar controles, explotar fallos, retrasos de cotización o errores de la plataforma;',
                                'usar robots, scripts o cualquier automatización abusiva, o sobrecargar los sistemas;',
                                'mantener más de una cuenta, usar la cuenta o los medios de pago de otra persona;',
                                'usar la plataforma para lavado de dinero, financiación de actividades ilícitas o cualquier fraude;',
                                'copiar, modificar o explotar comercialmente la plataforma o su contenido sin autorización.',
                            ],
                        )}
                    />
                    <p>
                        {l(
                            'Nesses casos, a conta pode ser suspensa ou encerrada, operações podem ser anuladas e valores podem ser retidos para apuração, sem prejuízo de comunicação às autoridades competentes.',
                            'In these cases, the account may be suspended or closed, trades may be voided and funds may be held for investigation, without prejudice to reporting to the competent authorities.',
                            'En esos casos, la cuenta puede ser suspendida o cerrada, las operaciones pueden anularse y los importes pueden retenerse para investigación, sin perjuicio de la comunicación a las autoridades competentes.',
                        )}
                    </p>
                </>
            ),
        },
        {
            id: 'encerramento',
            title: l('Encerramento da conta', 'Closing the account', 'Cierre de la cuenta'),
            body: (
                <Bullets
                    items={l(
                        [
                            'Você pode fechar sua conta ou pedir a exclusão dos seus dados a qualquer momento, em Minha conta. Antes, é preciso esperar o fim das operações abertas e dos saques em andamento e sacar o saldo da conta real.',
                            'A conta fechada não permite novos acessos até ser reaberta pelo atendimento. Os registros financeiros são guardados pelo prazo exigido em lei, conforme a política de privacidade.',
                            'A plataforma pode suspender ou encerrar contas que descumpram estes termos ou a lei, ou por exigência de autoridade. Nesses casos, o saldo legítimo é devolvido ao titular, ressalvados valores retidos por ordem legal ou em apuração.',
                        ],
                        [
                            'You can close your account or ask for your data to be deleted at any time in My account. Before that, you must wait for open trades and pending withdrawals to finish and withdraw the real account balance.',
                            'A closed account cannot be signed into until support reopens it. Financial records are kept for the period required by law, as described in the privacy policy.',
                            'The platform may suspend or close accounts that breach these terms or the law, or when required by an authority. In these cases, the legitimate balance is returned to the holder, except for amounts held by legal order or under investigation.',
                        ],
                        [
                            'Puedes cerrar tu cuenta o pedir la eliminación de tus datos en cualquier momento, en Mi cuenta. Antes, hay que esperar el final de las operaciones abiertas y de los retiros en curso y retirar el saldo de la cuenta real.',
                            'La cuenta cerrada no permite nuevos accesos hasta que atención al cliente la reabra. Los registros financieros se guardan durante el plazo exigido por ley, según la política de privacidad.',
                            'La plataforma puede suspender o cerrar cuentas que incumplan estos términos o la ley, o por exigencia de una autoridad. En esos casos, el saldo legítimo se devuelve al titular, salvo los importes retenidos por orden legal o en investigación.',
                        ],
                    )}
                />
            ),
        },
        {
            id: 'responsabilidade',
            title: l('Responsabilidades', 'Responsibilities', 'Responsabilidades'),
            body: (
                <Bullets
                    items={l(
                        [
                            'As decisões de operar, o valor, o ativo, a direção e o prazo são exclusivamente suas, assim como os resultados delas.',
                            'A plataforma não responde por perdas decorrentes de oscilações de mercado, de falhas da sua conexão ou do seu dispositivo, nem de acesso feito com a sua senha.',
                            'Nada nestes termos afasta os direitos garantidos pelo Código de Defesa do Consumidor e pela legislação aplicável.',
                        ],
                        [
                            'The decisions to trade, the amount, the asset, the direction and the expiry are yours alone, as are their results.',
                            'The platform is not liable for losses resulting from market fluctuations, failures of your connection or device, or access made with your password.',
                            'Nothing in these terms overrides the rights guaranteed by Brazil’s Consumer Protection Code and applicable law.',
                        ],
                        [
                            'Las decisiones de operar, el importe, el activo, la dirección y el plazo son exclusivamente tuyas, así como sus resultados.',
                            'La plataforma no responde por pérdidas derivadas de oscilaciones del mercado, de fallos de tu conexión o de tu dispositivo, ni de accesos hechos con tu contraseña.',
                            'Nada en estos términos excluye los derechos garantizados por el Código de Defensa del Consumidor de Brasil y la legislación aplicable.',
                        ],
                    )}
                />
            ),
        },
        {
            id: 'propriedade',
            title: l('Propriedade intelectual', 'Intellectual property', 'Propiedad intelectual'),
            body: (
                <p>
                    {l(
                        `A marca ${appName}, o layout, os textos, os gráficos e o software da plataforma são protegidos por lei. O uso da plataforma não transfere a você nenhum direito sobre eles. Os gráficos usam a biblioteca TradingView Lightweight Charts, sob sua própria licença.`,
                        `The ${appName} brand, layout, texts, charts and software of the platform are protected by law. Using the platform does not transfer any rights over them to you. The charts use the TradingView Lightweight Charts library, under its own license.`,
                        `La marca ${appName}, el diseño, los textos, los gráficos y el software de la plataforma están protegidos por ley. El uso de la plataforma no te transfiere ningún derecho sobre ellos. Los gráficos usan la biblioteca TradingView Lightweight Charts, bajo su propia licencia.`,
                    )}
                </p>
            ),
        },
        {
            id: 'comunicacoes',
            title: l('Comunicações', 'Communications', 'Comunicaciones'),
            body: (
                <p>
                    {l(
                        'Avisos sobre depósitos, saques, segurança e mudanças nestes termos são exibidos na plataforma e podem ser enviados ao e-mail cadastrado. Mensagens de novidades e ofertas só são enviadas conforme as suas preferências, que podem ser alteradas a qualquer momento em Minha conta.',
                        'Notices about deposits, withdrawals, security and changes to these terms are shown on the platform and may be sent to your registered e-mail. News and offers are only sent according to your preferences, which you can change at any time in My account.',
                        'Los avisos sobre depósitos, retiros, seguridad y cambios en estos términos se muestran en la plataforma y pueden enviarse al correo registrado. Los mensajes de novedades y ofertas solo se envían según tus preferencias, que puedes cambiar en cualquier momento en Mi cuenta.',
                    )}
                </p>
            ),
        },
        {
            id: 'alteracoes',
            title: l('Alterações destes termos', 'Changes to these terms', 'Cambios en estos términos'),
            body: (
                <p>
                    {l(
                        'Estes termos podem ser atualizados. Mudanças relevantes serão avisadas com antecedência pelos canais acima, e a data no topo desta página indica a versão em vigor. Se não concordar com a nova versão, você pode encerrar a conta antes que ela passe a valer.',
                        'These terms may be updated. Relevant changes will be announced in advance through the channels above, and the date at the top of this page shows the version in force. If you do not agree with the new version, you can close the account before it takes effect.',
                        'Estos términos pueden actualizarse. Los cambios relevantes se avisarán con antelación por los canales anteriores, y la fecha de arriba de esta página indica la versión vigente. Si no estás de acuerdo con la nueva versión, puedes cerrar la cuenta antes de que entre en vigor.',
                    )}
                </p>
            ),
        },
        {
            id: 'lei-e-foro',
            title: l('Lei aplicável e foro', 'Governing law and jurisdiction', 'Ley aplicable y jurisdicción'),
            body: (
                <p>
                    {l(
                        'Estes termos são regidos pelas leis da República Federativa do Brasil. Fica eleito o foro do domicílio do usuário para resolver qualquer controvérsia, conforme o Código de Defesa do Consumidor.',
                        'These terms are governed by the laws of the Federative Republic of Brazil. The courts of the user’s place of residence are chosen to settle any dispute, under the Consumer Protection Code.',
                        'Estos términos se rigen por las leyes de la República Federativa de Brasil. Se elige la jurisdicción del domicilio del usuario para resolver cualquier controversia, conforme al Código de Defensa del Consumidor.',
                    )}
                </p>
            ),
        },
        {
            id: 'contato',
            title: l('Contato', 'Contact', 'Contacto'),
            body: <CompanyCard company={company} />,
        },
    ];

    return (
        <LegalDocument
            title={l('Termos de uso', 'Terms of use', 'Términos de uso')}
            summary={
                <p>
                    {l(
                        `As regras para usar a ${appName}: quem pode abrir conta, como funcionam depósitos, saques, operações, bônus e torneios, o que não é permitido e como encerrar a conta.`,
                        `The rules for using ${appName}: who can open an account, how deposits, withdrawals, trades, bonuses and tournaments work, what is not allowed and how to close the account.`,
                        `Las reglas para usar ${appName}: quién puede abrir una cuenta, cómo funcionan los depósitos, retiros, operaciones, bonos y torneos, qué no está permitido y cómo cerrar la cuenta.`,
                    )}
                </p>
            }
            sections={sections}
        />
    );
}
