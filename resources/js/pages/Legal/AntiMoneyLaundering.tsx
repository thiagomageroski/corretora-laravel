import { usePage } from '@inertiajs/react';
import { Bullets, Callout, CompanyCard, DocLink, LegalDocument, type LegalSection } from '@/components/legal/LegalDocument';
import { formatCents } from '@/lib/format';
import { useLocalized } from '@/lib/i18n';
import type { LegalEntity } from '@/lib/legal';
import type { SharedProps } from '@/lib/types';

type RealLimits = { minimum_age: number; min_deposit_cents: number; min_withdrawal_cents: number; daily_withdrawal_limit_cents: number; require_payer_match: boolean };

export default function AntiMoneyLaundering({ real, company }: { real: RealLimits; company: LegalEntity }) {
    const { appName } = usePage<SharedProps>().props;
    const l = useLocalized();
    const minDeposit = formatCents(real.min_deposit_cents);
    const minWithdrawal = formatCents(real.min_withdrawal_cents);
    const dailyLimit = formatCents(real.daily_withdrawal_limit_cents);

    const sections: LegalSection[] = [
        {
            id: 'compromisso',
            title: l('Nosso compromisso', 'Our commitment', 'Nuestro compromiso'),
            body: (
                <p>
                    {l(
                        `A ${appName} não tolera o uso da plataforma para lavagem de dinheiro, financiamento do terrorismo, fraude ou qualquer atividade ilícita. Esta política descreve os controles adotados, inspirados na Lei nº 9.613/1998, e o que esperamos de cada usuário.`,
                        `${appName} does not tolerate the use of the platform for money laundering, terrorist financing, fraud or any unlawful activity. This policy describes the controls in place, based on Brazilian Law No. 9,613/1998, and what we expect from each user.`,
                        `${appName} no tolera el uso de la plataforma para lavado de dinero, financiación del terrorismo, fraude ni ninguna actividad ilícita. Esta política describe los controles adoptados, inspirados en la Ley brasileña n.º 9.613/1998, y lo que esperamos de cada usuario.`,
                    )}
                </p>
            ),
        },
        {
            id: 'identificacao',
            title: l('Conheça seu cliente (KYC)', 'Know your customer (KYC)', 'Conozca a su cliente (KYC)'),
            body: (
                <Bullets
                    items={l(
                        [
                            `Para depositar é preciso ter mais de ${real.minimum_age} anos e informar nome completo, CPF válido e celular. O CPF informado no primeiro depósito fica vinculado à conta.`,
                            'Cada CPF pode estar vinculado a uma única conta. Tentativas de usar dados de outra pessoa ou de manter várias contas levam ao bloqueio.',
                            'Podemos pedir, a qualquer momento, documentos que comprovem identidade, endereço ou a origem dos recursos, e suspender a conta real até o envio.',
                        ],
                        [
                            `To deposit you must be over ${real.minimum_age} and provide your full name, a valid CPF (Brazilian taxpayer ID) and a mobile number. The CPF given on the first deposit is linked to the account.`,
                            'Each CPF can be linked to a single account. Attempts to use someone else’s details or to keep several accounts lead to blocking.',
                            'We may at any time ask for documents proving identity, address or the source of funds, and suspend the real account until they are sent.',
                        ],
                        [
                            `Para depositar debes tener más de ${real.minimum_age} años e informar nombre completo, un CPF (número fiscal brasileño) válido y celular. El CPF informado en el primer depósito queda vinculado a la cuenta.`,
                            'Cada CPF puede estar vinculado a una sola cuenta. Los intentos de usar datos de otra persona o de mantener varias cuentas llevan al bloqueo.',
                            'Podemos pedir en cualquier momento documentos que acrediten identidad, domicilio o el origen de los fondos, y suspender la cuenta real hasta que se envíen.',
                        ],
                    )}
                />
            ),
        },
        {
            id: 'titularidade',
            title: l('Titularidade dos pagamentos', 'Payment ownership', 'Titularidad de los pagos'),
            body: (
                <Bullets
                    items={[
                        real.require_payer_match
                            ? l(
                                  'Depósitos devem ser pagos a partir de uma conta no CPF do titular. Pagamentos de outra pessoa não são creditados: ficam retidos para análise e devolução à origem.',
                                  'Deposits must be paid from an account under the holder’s CPF. Payments from someone else are not credited: they are held for review and returned to the sender.',
                                  'Los depósitos deben pagarse desde una cuenta a nombre del CPF del titular. Los pagos de otra persona no se acreditan: quedan retenidos para análisis y devolución al origen.',
                              )
                            : l(
                                  'Depósitos devem ser pagos a partir de uma conta no CPF do titular. Pagamentos de outra pessoa podem ser retidos para análise.',
                                  'Deposits must be paid from an account under the holder’s CPF. Payments from someone else may be held for review.',
                                  'Los depósitos deben pagarse desde una cuenta a nombre del CPF del titular. Los pagos de otra persona pueden quedar retenidos para análisis.',
                              ),
                        l(
                            'Saques só são enviados a chaves PIX registradas no CPF do titular. Não fazemos pagamentos a terceiros.',
                            'Withdrawals are only sent to PIX keys registered under the holder’s CPF. We do not make payments to third parties.',
                            'Los retiros solo se envían a claves PIX registradas a nombre del CPF del titular. No hacemos pagos a terceros.',
                        ),
                        l(
                            'Pagamentos fora do prazo da cobrança ou com valor diferente do cobrado também ficam retidos para análise antes de qualquer crédito.',
                            'Payments made after the charge expires or for a different amount than charged are also held for review before any credit.',
                            'Los pagos fuera del plazo del cobro o por un importe distinto del cobrado también quedan retenidos para análisis antes de cualquier crédito.',
                        ),
                    ]}
                />
            ),
        },
        {
            id: 'limites',
            title: l('Limites e verificação de saques', 'Limits and withdrawal checks', 'Límites y verificación de retiros'),
            body: (
                <Bullets
                    items={l(
                        [
                            `Depósito mínimo de ${minDeposit}, saque mínimo de ${minWithdrawal} e limite de ${dailyLimit} em saques por dia, por titular.`,
                            'Pedidos de saque passam por verificação antes do envio e podem ser aprovados manualmente pela equipe.',
                            'O valor do saque fica reservado durante a análise e volta ao saldo se o pedido for recusado.',
                        ],
                        [
                            `Minimum deposit of ${minDeposit}, minimum withdrawal of ${minWithdrawal} and a limit of ${dailyLimit} in withdrawals per day, per holder.`,
                            'Withdrawal requests are checked before they are sent and may be approved manually by the team.',
                            'The withdrawal amount is reserved during review and goes back to the balance if the request is declined.',
                        ],
                        [
                            `Depósito mínimo de ${minDeposit}, retiro mínimo de ${minWithdrawal} y límite de ${dailyLimit} en retiros por día, por titular.`,
                            'Las solicitudes de retiro se verifican antes del envío y pueden ser aprobadas manualmente por el equipo.',
                            'El importe del retiro queda reservado durante el análisis y vuelve al saldo si la solicitud es rechazada.',
                        ],
                    )}
                />
            ),
        },
        {
            id: 'monitoramento',
            title: l('Monitoramento de operações atípicas', 'Monitoring of unusual activity', 'Monitoreo de operaciones atípicas'),
            body: (
                <>
                    <p>{l('Movimentações são acompanhadas para identificar sinais de risco, como:', 'Activity is monitored to spot risk signs, such as:', 'Los movimientos se monitorean para identificar señales de riesgo, como:')}</p>
                    <Bullets
                        items={l(
                            [
                                'depósitos e saques incompatíveis com o perfil ou a atividade da conta;',
                                'entrada e saída de recursos com pouca ou nenhuma negociação no intervalo;',
                                'fracionamento de valores para evitar limites;',
                                'uso de vários meios de pagamento, contas ou dispositivos ligados a pessoas diferentes;',
                                'tentativas repetidas de pagamento por terceiros.',
                            ],
                            [
                                'deposits and withdrawals that do not match the account’s profile or activity;',
                                'funds coming in and going out with little or no trading in between;',
                                'splitting amounts to avoid limits;',
                                'use of several payment methods, accounts or devices linked to different people;',
                                'repeated attempts at payment by third parties.',
                            ],
                            [
                                'depósitos y retiros incompatibles con el perfil o la actividad de la cuenta;',
                                'entrada y salida de fondos con poca o ninguna negociación en el intervalo;',
                                'fraccionamiento de importes para evitar límites;',
                                'uso de varios medios de pago, cuentas o dispositivos vinculados a personas diferentes;',
                                'intentos repetidos de pago por terceros.',
                            ],
                        )}
                    />
                    <p>
                        {l(
                            'Nesses casos, podemos pedir esclarecimentos, reter valores durante a análise, recusar operações, encerrar a conta e comunicar as autoridades competentes quando a lei exigir, sem aviso prévio ao usuário quando a comunicação for sigilosa por lei.',
                            'In these cases, we may ask for clarification, hold funds during review, decline transactions, close the account and report to the competent authorities when the law requires it, without prior notice to the user when the law requires the report to be confidential.',
                            'En esos casos, podemos pedir aclaraciones, retener importes durante el análisis, rechazar operaciones, cerrar la cuenta y comunicarlo a las autoridades competentes cuando la ley lo exija, sin aviso previo al usuario cuando la comunicación sea confidencial por ley.',
                        )}
                    </p>
                </>
            ),
        },
        {
            id: 'registros',
            title: l('Guarda de registros', 'Record keeping', 'Conservación de registros'),
            body: l(
                <p>
                    Os dados de identificação e os registros de depósitos, saques e operações da conta real são guardados por pelo menos 5 anos após o encerramento da conta, como exige o art. 10 da Lei nº 9.613/1998, mesmo que você peça a
                    exclusão dos seus dados. Detalhes na <DocLink href="/privacidade">política de privacidade</DocLink>.
                </p>,
                <p>
                    Identification data and records of deposits, withdrawals and real-account trades are kept for at least 5 years after the account is closed, as required by article 10 of Brazilian Law No. 9,613/1998, even if you ask for
                    your data to be deleted. Details in the <DocLink href="/privacidade">privacy policy</DocLink>.
                </p>,
                <p>
                    Los datos de identificación y los registros de depósitos, retiros y operaciones de la cuenta real se conservan durante al menos 5 años tras el cierre de la cuenta, como exige el art. 10 de la Ley brasileña n.º 9.613/1998,
                    aunque pidas la eliminación de tus datos. Detalles en la <DocLink href="/privacidade">política de privacidad</DocLink>.
                </p>,
            ),
        },
        {
            id: 'responsabilidades',
            title: l('O que esperamos de você', 'What we expect from you', 'Lo que esperamos de ti'),
            body: (
                <>
                    <Bullets
                        items={l(
                            [
                                'usar apenas recursos próprios e de origem lícita;',
                                'manter seus dados atualizados e responder aos pedidos de informação;',
                                'não emprestar, vender ou compartilhar a conta, e não operar em nome de outra pessoa;',
                                'avisar o atendimento se perceber qualquer movimentação que não reconhece.',
                            ],
                            [
                                'use only your own funds from lawful sources;',
                                'keep your details up to date and answer requests for information;',
                                'do not lend, sell or share the account, and do not trade on behalf of someone else;',
                                'tell support if you notice any activity you do not recognize.',
                            ],
                            [
                                'usar solo fondos propios y de origen lícito;',
                                'mantener tus datos actualizados y responder a las solicitudes de información;',
                                'no prestar, vender ni compartir la cuenta, y no operar en nombre de otra persona;',
                                'avisar a atención al cliente si notas cualquier movimiento que no reconoces.',
                            ],
                        )}
                    />
                    <Callout>
                        {l(
                            <>
                                O descumprimento desta política pode levar à suspensão ou ao encerramento da conta, conforme os <DocLink href="/termos">termos de uso</DocLink>.
                            </>,
                            <>
                                Breaching this policy may lead to the account being suspended or closed, under the <DocLink href="/termos">terms of use</DocLink>.
                            </>,
                            <>
                                El incumplimiento de esta política puede llevar a la suspensión o al cierre de la cuenta, según los <DocLink href="/termos">términos de uso</DocLink>.
                            </>,
                        )}
                    </Callout>
                </>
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
            title={l('Prevenção à lavagem de dinheiro', 'Anti-money laundering', 'Prevención del lavado de dinero')}
            summary={
                <p>
                    {l(
                        `Os controles que a ${appName} adota para identificar clientes, conferir a titularidade dos pagamentos e evitar o uso da plataforma para fins ilícitos.`,
                        `The controls ${appName} uses to identify customers, check who owns each payment and prevent the platform from being used for unlawful purposes.`,
                        `Los controles que ${appName} adopta para identificar a los clientes, verificar la titularidad de los pagos y evitar el uso de la plataforma con fines ilícitos.`,
                    )}
                </p>
            }
            sections={sections}
        />
    );
}
