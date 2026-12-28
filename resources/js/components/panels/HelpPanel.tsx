import { Link, usePage } from '@inertiajs/react';
import { ArrowDownToLine, ArrowUpFromLine, ChartCandlestick, ChevronRight, CircleHelp, LifeBuoy, Mail, MonitorSmartphone, Search, UserRound, type LucideIcon } from 'lucide-react';
import { useId, useMemo, useState, type ReactNode } from 'react';
import { CATEGORY_LABELS, formatCents } from '@/lib/format';
import { activeIntl, defineMessages, rich, translator, useTranslation } from '@/lib/i18n';
import type { RealAccountState, SharedProps } from '@/lib/types';
import { openDeposit, openWithdraw, useSidePanel } from '@/stores/sidePanel';
import { PanelMessage, PanelShell } from './PanelShell';

type Question = { id: string; question: string; answer: ReactNode; keywords?: string };
type Section = { id: string; title: string; icon: LucideIcon; questions: Question[] };

const MESSAGES = defineMessages({
    platform: ['Plataforma', 'Platform', 'Plataforma'],
    whatIsQ: ['O que é negociação de opções binárias?', 'What is binary options trading?', '¿Qué es el trading de opciones binarias?'],
    whatIsKeywords: ['call put prever preço', 'call put predict price', 'call put predecir precio'],
    whatIs1: [
        'É prever se o preço de um ativo vai terminar acima (CALL) ou abaixo (PUT) do preço de entrada ao fim do prazo que você escolheu.',
        'It means predicting whether an asset’s price will end above (CALL) or below (PUT) the entry price at the end of the duration you chose.',
        'Es predecir si el precio de un activo terminará por encima (CALL) o por debajo (PUT) del precio de entrada al final del plazo que elegiste.',
    ],
    whatIs2: [
        'Se acertar, você recebe de volta o valor da operação mais o retorno mostrado antes de confirmar. Se errar, perde o valor da operação. Se o preço terminar exatamente igual ao de entrada, o valor volta para você.',
        'If you are right, you get back the trade amount plus the payout shown before confirming. If you are wrong, you lose the trade amount. If the price ends exactly at the entry price, the amount comes back to you.',
        'Si aciertas, recibes de vuelta el monto de la operación más el retorno mostrado antes de confirmar. Si fallas, pierdes el monto de la operación. Si el precio termina exactamente igual al de entrada, el monto vuelve a ti.',
    ],
    riskQ: ['A negociação de opções binárias é arriscada?', 'Is binary options trading risky?', '¿El trading de opciones binarias es arriesgado?'],
    riskKeywords: ['perder risco perda', 'lose risk loss', 'perder riesgo pérdida'],
    risk1: [
        'Sim. Você pode perder todo o valor de cada operação, e resultados passados não garantem resultados futuros. Opere apenas com dinheiro que pode perder.',
        'Yes. You can lose the full amount of each trade, and past results do not guarantee future results. Only trade with money you can afford to lose.',
        'Sí. Puedes perder todo el monto de cada operación, y los resultados pasados no garantizan resultados futuros. Opera solo con dinero que puedas perder.',
    ],
    risk2: [
        'Antes de usar dinheiro real, treine na conta demo. Leia também os <doc>riscos e regras</doc>.',
        'Before using real money, practice on the demo account. Also read the <doc>risks and rules</doc>.',
        'Antes de usar dinero real, practica en la cuenta demo. Lee también los <doc>riesgos y reglas</doc>.',
    ],
    demoQ: ['O que é a conta demo?', 'What is the demo account?', '¿Qué es la cuenta demo?'],
    demoKeywords: ['virtual treinar reiniciar saldo', 'virtual practice reset balance', 'virtual practicar reiniciar saldo'],
    demo1: [
        'É uma conta com saldo virtual para treinar, sem valor em dinheiro. Ela pode ser reiniciada quando quiser, mas não pode ser sacada nem transferida para a conta real.',
        'It is an account with a virtual balance for practice, with no cash value. You can reset it whenever you like, but it cannot be withdrawn or moved to the real account.',
        'Es una cuenta con saldo virtual para practicar, sin valor en dinero. Puedes reiniciarla cuando quieras, pero no se puede retirar ni transferir a la cuenta real.',
    ],
    demo2: [
        'Troque entre a conta demo e a conta real nos botões CONTA DEMO e CONTA REAL, no topo da tela. Os dois saldos nunca se misturam.',
        'Switch between the demo and real accounts with the DEMO ACCOUNT and REAL ACCOUNT buttons at the top of the screen. The two balances never mix.',
        'Cambia entre la cuenta demo y la cuenta real con los botones CUENTA DEMO y CUENTA REAL, arriba en la pantalla. Los dos saldos nunca se mezclan.',
    ],
    trading: ['Negociações', 'Trading', 'Operaciones'],
    howTradeQ: ['Como faço uma operação?', 'How do I place a trade?', '¿Cómo hago una operación?'],
    howTradeKeywords: ['abrir operar negociar call put prazo valor', 'open trade call put duration amount', 'abrir operar call put plazo monto'],
    howTrade1: ['Escolha o ativo no gráfico, em Negociar.', 'Pick the asset on the chart, under Trade.', 'Elige el activo en el gráfico, en Operar.'],
    howTrade2: ['No painel de negociação, defina o valor e o prazo da operação.', 'In the trade panel, set the trade amount and duration.', 'En el panel de operación, define el monto y el plazo de la operación.'],
    howTrade3: ['Confira o retorno mostrado para o ativo.', 'Check the payout shown for the asset.', 'Revisa el retorno mostrado para el activo.'],
    howTrade4: [
        'Clique em CALL se acha que o preço vai subir, ou em PUT se acha que vai cair.',
        'Click CALL if you think the price will go up, or PUT if you think it will go down.',
        'Haz clic en CALL si crees que el precio va a subir, o en PUT si crees que va a bajar.',
    ],
    assetsQ: ['Quais ativos posso negociar?', 'Which assets can I trade?', '¿Qué activos puedo operar?'],
    assetsKeywords: ['moedas cripto ações forex', 'currencies crypto stocks forex', 'monedas cripto acciones forex'],
    assets1: [
        'A plataforma reúne {list}. A lista completa, com o retorno de cada ativo, fica no seletor de ativos do gráfico.',
        'The platform offers {list}. The full list, with each asset’s payout, is in the chart’s asset picker.',
        'La plataforma reúne {list}. La lista completa, con el retorno de cada activo, está en el selector de activos del gráfico.',
    ],
    assets2: [
        'Um ativo fica indisponível quando não há cotação recente ou quando o mercado dele está fechado.',
        'An asset becomes unavailable when there is no recent quote or when its market is closed.',
        'Un activo queda no disponible cuando no hay cotización reciente o cuando su mercado está cerrado.',
    ],
    cancelQ: ['Posso cancelar uma operação depois de aberta?', 'Can I cancel a trade after opening it?', '¿Puedo cancelar una operación después de abrirla?'],
    cancelKeywords: ['cancelar desfazer anular', 'cancel undo void', 'cancelar deshacer anular'],
    cancel1: [
        'Não. Uma operação aberta vai até o vencimento e não pode ser cancelada. Se não houver preço de referência logo depois do vencimento, ela é anulada e o valor volta para o seu saldo.',
        'No. An open trade runs until expiry and cannot be canceled. If there is no reference price right after expiry, it is voided and the amount goes back to your balance.',
        'No. Una operación abierta sigue hasta el vencimiento y no se puede cancelar. Si no hay precio de referencia justo después del vencimiento, se anula y el monto vuelve a tu saldo.',
    ],
    followQ: ['Onde vejo minhas operações?', 'Where do I see my trades?', '¿Dónde veo mis operaciones?'],
    followKeywords: ['histórico abertas resultado', 'history open result', 'historial abiertas resultado'],
    follow1: [
        'As abertas e as últimas encerradas ficam na barra de operações embaixo do gráfico (Exibir operações). O histórico completo, com filtros e estatísticas, fica em <link>Histórico de operações</link>.',
        'Open trades and the latest closed ones are in the trades bar below the chart (Show trades). The full history, with filters and statistics, is in <link>Trade history</link>.',
        'Las abiertas y las últimas cerradas están en la barra de operaciones debajo del gráfico (Mostrar operaciones). El historial completo, con filtros y estadísticas, está en <link>Historial de operaciones</link>.',
    ],
    deposits: ['Depósitos', 'Deposits', 'Depósitos'],
    howDepositQ: ['Como faço para depositar na minha conta?', 'How do I deposit into my account?', '¿Cómo deposito en mi cuenta?'],
    howDepositKeywords: ['pix qr code depositar', 'pix qr code deposit', 'pix código qr depositar'],
    howDeposit1: [
        'Clique em Depositar, no topo da tela, informe o valor e o CPF e gere o QR Code PIX. Depois é só pagar no app do seu banco, com uma conta no seu próprio CPF.',
        'Click Deposit at the top of the screen, enter the amount and the CPF, and generate the PIX QR Code. Then just pay in your banking app, from an account under your own CPF.',
        'Haz clic en Depositar, arriba en la pantalla, indica el monto y el CPF y genera el código QR PIX. Después solo paga en la app de tu banco, con una cuenta a tu propio CPF.',
    ],
    howDeposit2: [
        'Toda conta já nasce com a conta real e a conta demo. No primeiro depósito, o CPF e o celular informados ficam vinculados à sua conta.',
        'Every account starts with both a real and a demo account. On the first deposit, the CPF and phone you enter become linked to your account.',
        'Toda cuenta nace con la cuenta real y la cuenta demo. En el primer depósito, el CPF y el celular indicados quedan vinculados a tu cuenta.',
    ],
    depositNow: ['Depositar agora', 'Deposit now', 'Depositar ahora'],
    depositFeesQ: ['Existem taxas para depositar?', 'Are there deposit fees?', '¿Hay comisiones para depositar?'],
    feesKeywords: ['taxa tarifa mínimo máximo', 'fee charge minimum maximum', 'comisión tarifa mínimo máximo'],
    depositFees: ['Não, o depósito por PIX não tem taxa.', 'No, PIX deposits have no fee.', 'No, el depósito por PIX no tiene comisión.'],
    depositRange: [' O valor vai de {min} a {max} por depósito.', ' The amount ranges from {min} to {max} per deposit.', ' El monto va de {min} a {max} por depósito.'],
    depositTimeQ: ['Quanto tempo leva para o depósito aparecer?', 'How long does a deposit take to show up?', '¿Cuánto tarda en aparecer el depósito?'],
    depositTimeKeywords: ['demora confirmar crédito', 'delay confirm credit', 'demora confirmar crédito'],
    depositTime1: [
        'Normalmente segundos: o saldo entra assim que o banco confirma o pagamento.',
        'Usually seconds: the balance arrives as soon as the bank confirms the payment.',
        'Normalmente segundos: el saldo entra en cuanto el banco confirma el pago.',
    ],
    qrValidity: [' Cada QR Code vale por {minutes} minutos.', ' Each QR Code is valid for {minutes} minutes.', ' Cada código QR es válido por {minutes} minutos.'],
    depositTime2: [
        'Pagamentos feitos por outro CPF, com valor diferente do cobrado ou depois da validade ficam em análise antes de qualquer crédito.',
        'Payments made from another CPF, for a different amount than charged, or after expiry are reviewed before any credit.',
        'Los pagos hechos desde otro CPF, por un monto distinto al cobrado o después del vencimiento quedan en revisión antes de cualquier crédito.',
    ],
    withdrawals: ['Saques', 'Withdrawals', 'Retiros'],
    howWithdrawQ: ['Como faço para sacar?', 'How do I withdraw?', '¿Cómo retiro?'],
    howWithdrawKeywords: ['retirar sacar pix chave', 'withdraw cash out pix key', 'retirar sacar pix clave'],
    howWithdraw1: [
        'No menu da sua conta, escolha Sacar fundos, informe o valor e uma chave PIX registrada no seu CPF. Você acompanha o pedido no histórico de transações.',
        'In your account menu, choose Withdraw funds, enter the amount and a PIX key registered under your CPF. You can follow the request in the transaction history.',
        'En el menú de tu cuenta, elige Retirar fondos, indica el monto y una clave PIX registrada a tu CPF. Sigues la solicitud en el historial de transacciones.',
    ],
    withdrawNow: ['Sacar agora', 'Withdraw now', 'Retirar ahora'],
    minimumQ: ['Existe um valor mínimo para sacar?', 'Is there a minimum withdrawal?', '¿Hay un monto mínimo para retirar?'],
    minimumKeywords: ['mínimo máximo limite diário', 'minimum maximum daily limit', 'mínimo máximo límite diario'],
    minimum: [
        'Sim, {min} por saque. O máximo é {max} por saque e {daily} em 24 horas.',
        'Yes, {min} per withdrawal. The maximum is {max} per withdrawal and {daily} in 24 hours.',
        'Sí, {min} por retiro. El máximo es {max} por retiro y {daily} en 24 horas.',
    ],
    minimumUnknown: ['Sim. Os limites aparecem no card de saque.', 'Yes. The limits are shown on the withdrawal card.', 'Sí. Los límites aparecen en la tarjeta de retiro.'],
    withdrawTimeQ: ['Quanto tempo leva um saque?', 'How long does a withdrawal take?', '¿Cuánto tarda un retiro?'],
    withdrawTimeKeywords: ['demora prazo análise tarifa', 'delay time review fee', 'demora plazo revisión comisión'],
    withdrawTime1: [
        'O valor sai do saldo disponível na hora e fica reservado. Por segurança, o pedido passa por verificação antes do envio e só fica concluído quando a transferência é confirmada.',
        'The amount leaves your available balance right away and is reserved. For security, the request is reviewed before sending and is only completed once the transfer is confirmed.',
        'El monto sale del saldo disponible al instante y queda reservado. Por seguridad, la solicitud se verifica antes del envío y solo se completa cuando se confirma la transferencia.',
    ],
    withdrawTime2: [
        'Enquanto está em análise, você pode cancelar e o valor volta na hora.',
        'While it is under review, you can cancel and the amount comes back right away.',
        'Mientras está en revisión, puedes cancelar y el monto vuelve al instante.',
    ],
    feeUser: [' A tarifa do PIX é descontada do valor recebido.', ' The PIX fee is deducted from the amount received.', ' La comisión del PIX se descuenta del monto recibido.'],
    feePlatform: [' A tarifa do PIX é por conta da FastBroker.', ' The PIX fee is paid by FastBroker.', ' La comisión del PIX corre por cuenta de FastBroker.'],
    bonusQ: ['Posso sacar o saldo de bônus?', 'Can I withdraw the bonus balance?', '¿Puedo retirar el saldo de bono?'],
    bonusKeywords: ['bônus rollover cupom bloqueado', 'bonus rollover coupon locked', 'bono rollover cupón bloqueado'],
    bonus1: [
        'O bônus fica bloqueado até você cumprir o volume de operações exigido (rollover). Depois disso, ele vira saldo livre. As regras completas estão em <doc>Bônus e promoções</doc>.',
        'The bonus stays locked until you reach the required trading volume (rollover). After that, it becomes free balance. The full rules are in <doc>Bonuses and promotions</doc>.',
        'El bono queda bloqueado hasta que cumplas el volumen de operaciones exigido (rollover). Después pasa a ser saldo libre. Las reglas completas están en <doc>Bonos y promociones</doc>.',
    ],
    account: ['Conta', 'Account', 'Cuenta'],
    cpfQ: ['Por que preciso informar meu CPF?', 'Why do I need to provide my CPF?', '¿Por qué necesito informar mi CPF?'],
    cpfKeywords: ['documento titular segurança', 'document holder security', 'documento titular seguridad'],
    cpf1: [
        'A conta real é ligada a uma pessoa: os depósitos precisam sair de uma conta no seu CPF e os saques só vão para chaves PIX registradas nele. Isso protege o seu dinheiro.',
        'The real account is tied to one person: deposits must come from an account under your CPF and withdrawals only go to PIX keys registered under it. This protects your money.',
        'La cuenta real está ligada a una persona: los depósitos deben salir de una cuenta a tu CPF y los retiros solo van a claves PIX registradas a tu nombre. Eso protege tu dinero.',
    ],
    dataQ: ['Como altero meus dados ou minha senha?', 'How do I change my details or password?', '¿Cómo cambio mis datos o mi contraseña?'],
    dataKeywords: ['senha email perfil dados', 'password email profile details', 'contraseña email perfil datos'],
    data1: [
        'Abra o menu da sua conta, no canto superior direito, e escolha Dados pessoais ou <link>Todas as definições</link>.',
        'Open your account menu in the top right corner and choose Personal data or <link>All settings</link>.',
        'Abre el menú de tu cuenta, en la esquina superior derecha, y elige Datos personales o <link>Todos los ajustes</link>.',
    ],
    title: ['Central de ajuda', 'Help center', 'Centro de ayuda'],
    faq: ['Perguntas frequentes', 'Frequently asked questions', 'Preguntas frecuentes'],
    faqHint: ['Respostas rápidas sobre a plataforma', 'Quick answers about the platform', 'Respuestas rápidas sobre la plataforma'],
    search: ['Buscar uma pergunta', 'Search a question', 'Buscar una pregunta'],
    searchPlaceholder: ['Buscar: saque, PIX, conta demo…', 'Search: withdrawal, PIX, demo account…', 'Buscar: retiro, PIX, cuenta demo…'],
    notFound: ['Nenhuma pergunta encontrada', 'No questions found', 'Ninguna pregunta encontrada'],
    notFoundHint: ['Tente outra palavra ou fale com o suporte.', 'Try another word or contact support.', 'Prueba otra palabra o habla con soporte.'],
    stillNeedHelp: ['Não encontrou o que procurava?', 'Didn’t find what you were looking for?', '¿No encontraste lo que buscabas?'],
    talkToSupport: ['Falar com o suporte', 'Talk to support', 'Hablar con soporte'],
    seeTerms: ['Veja os <doc>termos de uso</doc>.', 'See the <doc>terms of use</doc>.', 'Mira los <doc>términos de uso</doc>.'],
});
const t = translator(MESSAGES);

