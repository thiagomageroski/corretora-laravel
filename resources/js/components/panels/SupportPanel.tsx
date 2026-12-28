import { usePage } from '@inertiajs/react';
import { ArrowDown, ArrowUp, ArrowUpRight, Bot, Headset, RotateCcw, Send } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { AssetIcon, Money } from '@/components/ui';
import { DEPOSIT_STATUS, WITHDRAWAL_STATUS } from '@/components/wallet/paymentStatus';
import { formatCents, formatDateTime, formatSignedCents, RESULT_LABELS } from '@/lib/format';
import { defineMessages, pick, rich, translator } from '@/lib/i18n';
import { COMMON } from '@/lib/i18n/common';
import type { SharedProps } from '@/lib/types';
import { MAX_MESSAGE_LENGTH, useSupportChat, type SupportArticle, type SupportCard, type SupportMessage } from '@/stores/supportChat';
import { PanelShell } from './PanelShell';

const MESSAGES = defineMessages({
    title: ['Suporte', 'Support', 'Soporte'],
    assistant: ['Assistente virtual', 'Virtual assistant', 'Asistente virtual'],
    helpCenter: ['Central de ajuda', 'Help center', 'Centro de ayuda'],
    greeting: [
        'Olá, {name}! Sou a assistente virtual da FastBroker. Posso tirar dúvidas sobre a plataforma e consultar suas operações, saldo, depósitos e saques.',
        'Hi, {name}! I’m FastBroker’s virtual assistant. I can answer questions about the platform and look up your trades, balance, deposits and withdrawals.',
        '¡Hola, {name}! Soy la asistente virtual de FastBroker. Puedo resolver dudas sobre la plataforma y consultar tus operaciones, saldo, depósitos y retiros.',
    ],
    greetingHelp: [
        'Olá, {name}! Escreva sua dúvida e eu procuro a resposta na central de ajuda.',
        'Hi, {name}! Write your question and I will look for the answer in the help center.',
        '¡Hola, {name}! Escribe tu duda y busco la respuesta en el centro de ayuda.',
    ],
    noticeHelp: [
        'Respostas automáticas da central de ajuda. Não envie senhas, CPF nem chaves PIX.',
        'Automatic answers from the help center. Do not send passwords, CPF or PIX keys.',
        'Respuestas automáticas del centro de ayuda. No envíes contraseñas, CPF ni claves PIX.',
    ],
    notice: [
        'Você conversa com uma inteligência artificial, que pode errar. Não envie senhas, CPF nem chaves PIX. <doc>Como usamos seus dados</doc>',
        'You are talking to an artificial intelligence, which can make mistakes. Do not send passwords, CPF or PIX keys. <doc>How we use your data</doc>',
        'Conversas con una inteligencia artificial, que puede equivocarse. No envíes contraseñas, CPF ni claves PIX. <doc>Cómo usamos tus datos</doc>',
    ],
    suggestionsTitle: ['Perguntas comuns', 'Common questions', 'Preguntas comunes'],
    suggestion1: ['Qual foi minha última operação?', 'What was my last trade?', '¿Cuál fue mi última operación?'],
    suggestion2: ['Qual é a situação do meu saque?', 'What is the status of my withdrawal?', '¿Cuál es el estado de mi retiro?'],
    suggestion3: ['Quanto tempo leva um depósito?', 'How long does a deposit take?', '¿Cuánto tarda un depósito?'],
    suggestion4: ['Como funciona o bônus?', 'How does the bonus work?', '¿Cómo funciona el bono?'],
    suggestion5: ['Como faço para sacar?', 'How do I withdraw?', '¿Cómo retiro?'],
    suggestion6: ['Como faço uma operação?', 'How do I place a trade?', '¿Cómo hago una operación?'],
    placeholder: ['Escreva sua dúvida…', 'Write your question…', 'Escribe tu duda…'],
    field: ['Mensagem para o suporte', 'Message to support', 'Mensaje para soporte'],
    send: ['Enviar', 'Send', 'Enviar'],
    typing: ['A assistente está escrevendo', 'The assistant is writing', 'La asistente está escribiendo'],
    conversation: ['Conversa com o suporte', 'Support conversation', 'Conversación con soporte'],
    restart: ['Nova conversa', 'New conversation', 'Nueva conversación'],
    byEmail: ['Prefere e-mail?', 'Prefer e-mail?', '¿Prefieres el correo?'],
    failed: ['Não foi possível responder agora.', 'Could not answer right now.', 'No se pudo responder ahora.'],
    tooMany: ['Muitas mensagens seguidas. Espere um minuto e tente de novo.', 'Too many messages in a row. Wait a minute and try again.', 'Demasiados mensajes seguidos. Espera un minuto e inténtalo de nuevo.'],
    trades: ['Operações', 'Trades', 'Operaciones'],
    showing: ['{shown} de {total}', '{shown} of {total}', '{shown} de {total}'],
    balances: ['Saldos', 'Balances', 'Saldos'],
    available: ['Disponível', 'Available', 'Disponible'],
    reserved: ['Reservado', 'Reserved', 'Reservado'],
    withdrawable: ['Pode sacar', 'Can withdraw', 'Puedes retirar'],
    deposits: ['Depósitos', 'Deposits', 'Depósitos'],
    withdrawals: ['Saques', 'Withdrawals', 'Retiros'],
    bonuses: ['Bônus em andamento', 'Bonuses in progress', 'Bonos en curso'],
    volume: ['{done} de {required} em operações', '{done} of {required} in trades', '{done} de {required} en operaciones'],
});
const t = translator(MESSAGES);

