import { Link, usePage } from '@inertiajs/react';
import { ArrowDownToLine, ArrowUpFromLine, ChartCandlestick, ChevronRight, CircleHelp, LifeBuoy, Mail, MonitorSmartphone, Search, UserRound, type LucideIcon } from 'lucide-react';
import { useId, useMemo, useState, type ReactNode } from 'react';
import { CATEGORY_LABELS, formatCents } from '@/lib/format';
import type { RealAccountState, SharedProps } from '@/lib/types';
import { openDeposit, openWithdraw, useSidePanel } from '@/stores/sidePanel';
import { PanelMessage, PanelShell } from './PanelShell';

type Question = { id: string; question: string; answer: ReactNode; keywords?: string };
type Section = { id: string; title: string; icon: LucideIcon; questions: Question[] };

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

/**
 * The questions, with the limits taken from the platform settings so the
 * answers never drift from what the deposit and withdrawal cards enforce.
 */
function sections(real: RealAccountState | null, close: () => void): Section[] {
    const deposit = real?.deposit_limits;
    const withdrawal = real?.withdrawal_limits;
    const categories = Object.values(CATEGORY_LABELS).map((label) => label.toLowerCase());

    return [
        {
            id: 'plataforma',
            title: 'Plataforma',
            icon: MonitorSmartphone,
            questions: [
                {
                    id: 'o-que-e',
                    question: 'O que é negociação de opções binárias?',
                    keywords: 'call put prever preço',
                    answer: (
                        <>
                            <p>É prever se o preço de um ativo vai terminar acima (CALL) ou abaixo (PUT) do preço de entrada ao fim do prazo que você escolheu.</p>
                            <p>
                                Se acertar, você recebe de volta o valor da operação mais o retorno mostrado antes de confirmar. Se errar, perde o valor da operação. Se o preço terminar exatamente igual ao de entrada, o valor volta para
                                você.
                            </p>
                        </>
                    ),
                },
                {
                    id: 'risco',
                    question: 'A negociação de opções binárias é arriscada?',
                    keywords: 'perder risco perda',
                    answer: (
                        <>
                            <p>Sim. Você pode perder todo o valor de cada operação, e resultados passados não garantem resultados futuros. Opere apenas com dinheiro que pode perder.</p>
                            <p>
                                Antes de usar dinheiro real, treine na conta demo. Leia também os <DocLink href="/riscos">riscos e regras</DocLink>.
                            </p>
                        </>
                    ),
                },
                {
                    id: 'demo',
                    question: 'O que é a conta demo?',
                    keywords: 'virtual treinar reiniciar saldo',
                    answer: (
                        <>
                            <p>É uma conta com saldo virtual para treinar, sem valor em dinheiro. Ela pode ser reiniciada quando quiser, mas não pode ser sacada nem transferida para a conta real.</p>
                            <p>Troque entre a conta demo e a conta real nos botões CONTA DEMO e CONTA REAL, no topo da tela. Os dois saldos nunca se misturam.</p>
                        </>
                    ),
                },
            ],
        },
        {
            id: 'negociacoes',
            title: 'Negociações',
            icon: ChartCandlestick,
            questions: [
                {
                    id: 'como-operar',
                    question: 'Como faço uma operação?',
                    keywords: 'abrir operar negociar call put prazo valor',
                    answer: (
                        <ol className="flex list-decimal flex-col gap-1 pl-4">
                            <li>Escolha o ativo no gráfico, em Negociar.</li>
                            <li>No painel de negociação, defina o valor e o prazo da operação.</li>
                            <li>Confira o retorno mostrado para o ativo.</li>
                            <li>Clique em CALL se acha que o preço vai subir, ou em PUT se acha que vai cair.</li>
                        </ol>
                    ),
                },
                {
                    id: 'ativos',
                    question: 'Quais ativos posso negociar?',
                    keywords: 'moedas cripto ações forex',
                    answer: (
                        <>
                            <p>
                                A plataforma reúne {categories.slice(0, -1).join(', ')} e {categories.at(-1)}. A lista completa, com o retorno de cada ativo, fica no seletor de ativos do gráfico.
                            </p>
                            <p>Um ativo fica indisponível quando não há cotação recente ou quando o mercado dele está fechado.</p>
                        </>
                    ),
                },
                {
                    id: 'cancelar',
                    question: 'Posso cancelar uma operação depois de aberta?',
                    keywords: 'cancelar desfazer anular',
                    answer: <p>Não. Uma operação aberta vai até o vencimento e não pode ser cancelada. Se não houver preço de referência logo depois do vencimento, ela é anulada e o valor volta para o seu saldo.</p>,
                },
                {
                    id: 'acompanhar',
                    question: 'Onde vejo minhas operações?',
                    keywords: 'histórico abertas resultado',
                    answer: (
                        <p>
                            As abertas e as últimas encerradas ficam na barra de operações embaixo do gráfico (Exibir operações). O histórico completo, com filtros e estatísticas, fica em{' '}
                            <Link href="/operacoes" className={linkClass} onClick={close}>
                                Histórico de operações
                            </Link>
                            .
                        </p>
                    ),
                },
            ],
        },
        {
            id: 'depositos',
            title: 'Depósitos',
            icon: ArrowDownToLine,
            questions: [
                {
                    id: 'como-depositar',
                    question: 'Como faço para depositar na minha conta?',
                    keywords: 'pix qr code depositar',
                    answer: (
                        <>
                            <p>Clique em Depositar, no topo da tela, informe o valor e o CPF e gere o QR Code PIX. Depois é só pagar no app do seu banco, com uma conta no seu próprio CPF.</p>
                            <p>Toda conta já nasce com a conta real e a conta demo. No primeiro depósito, o CPF e o celular informados ficam vinculados à sua conta.</p>
                            <ActionLink onClick={() => openDeposit()}>Depositar agora</ActionLink>
                        </>
                    ),
                },
                {
                    id: 'taxas-deposito',
                    question: 'Existem taxas para depositar?',
                    keywords: 'taxa tarifa mínimo máximo',
                    answer: (
                        <p>
                            Não, o depósito por PIX não tem taxa.
                            {deposit && ` O valor vai de ${formatCents(deposit.min_cents)} a ${formatCents(deposit.max_cents)} por depósito.`}
                        </p>
                    ),
                },
                {
                    id: 'tempo-deposito',
                    question: 'Quanto tempo leva para o depósito aparecer?',
                    keywords: 'demora confirmar crédito',
                    answer: (
                        <>
                            <p>Normalmente segundos: o saldo entra assim que o banco confirma o pagamento.{deposit?.expiry_minutes ? ` Cada QR Code vale por ${deposit.expiry_minutes} minutos.` : ''}</p>
                            <p>Pagamentos feitos por outro CPF, com valor diferente do cobrado ou depois da validade ficam em análise antes de qualquer crédito.</p>
                        </>
                    ),
                },
            ],
        },
        {
            id: 'saques',
            title: 'Saques',
            icon: ArrowUpFromLine,
            questions: [
                {
                    id: 'como-sacar',
                    question: 'Como faço para sacar?',
                    keywords: 'retirar sacar pix chave',
                    answer: (
                        <>
                            <p>No menu da sua conta, escolha Sacar fundos, informe o valor e uma chave PIX registrada no seu CPF. Você acompanha o pedido no histórico de transações.</p>
                            <ActionLink onClick={openWithdraw}>Sacar agora</ActionLink>
                        </>
                    ),
                },
                {
                    id: 'minimo-saque',
                    question: 'Existe um valor mínimo para sacar?',
                    keywords: 'mínimo máximo limite diário',
                    answer: withdrawal ? (
                        <p>
                            Sim, {formatCents(withdrawal.min_cents)} por saque. O máximo é {formatCents(withdrawal.max_cents)} por saque e {formatCents(withdrawal.daily_cents)} em 24 horas.
                        </p>
                    ) : (
                        <p>Sim. Os limites aparecem no card de saque.</p>
                    ),
                },
                {
                    id: 'tempo-saque',
                    question: 'Quanto tempo leva um saque?',
                    keywords: 'demora prazo análise tarifa',
                    answer: (
                        <>
                            <p>O valor sai do saldo disponível na hora e fica reservado. Por segurança, o pedido passa por verificação antes do envio e só fica concluído quando a transferência é confirmada.</p>
                            <p>
                                Enquanto está em análise, você pode cancelar e o valor volta na hora.
                                {withdrawal && (withdrawal.fee_paid_by_user ? ' A tarifa do PIX é descontada do valor recebido.' : ' A tarifa do PIX é por conta da Nivora.')}
                            </p>
                        </>
                    ),
                },
                {
                    id: 'bonus',
                    question: 'Posso sacar o saldo de bônus?',
                    keywords: 'bônus rollover cupom bloqueado',
                    answer: (
                        <p>
                            O bônus fica bloqueado até você cumprir o volume de operações exigido (rollover). Depois disso, ele vira saldo livre. As regras completas estão em <DocLink href="/termos#bonus">Bônus e promoções</DocLink>.
                        </p>
                    ),
                },
            ],
        },
        {
            id: 'conta',
            title: 'Conta',
            icon: UserRound,
            questions: [
                {
                    id: 'cpf',
                    question: 'Por que preciso informar meu CPF?',
                    keywords: 'documento titular segurança',
                    answer: <p>A conta real é ligada a uma pessoa: os depósitos precisam sair de uma conta no seu CPF e os saques só vão para chaves PIX registradas nele. Isso protege o seu dinheiro.</p>,
                },
                {
                    id: 'dados',
                    question: 'Como altero meus dados ou minha senha?',
                    keywords: 'senha email perfil dados',
                    answer: (
                        <p>
                            Abra o menu da sua conta, no canto superior direito, e escolha Dados pessoais ou{' '}
                            <Link href="/conta" className={linkClass} onClick={close}>
                                Todas as definições
                            </Link>
                            .
                        </p>
                    ),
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
    const close = useSidePanel((state) => state.close);
    const [query, setQuery] = useState('');
    const [openId, setOpenId] = useState<string | null>(null);
    const supportEmail = props.supportEmail ?? null;

    const all = useMemo(() => sections(props.realAccount, close), [props.realAccount, close]);
    const term = normalize(query.trim());
    const shown =
        term === ''
            ? all
            : all.map((section) => ({ ...section, questions: section.questions.filter((item) => normalize(`${item.question} ${item.keywords ?? ''} ${section.title}`).includes(term)) })).filter((section) => section.questions.length > 0);

    return (
        <PanelShell title="Central de ajuda">
            <div className="flex flex-col gap-4 p-3">
                <section className="relative overflow-hidden rounded-2xl border border-ink-800 bg-gradient-to-br from-accent/[0.08] via-ink-900 to-ink-900 p-4">
                    <div className="flex items-center gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent">
                            <CircleHelp size={20} aria-hidden="true" />
                        </span>
                        <div>
                            <h3 className="text-[15px] font-bold">Perguntas frequentes</h3>
                            <p className="text-xs text-text-3">Respostas rápidas sobre a plataforma</p>
                        </div>
                    </div>
                    <label className="relative mt-3.5 block">
                        <span className="sr-only">Buscar uma pergunta</span>
                        <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-3" aria-hidden="true" />
                        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar: saque, PIX, conta demo…" className="field !h-10 !pl-9 text-[13px]" />
                    </label>
                </section>

                {shown.length === 0 ? (
                    <PanelMessage icon={<Search size={18} aria-hidden="true" />} title="Nenhuma pergunta encontrada">
                        Tente outra palavra ou fale com o suporte.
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
                        <p className="text-[13px] font-semibold">Não encontrou o que procurava?</p>
                        {supportEmail ? (
                            <a href={`mailto:${supportEmail}`} className="mt-0.5 inline-flex items-center gap-1 truncate text-xs font-semibold text-accent hover:underline">
                                <Mail size={12} aria-hidden="true" />
                                {supportEmail}
                            </a>
                        ) : (
                            <p className="mt-0.5 text-xs text-text-3">
                                Veja os <DocLink href="/termos">termos de uso</DocLink>.
                            </p>
                        )}
                    </div>
                </section>
            </div>
        </PanelShell>
    );
}