const linkClass = 'font-semibold text-accent hover:underline';

/** Lower case without accents, so "deposito" finds "Depósito". */
function normalize(text: string): string {
    return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function DocLink({ href, children }: { href: string; children: ReactNode }) {
    return (
        <a href={href} target="_blank" rel="noreferrer" className={linkClass}>
            {children}
        </a>
    );
}

function ActionLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
    return (
        <button type="button" onClick={onClick} className={`${linkClass} inline-flex items-center gap-0.5`}>
            {children}
            <ChevronRight size={13} aria-hidden="true" />
        </button>
    );
}

/** A "<doc>…</doc>" part of a message, opened in a new tab. */
function docTag(href: string) {
    return (chunk: string) => <DocLink href={href}>{chunk}</DocLink>;
}

/**
 * The questions, with the limits taken from the platform settings so the
 * answers never drift from what the deposit and withdrawal cards enforce.
 */
function sections(real: RealAccountState | null, close: () => void): Section[] {
    const deposit = real?.deposit_limits;
    const withdrawal = real?.withdrawal_limits;
    const categories = new Intl.ListFormat(activeIntl(), { type: 'conjunction' }).format(Object.values(CATEGORY_LABELS).map((label) => label.toLowerCase()));
    const pageLink = (href: string) => (chunk: string) => (
        <Link href={href} className={linkClass} onClick={close}>
            {chunk}
        </Link>
    );

    return [
        {
            id: 'plataforma',
            title: t('platform'),
            icon: MonitorSmartphone,
            questions: [
                {
                    id: 'o-que-e',
                    question: t('whatIsQ'),
                    keywords: t('whatIsKeywords'),
                    answer: (
                        <>
                            <p>{t('whatIs1')}</p>
                            <p>{t('whatIs2')}</p>
                        </>
                    ),
                },
                {
                    id: 'risco',
                    question: t('riskQ'),
                    keywords: t('riskKeywords'),
                    answer: (
                        <>
                            <p>{t('risk1')}</p>
                            <p>{rich(t('risk2'), { doc: docTag('/riscos') })}</p>
                        </>
                    ),
                },
                {
                    id: 'demo',
                    question: t('demoQ'),
                    keywords: t('demoKeywords'),
                    answer: (
                        <>
                            <p>{t('demo1')}</p>
                            <p>{t('demo2')}</p>
                        </>
                    ),
                },
            ],
        },
        {
            id: 'negociacoes',
            title: t('trading'),
            icon: ChartCandlestick,
            questions: [
                {
                    id: 'como-operar',
                    question: t('howTradeQ'),
                    keywords: t('howTradeKeywords'),
                    answer: (
                        <ol className="flex list-decimal flex-col gap-1 pl-4">
                            <li>{t('howTrade1')}</li>
                            <li>{t('howTrade2')}</li>
                            <li>{t('howTrade3')}</li>
                            <li>{t('howTrade4')}</li>
                        </ol>
                    ),
                },
                {
                    id: 'ativos',
                    question: t('assetsQ'),
                    keywords: t('assetsKeywords'),
                    answer: (
                        <>
                            <p>{t('assets1', { list: categories })}</p>
                            <p>{t('assets2')}</p>
                        </>
                    ),
                },
                {
                    id: 'cancelar',
                    question: t('cancelQ'),
                    keywords: t('cancelKeywords'),
                    answer: <p>{t('cancel1')}</p>,
                },
                {
                    id: 'acompanhar',
                    question: t('followQ'),
                    keywords: t('followKeywords'),
                    answer: <p>{rich(t('follow1'), { link: pageLink('/operacoes') })}</p>,
                },
            ],
        },
        {
            id: 'depositos',
            title: t('deposits'),
            icon: ArrowDownToLine,
            questions: [
                {
                    id: 'como-depositar',
                    question: t('howDepositQ'),
                    keywords: t('howDepositKeywords'),
                    answer: (
                        <>
                            <p>{t('howDeposit1')}</p>
                            <p>{t('howDeposit2')}</p>
                            <ActionLink onClick={() => openDeposit()}>{t('depositNow')}</ActionLink>
                        </>
                    ),
                },
                {
                    id: 'taxas-deposito',
                    question: t('depositFeesQ'),
                    keywords: t('feesKeywords'),
                    answer: (
                        <p>
                            {t('depositFees')}
                            {deposit && t('depositRange', { min: formatCents(deposit.min_cents), max: formatCents(deposit.max_cents) })}
                        </p>
                    ),
                },
                {
                    id: 'tempo-deposito',
                    question: t('depositTimeQ'),
                    keywords: t('depositTimeKeywords'),
                    answer: (
                        <>
                            <p>
                                {t('depositTime1')}
                                {deposit?.expiry_minutes ? t('qrValidity', { minutes: deposit.expiry_minutes }) : ''}
                            </p>
                            <p>{t('depositTime2')}</p>
                        </>
                    ),
                },
            ],
        },
        {
            id: 'saques',
            title: t('withdrawals'),
            icon: ArrowUpFromLine,
            questions: [
                {
                    id: 'como-sacar',
                    question: t('howWithdrawQ'),
                    keywords: t('howWithdrawKeywords'),
                    answer: (
                        <>
                            <p>{t('howWithdraw1')}</p>
                            <ActionLink onClick={openWithdraw}>{t('withdrawNow')}</ActionLink>
                        </>
                    ),
                },
                {
                    id: 'minimo-saque',
                    question: t('minimumQ'),
                    keywords: t('minimumKeywords'),
                    answer: withdrawal ? <p>{t('minimum', { min: formatCents(withdrawal.min_cents), max: formatCents(withdrawal.max_cents), daily: formatCents(withdrawal.daily_cents) })}</p> : <p>{t('minimumUnknown')}</p>,
                },
                {
                    id: 'tempo-saque',
                    question: t('withdrawTimeQ'),
                    keywords: t('withdrawTimeKeywords'),
                    answer: (
                        <>
                            <p>{t('withdrawTime1')}</p>
                            <p>
                                {t('withdrawTime2')}
                                {withdrawal && (withdrawal.fee_paid_by_user ? t('feeUser') : t('feePlatform'))}
                            </p>
                        </>
                    ),
                },
                {
                    id: 'bonus',
                    question: t('bonusQ'),
                    keywords: t('bonusKeywords'),
                    answer: <p>{rich(t('bonus1'), { doc: docTag('/termos#bonus') })}</p>,
                },
            ],
        },
        {
            id: 'conta',
            title: t('account'),
            icon: UserRound,
            questions: [
                {
                    id: 'cpf',
                    question: t('cpfQ'),
                    keywords: t('cpfKeywords'),
                    answer: <p>{t('cpf1')}</p>,
                },
                {
                    id: 'dados',
                    question: t('dataQ'),
                    keywords: t('dataKeywords'),
                    answer: <p>{rich(t('data1'), { link: pageLink('/conta') })}</p>,
                },
            ],
        },
    ];
}