/** The first two need the assistant, which can look the account up. */
const SUGGESTIONS = { assistant: ['suggestion1', 'suggestion2', 'suggestion3', 'suggestion4'], help: ['suggestion5', 'suggestion6', 'suggestion3', 'suggestion4'] } as const;

const ACCOUNT_LABELS = { demo: COMMON.demoAccount, real: COMMON.realAccount } as const;

const EMAIL_PATTERN = /([^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,})/gi;

/** The answer as plain text, with line breaks kept and e-mail addresses turned into links. */
function AnswerText({ text }: { text: string }) {
    return (
        <p className="break-words whitespace-pre-line">
            {text.split(EMAIL_PATTERN).map((part, index) =>
                index % 2 === 1 ? (
                    <a key={index} href={`mailto:${part}`} className="font-semibold text-accent hover:underline">
                        {part}
                    </a>
                ) : (
                    part
                ),
            )}
        </p>
    );
}

function CardFrame({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
    return (
        <section className="overflow-hidden rounded-xl border border-ink-700 bg-ink-950/60" aria-label={title}>
            <header className="flex items-center justify-between gap-2 border-b border-ink-800 px-3 py-2">
                <h4 className="text-[11px] font-bold tracking-wide text-text-2 uppercase">{title}</h4>
                {aside && <span className="text-[10.5px] text-text-3">{aside}</span>}
            </header>
            {children}
        </section>
    );
}

function TradesCard({ card }: { card: Extract<SupportCard, { type: 'trades' }> }) {
    const aside = [pick(ACCOUNT_LABELS[card.account]), card.total > card.items.length ? t('showing', { shown: card.items.length, total: card.total }) : null].filter(Boolean).join(' · ');

    return (
        <CardFrame title={t('trades')} aside={aside}>
            <ul>
                {card.items.map((item) => {
                    const cents = item.result_cents ?? 0;
                    const tone = item.result === null || cents === 0 ? 'text-text-3' : cents > 0 ? 'text-up' : 'text-down';

                    return (
                        <li key={item.id} className="flex items-center gap-2.5 border-b border-ink-800 px-3 py-2 last:border-b-0">
                            <AssetIcon symbol={item.symbol ?? ''} size={20} />
                            <span className="min-w-0 flex-1 leading-tight">
                                <span className="block truncate text-[12.5px] font-semibold">{item.symbol}</span>
                                <span className="numeric block text-[10.5px] text-text-3">{formatDateTime(item.opened_at)}</span>
                            </span>
                            <span className="shrink-0 text-right leading-tight">
                                <span className="flex items-center justify-end gap-1">
                                    {item.direction === 'call' ? <ArrowUp size={12} className="text-up" aria-label="CALL" /> : <ArrowDown size={12} className="text-down" aria-label="PUT" />}
                                    <span className="numeric text-[12.5px] font-semibold">{formatCents(item.stake_cents)}</span>
                                </span>
                                <span className={`numeric block text-[10.5px] ${tone}`}>{item.result === null ? pick(COMMON.open) : `${RESULT_LABELS[item.result]} ${formatSignedCents(cents)}`}</span>
                            </span>
                        </li>
                    );
                })}
            </ul>
        </CardFrame>
    );
}

function BalanceCard({ card }: { card: Extract<SupportCard, { type: 'balance' }> }) {
    return (
        <CardFrame title={t('balances')}>
            {card.accounts.map((account) => (
                <dl key={account.account} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-b border-ink-800 px-3 py-2 text-[11.5px] last:border-b-0">
                    <dt className="col-span-2 text-[12px] font-semibold">{pick(ACCOUNT_LABELS[account.account])}</dt>
                    <dt className="text-text-3">{t('available')}</dt>
                    <dd className="text-right font-medium">
                        <Money cents={account.available_cents} />
                    </dd>
                    {account.reserved_cents > 0 && (
                        <>
                            <dt className="text-text-3">{t('reserved')}</dt>
                            <dd className="text-right font-medium">
                                <Money cents={account.reserved_cents} />
                            </dd>
                        </>
                    )}
                    {account.withdrawable_cents !== null && (
                        <>
                            <dt className="text-text-3">{t('withdrawable')}</dt>
                            <dd className="text-right font-medium">
                                <Money cents={account.withdrawable_cents} />
                            </dd>
                        </>
                    )}
                </dl>
            ))}
        </CardFrame>
    );
}

function PaymentsCard({ card }: { card: Extract<SupportCard, { type: 'deposits' | 'withdrawals' }> }) {
    const rows = card.type === 'deposits' ? card.items.map((item) => ({ ...item, label: DEPOSIT_STATUS[item.status] })) : card.items.map((item) => ({ ...item, label: WITHDRAWAL_STATUS[item.status] }));

    return (
        <CardFrame title={t(card.type)}>
            <ul>
                {rows.map((row) => (
                    <li key={row.id} className="flex items-center justify-between gap-3 border-b border-ink-800 px-3 py-2 leading-tight last:border-b-0">
                        <span>
                            <span className="numeric block text-[12.5px] font-semibold">{formatCents(row.amount_cents)}</span>
                            <span className="numeric block text-[10.5px] text-text-3">{formatDateTime(row.created_at)}</span>
                        </span>
                        <span className={`text-right text-[11.5px] font-semibold ${row.label.tone}`}>{row.label.label}</span>
                    </li>
                ))}
            </ul>
        </CardFrame>
    );
}

function BonusesCard({ card }: { card: Extract<SupportCard, { type: 'bonuses' }> }) {
    return (
        <CardFrame title={t('bonuses')}>
            <ul>
                {card.items.map((item) => {
                    const percent = item.required_turnover_cents > 0 ? Math.min(100, (item.turnover_cents / item.required_turnover_cents) * 100) : 100;

                    return (
                        <li key={item.id} className="border-b border-ink-800 px-3 py-2 last:border-b-0">
                            <span className="flex items-center justify-between gap-3 text-[12.5px] font-semibold">
                                <span className="truncate">{item.code}</span>
                                <span className="numeric shrink-0">{formatCents(item.bonus_cents)}</span>
                            </span>
                            <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-ink-700" aria-hidden="true">
                                <span className="block h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
                            </span>
                            <span className="numeric mt-1 block text-[10.5px] text-text-3">{t('volume', { done: formatCents(item.turnover_cents), required: formatCents(item.required_turnover_cents) })}</span>
                        </li>
                    );
                })}
            </ul>
        </CardFrame>
    );
}

function RecordCard({ card }: { card: SupportCard }) {
    switch (card.type) {
        case 'trades':
            return <TradesCard card={card} />;
        case 'balance':
            return <BalanceCard card={card} />;
        case 'bonuses':
            return <BonusesCard card={card} />;
        default:
            return <PaymentsCard card={card} />;
    }
}

function Article({ article }: { article: SupportArticle }) {
    return (
        <section className="rounded-xl border border-ink-700 bg-ink-950/60 px-3 py-2.5">
            <h4 className="text-[12.5px] leading-snug font-semibold">{article.question}</h4>
            <p className="mt-1 text-[12px] leading-relaxed text-text-2">{article.answer}</p>
        </section>
    );
}

function AssistantBubble({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="flex animate-rise items-start gap-2 motion-reduce:animate-none">
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-accent/15 text-accent" aria-hidden="true">
                <Bot size={15} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="w-fit max-w-full rounded-2xl rounded-tl-md bg-ink-800 px-3 py-2 text-[13px] leading-relaxed">
                    <span className="mb-0.5 block text-[10px] font-semibold text-text-3">{label}</span>
                    {children}
                </div>
            </div>
        </div>
    );
}

function Message({ message }: { message: SupportMessage }) {
    if (message.role === 'user') {
        return <p className="ml-8 w-fit max-w-[85%] self-end rounded-2xl rounded-br-md bg-accent px-3 py-2 text-[13px] leading-relaxed break-words whitespace-pre-line text-on-accent">{message.text}</p>;
    }

    return (
        <div className="flex flex-col gap-2">
            <AssistantBubble label={message.source === 'assistant' ? t('assistant') : t('helpCenter')}>
                <AnswerText text={message.text} />
            </AssistantBubble>
            {(message.cards.length > 0 || message.articles.length > 0) && (
                <div className="flex flex-col gap-2 pl-9">
                    {message.cards.map((card, index) => (
                        <RecordCard key={`${card.type}-${index}`} card={card} />
                    ))}
                    {message.articles.map((article) => (
                        <Article key={article.id} article={article} />
                    ))}
                </div>
            )}
        </div>
    );
}

function Composer({ sending, onSend }: { sending: boolean; onSend: (text: string) => void }) {
    const [text, setText] = useState('');
    const field = useRef<HTMLTextAreaElement>(null);

    // Ready to type on a desktop; on a phone the keyboard would cover the suggestions.
    useEffect(() => {
        if (window.matchMedia('(min-width: 1024px)').matches) field.current?.focus({ preventScroll: true });
    }, []);

    const submit = (event?: FormEvent) => {
        event?.preventDefault();

        if (text.trim() === '' || sending) return;

        onSend(text);
        setText('');
        field.current?.focus();
    };

    const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        // Enter sends, Shift+Enter breaks the line. While an accent is being composed, Enter confirms it.
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit();
        }
    };

    return (
        <form className="flex items-end gap-2" onSubmit={submit}>
            <label className="flex min-w-0 flex-1">
                <span className="sr-only">{t('field')}</span>
                <textarea
                    ref={field}
                    rows={1}
                    value={text}
                    maxLength={MAX_MESSAGE_LENGTH}
                    placeholder={t('placeholder')}
                    className="field thin-scroll field-sizing-content !h-auto max-h-28 min-h-10 w-full resize-none !py-2.5 text-[13px] leading-snug"
                    onChange={(event) => setText(event.target.value)}
                    onKeyDown={onKeyDown}
                />
            </label>
            <button type="submit" aria-label={t('send')} disabled={sending || text.trim() === ''} className="btn btn-primary size-10 shrink-0 !p-0">
                <Send size={16} aria-hidden="true" />
            </button>
        </form>
    );
}

