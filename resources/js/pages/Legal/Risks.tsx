import { usePage } from '@inertiajs/react';
import { Bullets, CompanyCard, DocLink, LegalDocument, type LegalSection } from '@/components/legal/LegalDocument';
import { breakEvenRate, formatCents, formatDuration } from '@/lib/format';
import { useLocalized } from '@/lib/i18n';
import type { LegalEntity } from '@/lib/legal';
import type { SharedProps, TradingRules } from '@/lib/types';

export default function Risks({ trading, company }: { trading: TradingRules; company: LegalEntity }) {
    const { appName } = usePage<SharedProps>().props;
    const l = useLocalized();
    const payout = (trading.default_payout_bps / 100).toLocaleString('pt-BR');
    const breakEven = breakEvenRate(trading.default_payout_bps).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    const durations = trading.durations_seconds.map(formatDuration).join(', ');
    const minStake = formatCents(trading.min_stake_cents);
    const maxStake = formatCents(trading.max_stake_cents);

    const sections: LegalSection[] = [
        {
            id: 'produto',
            title: l('O que você está contratando', 'What you are signing up for', 'Lo que estás contratando'),
            body: l(
                <>
                    <p>
                        Em cada operação você prevê se o preço de um ativo vai terminar acima (CALL) ou abaixo (PUT) do preço de entrada ao fim do prazo escolhido. Se acertar, recebe o valor investido mais o retorno mostrado na tela. Se
                        errar, perde todo o valor investido naquela operação.
                    </p>
                    <p>Você não compra o ativo, não tem direito sobre ele e não recebe dividendos, juros ou qualquer rendimento. O resultado depende apenas do preço no vencimento.</p>
                </>,
                <>
                    <p>
                        In each trade you predict whether the price of an asset will end above (CALL) or below (PUT) the entry price at the end of the chosen expiry. If you are right, you get back the amount invested plus the return shown on
                        screen. If you are wrong, you lose the whole amount invested in that trade.
                    </p>
                    <p>You do not buy the asset, have no rights over it and receive no dividends, interest or any other income. The result depends only on the price at expiry.</p>
                </>,
                <>
                    <p>
                        En cada operación predices si el precio de un activo terminará por encima (CALL) o por debajo (PUT) del precio de entrada al final del plazo elegido. Si aciertas, recibes el importe invertido más el retorno mostrado en
                        pantalla. Si fallas, pierdes todo el importe invertido en esa operación.
                    </p>
                    <p>No compras el activo, no tienes derechos sobre él y no recibes dividendos, intereses ni ningún otro rendimiento. El resultado depende solo del precio al vencimiento.</p>
                </>,
            ),
        },
        {
            id: 'matematica',
            title: l('O que a matemática diz', 'What the math says', 'Lo que dicen las matemáticas'),
            body: l(
                <>
                    <p>
                        Com retorno de {payout}% quando a operação é positiva e perda total do valor quando é negativa, é preciso acertar mais de {breakEven}% das operações só para empatar. Movimentos de curto prazo são, em grande parte,
                        imprevisíveis, e a maioria das pessoas que opera esse tipo de produto perde dinheiro.
                    </p>
                    <p>Resultados passados, inclusive os obtidos na conta demo, não garantem resultados futuros.</p>
                </>,
                <>
                    <p>
                        With a {payout}% return when a trade wins and a total loss of the amount when it loses, you need to win more than {breakEven}% of your trades just to break even. Short-term price moves are largely unpredictable, and
                        most people who trade this kind of product lose money.
                    </p>
                    <p>Past results, including those on the demo account, do not guarantee future results.</p>
                </>,
                <>
                    <p>
                        Con un retorno del {payout}% cuando la operación gana y la pérdida total del importe cuando pierde, necesitas acertar más del {breakEven}% de las operaciones solo para quedar igual. Los movimientos de corto plazo son en
                        gran parte impredecibles, y la mayoría de las personas que operan este tipo de producto pierde dinero.
                    </p>
                    <p>Los resultados pasados, incluidos los de la cuenta demo, no garantizan resultados futuros.</p>
                </>,
            ),
        },
        {
            id: 'regras',
            title: l(
                `Como cada operação é calculada (regras versão ${trading.rules_version})`,
                `How each trade is calculated (rules version ${trading.rules_version})`,
                `Cómo se calcula cada operación (reglas versión ${trading.rules_version})`,
            ),
            body: (
                <Bullets
                    items={l(
                        [
                            'Você escolhe ativo, direção, valor e prazo. Preço de entrada, vencimento e resultado são definidos pelo servidor.',
                            `O preço de entrada é a última cotação recebida do provedor, recusada se tiver chegado há mais de ${trading.max_entry_quote_age_seconds} segundos.`,
                            `O vencimento é o próximo segundo cheio após o horário da cotação de entrada, somado ao prazo escolhido (${durations}), sempre no relógio da fonte de preços.`,
                            'O preço de encerramento é o fechamento da vela de 1 segundo imediatamente anterior ao vencimento, consultado no provedor.',
                            'CALL é positiva se o encerramento ficar acima da entrada. PUT é positiva se ficar abaixo. Preço igual devolve o valor investido.',
                            `Se não houver preço de referência até ${trading.settlement_grace_seconds} segundos depois do vencimento, a operação é anulada e o valor volta ao saldo.`,
                            `Valores por operação: de ${minStake} a ${maxStake}.`,
                        ],
                        [
                            'You choose the asset, direction, amount and expiry. The entry price, expiry time and result are set by the server.',
                            `The entry price is the latest quote received from the provider, rejected if it arrived more than ${trading.max_entry_quote_age_seconds} seconds ago.`,
                            `Expiry is the next whole second after the entry quote time, plus the chosen expiry (${durations}), always on the price source's clock.`,
                            'The closing price is the close of the 1-second candle immediately before expiry, as reported by the provider.',
                            'A CALL wins if the close is above the entry. A PUT wins if it is below. An equal price returns the amount invested.',
                            `If there is no reference price within ${trading.settlement_grace_seconds} seconds after expiry, the trade is voided and the amount goes back to the balance.`,
                            `Amounts per trade: from ${minStake} to ${maxStake}.`,
                        ],
                        [
                            'Eliges activo, dirección, importe y plazo. El precio de entrada, el vencimiento y el resultado los define el servidor.',
                            `El precio de entrada es la última cotización recibida del proveedor, rechazada si llegó hace más de ${trading.max_entry_quote_age_seconds} segundos.`,
                            `El vencimiento es el siguiente segundo completo tras la hora de la cotización de entrada, más el plazo elegido (${durations}), siempre en el reloj de la fuente de precios.`,
                            'El precio de cierre es el cierre de la vela de 1 segundo inmediatamente anterior al vencimiento, consultado en el proveedor.',
                            'CALL gana si el cierre queda por encima de la entrada. PUT gana si queda por debajo. Un precio igual devuelve el importe invertido.',
                            `Si no hay precio de referencia hasta ${trading.settlement_grace_seconds} segundos después del vencimiento, la operación se anula y el importe vuelve al saldo.`,
                            `Importes por operación: de ${minStake} a ${maxStake}.`,
                        ],
                    )}
                />
            ),
        },
        {
            id: 'grafico',
            title: l('Sobre o movimento do gráfico', 'About the chart movement', 'Sobre el movimiento del gráfico'),
            body: l(
                <p>
                    O preço na tela desliza suavemente entre uma cotação e a seguinte, para facilitar a leitura. Esse deslize é só visual e pode ser desligado nas preferências. Os resultados usam apenas os preços do provedor, nunca o valor
                    intermediário exibido.
                </p>,
                <p>
                    The price on screen glides smoothly from one quote to the next to make it easier to read. This glide is only visual and can be turned off in preferences. Results only use the provider's prices, never the in-between value
                    shown.
                </p>,
                <p>
                    El precio en pantalla se desliza suavemente entre una cotización y la siguiente para facilitar la lectura. Ese deslizamiento es solo visual y se puede desactivar en las preferencias. Los resultados usan solo los precios del
                    proveedor, nunca el valor intermedio mostrado.
                </p>,
            ),
        },
        {
            id: 'dados-de-mercado',
            title: l('Sobre os dados de mercado', 'About market data', 'Sobre los datos de mercado'),
            body: l(
                <p>
                    Cotações vêm de provedores externos e podem atrasar, oscilar ou faltar. Cada ativo mostra a fonte e a situação dos dados, e ativos sem dados recentes ficam indisponíveis para operar. Criptoativos são cotados em USDT.
                    Os pares de moedas com OTC no nome são exceção: a cotação é própria da plataforma, formada por um modelo a partir da taxa de referência do Banco Central Europeu, funciona 24 horas por dia e pode ser diferente da cotação do mercado de câmbio.
                    Feriados das bolsas ainda não são considerados nos horários de mercado.
                </p>,
                <p>
                    Quotes come from external providers and may be delayed, fluctuate or be missing. Each asset shows its source and data status, and assets without recent data cannot be traded. Crypto assets are quoted in USDT. Currency pairs with OTC in their name are the exception: their quote is the platform’s own, formed by a model from the European Central Bank reference rate, runs 24 hours a day and may differ from the foreign exchange market quote. Exchange
                    holidays are not yet taken into account in market hours.
                </p>,
                <p>
                    Las cotizaciones vienen de proveedores externos y pueden retrasarse, oscilar o faltar. Cada activo muestra la fuente y el estado de los datos, y los activos sin datos recientes no se pueden operar. Los criptoactivos
                    cotizan en USDT. Los pares de divisas con OTC en el nombre son la excepción: su cotización es propia de la plataforma, formada por un modelo a partir de la tasa de referencia del Banco Central Europeo, funciona las 24 horas y puede diferir de la cotización del mercado de divisas. Los feriados de las bolsas aún no se tienen en cuenta en los horarios de mercado.
                </p>,
            ),
        },
        {
            id: 'tecnologia',
            title: l('Riscos técnicos', 'Technical risks', 'Riesgos técnicos'),
            body: (
                <Bullets
                    items={l(
                        [
                            'Falhas de internet, do seu dispositivo ou do navegador podem impedir que você abra uma operação no momento desejado. Operações já abertas são encerradas pelo servidor, mesmo que você feche a página.',
                            'Manutenções e falhas de provedores podem suspender temporariamente a negociação de alguns ou de todos os ativos.',
                        ],
                        [
                            'Internet, device or browser failures may stop you from opening a trade at the moment you want. Trades already open are closed by the server, even if you close the page.',
                            'Maintenance and provider failures may temporarily suspend trading in some or all assets.',
                        ],
                        [
                            'Fallos de internet, de tu dispositivo o del navegador pueden impedir que abras una operación en el momento deseado. Las operaciones ya abiertas las cierra el servidor, aunque cierres la página.',
                            'Los mantenimientos y fallos de proveedores pueden suspender temporalmente la negociación de algunos o de todos los activos.',
                        ],
                    )}
                />
            ),
        },
        {
            id: 'operacao-responsavel',
            title: l('Operação responsável', 'Responsible trading', 'Operación responsable'),
            body: (
                <>
                    <Bullets
                        items={l(
                            [
                                'Opere apenas com dinheiro que você pode perder. Nunca use dinheiro de contas, aluguel, empréstimos ou cartão de crédito.',
                                'Defina antes quanto está disposto a perder no dia e pare ao atingir esse valor. Não tente recuperar perdas aumentando o valor das operações.',
                                'Treine na conta demo antes de operar com dinheiro e faça pausas frequentes.',
                                'Se operar está afetando suas finanças, seu sono, seu trabalho ou suas relações, pare e procure ajuda profissional.',
                            ],
                            [
                                'Only trade with money you can afford to lose. Never use money for bills, rent, loans or credit cards.',
                                'Decide in advance how much you are willing to lose in a day and stop when you reach it. Do not try to recover losses by raising the amount of your trades.',
                                'Practice on the demo account before trading with money, and take frequent breaks.',
                                'If trading is affecting your finances, sleep, work or relationships, stop and seek professional help.',
                            ],
                            [
                                'Opera solo con dinero que puedas perder. Nunca uses dinero de facturas, alquiler, préstamos o tarjeta de crédito.',
                                'Define de antemano cuánto estás dispuesto a perder en el día y detente al alcanzar ese importe. No intentes recuperar pérdidas aumentando el importe de las operaciones.',
                                'Practica en la cuenta demo antes de operar con dinero y haz pausas frecuentes.',
                                'Si operar está afectando tus finanzas, tu sueño, tu trabajo o tus relaciones, detente y busca ayuda profesional.',
                            ],
                        )}
                    />
                    <p>
                        {l(
                            'Você pode fechar sua conta a qualquer momento em Minha conta. A conta fechada só volta a funcionar por pedido ao atendimento.',
                            'You can close your account at any time in My account. A closed account only works again if you ask support.',
                            'Puedes cerrar tu cuenta en cualquier momento en Mi cuenta. La cuenta cerrada solo vuelve a funcionar si lo pides a atención al cliente.',
                        )}
                    </p>
                </>
            ),
        },
        {
            id: 'jurisdicao',
            title: l('Jurisdição', 'Jurisdiction', 'Jurisdicción'),
            body: l(
                <p>
                    Opções binárias são proibidas ou restritas em diversos países. É responsabilidade de cada usuário verificar se a legislação do lugar onde está permite operar este tipo de produto antes de operar na conta real. Os demais
                    compromissos estão nos <DocLink href="/termos">termos de uso</DocLink>.
                </p>,
                <p>
                    Binary options are banned or restricted in many countries. Each user is responsible for checking whether the law where they are allows this type of product before trading on the real account. The other commitments are in
                    the <DocLink href="/termos">terms of use</DocLink>.
                </p>,
                <p>
                    Las opciones binarias están prohibidas o restringidas en varios países. Cada usuario es responsable de verificar si la legislación del lugar donde está permite operar este tipo de producto antes de operar en la cuenta
                    real. Los demás compromisos están en los <DocLink href="/termos">términos de uso</DocLink>.
                </p>,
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
            title={l('Divulgação de riscos', 'Risk disclosure', 'Divulgación de riesgos')}
            summary={
                <p>
                    {l(
                        `O que você precisa saber antes de operar na ${appName}: como cada operação funciona, por que ela é arriscada e como operar com responsabilidade.`,
                        `What you need to know before trading on ${appName}: how each trade works, why it is risky and how to trade responsibly.`,
                        `Lo que necesitas saber antes de operar en ${appName}: cómo funciona cada operación, por qué es arriesgada y cómo operar con responsabilidad.`,
                    )}
                </p>
            }
            sections={sections}
        />
    );
}