function QuestionItem({ item, open, onToggle }: { item: Question; open: boolean; onToggle: () => void }) {
    const answerId = useId();

    return (
        <li className={`overflow-hidden rounded-xl border transition-colors ${open ? 'border-ink-700 bg-ink-850/80' : 'border-ink-800 bg-ink-950/50 hover:border-ink-700'}`}>
            <button type="button" aria-expanded={open} aria-controls={answerId} onClick={onToggle} className="flex w-full items-center gap-3 px-3.5 py-3 text-left">
                <span className="flex-1 text-[13px] leading-snug font-semibold">{item.question}</span>
                <span className={`grid size-7 shrink-0 place-items-center rounded-lg transition-colors ${open ? 'bg-accent/15 text-accent' : 'bg-ink-800 text-text-2'}`}>
                    <ChevronRight size={15} className={`transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} aria-hidden="true" />
                </span>
            </button>
            <div id={answerId} role="region" className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                <div className="min-h-0 overflow-hidden">
                    <div className={`flex flex-col gap-2 px-3.5 pb-3.5 text-[12.5px] leading-relaxed text-text-2 ${open ? '' : 'invisible'}`}>{item.answer}</div>
                </div>
            </div>
        </li>
    );
}

/**
 * Frequently asked questions, grouped by subject, with a search and a way to
 * reach support when the answer is not here.
 */
export function HelpPanel() {
    const { props } = usePage<SharedProps>();
    const { locale } = useTranslation();
    const close = useSidePanel((state) => state.close);
    const openPanel = useSidePanel((state) => state.open);
    const [query, setQuery] = useState('');
    const [openId, setOpenId] = useState<string | null>(null);
    const supportEmail = props.supportEmail ?? null;

    // The language is a dependency so the questions are rebuilt when it changes.
    const all = useMemo(() => sections(props.realAccount, close), [props.realAccount, close, locale]);
    const term = normalize(query.trim());
    const shown =
        term === ''
            ? all
            : all.map((section) => ({ ...section, questions: section.questions.filter((item) => normalize(`${item.question} ${item.keywords ?? ''} ${section.title}`).includes(term)) })).filter((section) => section.questions.length > 0);

    return (
        <PanelShell title={t('title')}>
            <div className="flex flex-col gap-4 p-3">
                <section className="relative overflow-hidden rounded-2xl border border-ink-800 bg-gradient-to-br from-accent/[0.08] via-ink-900 to-ink-900 p-4">
                    <div className="flex items-center gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent">
                            <CircleHelp size={20} aria-hidden="true" />
                        </span>
                        <div>
                            <h3 className="text-[15px] font-bold">{t('faq')}</h3>
                            <p className="text-xs text-text-3">{t('faqHint')}</p>
                        </div>
                    </div>
                    <label className="relative mt-3.5 block">
                        <span className="sr-only">{t('search')}</span>
                        <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-3" aria-hidden="true" />
                        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('searchPlaceholder')} className="field !h-10 !pl-9 text-[13px]" />
                    </label>
                </section>

                {shown.length === 0 ? (
                    <PanelMessage icon={<Search size={18} aria-hidden="true" />} title={t('notFound')}>
                        {t('notFoundHint')}
                    </PanelMessage>
                ) : (
                    shown.map((section) => (
                        <section key={section.id} aria-labelledby={`help-${section.id}`} className="flex flex-col gap-2">
                            <h3 id={`help-${section.id}`} className="flex items-center gap-2 px-0.5 text-[12px] font-bold tracking-wide text-text-2 uppercase">
                                <span className="grid size-6 place-items-center rounded-md bg-ink-800 text-text-2">
                                    <section.icon size={13} aria-hidden="true" />
                                </span>
                                {section.title}
                            </h3>
                            <ul className="flex flex-col gap-1.5">
                                {section.questions.map((item) => {
                                    const key = `${section.id}:${item.id}`;

                                    return (
                                        <QuestionItem
                                            key={key}
                                            item={item}
                                            open={openId === key || (term !== '' && shown.length === 1 && section.questions.length === 1)}
                                            onToggle={() => setOpenId((current) => (current === key ? null : key))}
                                        />
                                    );
                                })}
                            </ul>
                        </section>
                    ))
                )}

                <section className="flex items-center gap-3 rounded-2xl border border-ink-800 bg-ink-950/50 p-3.5">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-ink-800 text-text-2">
                        <LifeBuoy size={17} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold">{t('stillNeedHelp')}</p>
                        <p className="mt-0.5 text-xs">
                            <ActionLink onClick={() => openPanel('support')}>{t('talkToSupport')}</ActionLink>
                        </p>
                        {supportEmail ? (
                            <a href={`mailto:${supportEmail}`} className="mt-0.5 inline-flex items-center gap-1 truncate text-xs font-semibold text-accent hover:underline">
                                <Mail size={12} aria-hidden="true" />
                                {supportEmail}
                            </a>
                        ) : (
                            <p className="mt-0.5 text-xs text-text-3">{rich(t('seeTerms'), { doc: docTag('/termos') })}</p>
                        )}
                    </div>
                </section>
            </div>
        </PanelShell>
    );
}