/**
 * Support chat: an assistant that answers from the help center and looks up
 * the account of whoever is signed in. Records come in cards built here from
 * the server's data, so a slip in the text never changes the numbers shown.
 */
export function SupportPanel() {
    const { props } = usePage<SharedProps>();
    const user = props.auth.user;
    const userId = user?.id ?? null;
    const supportEmail = props.supportEmail ?? null;
    const hasAssistant = props.supportAssistant ?? false;
    const { userId: owner, messages: stored, sending, failure, start, reset, send, retry } = useSupportChat();
    const messages = owner === userId ? stored : [];
    const end = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (userId !== null) start(userId);
    }, [userId, start]);

    useEffect(() => {
        if (messages.length > 0) end.current?.scrollIntoView({ block: 'end' });
    }, [messages.length, sending, failure]);

    return (
        <PanelShell
            title={
                <span className="flex items-center gap-2">
                    <Headset size={17} className="text-accent" aria-hidden="true" />
                    {t('title')}
                </span>
            }
            footer={
                <div className="flex flex-col gap-2">
                    <Composer sending={sending} onSend={(text) => void send(text)} />
                    <p className="text-[10.5px] leading-snug text-text-3">
                        {rich(t(hasAssistant ? 'notice' : 'noticeHelp'), {
                            doc: (chunk) => (
                                <a href="/privacidade#compartilhamento" target="_blank" rel="noreferrer" className="font-semibold text-text-2 underline underline-offset-2 hover:text-text-1">
                                    {chunk}
                                </a>
                            ),
                        })}
                    </p>
                    {(supportEmail || messages.length > 0) && (
                        <div className="flex items-center justify-between gap-3 text-[11px]">
                            {supportEmail ? (
                                <a href={`mailto:${supportEmail}`} className="inline-flex min-w-0 items-center gap-1 font-semibold text-text-2 hover:text-text-1" title={supportEmail}>
                                    <span className="truncate">{t('byEmail')}</span>
                                    <ArrowUpRight size={12} className="shrink-0" aria-hidden="true" />
                                </a>
                            ) : (
                                <span />
                            )}
                            {messages.length > 0 && (
                                <button type="button" className="inline-flex shrink-0 items-center gap-1 font-semibold text-text-2 hover:text-text-1" onClick={reset}>
                                    <RotateCcw size={12} aria-hidden="true" />
                                    {t('restart')}
                                </button>
                            )}
                        </div>
                    )}
                </div>
            }
        >
            <div className="flex flex-col gap-3 p-3">
                <AssistantBubble label={t('assistant')}>
                    <p>{t(hasAssistant ? 'greeting' : 'greetingHelp', { name: user?.first_name ?? '' })}</p>
                </AssistantBubble>

                {messages.length === 0 && (
                    <section aria-labelledby="support-suggestions" className="flex flex-col gap-1.5 pl-9">
                        <h3 id="support-suggestions" className="text-[11px] font-bold tracking-wide text-text-3 uppercase">
                            {t('suggestionsTitle')}
                        </h3>
                        {SUGGESTIONS[hasAssistant ? 'assistant' : 'help'].map((key) => (
                            <button
                                key={key}
                                type="button"
                                className="rounded-xl border border-ink-700 px-3 py-2 text-left text-[12.5px] font-medium text-text-2 transition-colors hover:border-accent/50 hover:bg-ink-850 hover:text-text-1"
                                onClick={() => void send(t(key))}
                            >
                                {t(key)}
                            </button>
                        ))}
                    </section>
                )}

                <div role="log" aria-label={t('conversation')} className="flex flex-col gap-3 empty:hidden">
                    {messages.map((message) => (
                        <Message key={message.id} message={message} />
                    ))}
                </div>

                {sending && messages.length > 0 && (
                    <div className="flex items-center gap-2" role="status">
                        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-accent/15 text-accent" aria-hidden="true">
                            <Bot size={15} />
                        </span>
                        <span className="flex h-8 items-center gap-1 rounded-2xl rounded-tl-md bg-ink-800 px-3" aria-hidden="true">
                            {[0, 150, 300].map((delay) => (
                                <span key={delay} className="size-1.5 animate-pulse rounded-full bg-text-3" style={{ animationDelay: `${delay}ms` }} />
                            ))}
                        </span>
                        <span className="sr-only">{t('typing')}</span>
                    </div>
                )}

                {failure !== null && messages.length > 0 && (
                    <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-down/30 bg-down/10 px-3 py-2 text-[12px]">
                        <span>{failure === 429 ? t('tooMany') : failure === 0 ? pick(COMMON.noConnection) : t('failed')}</span>
                        <button type="button" className="shrink-0 font-semibold text-accent hover:underline" onClick={() => void retry()}>
                            {pick(COMMON.tryAgain)}
                        </button>
                    </div>
                )}
                <div ref={end} aria-hidden="true" />
            </div>
        </PanelShell>
    );
}
