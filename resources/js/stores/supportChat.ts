import { create } from 'zustand';
import { ApiError, api } from '@/lib/api';
import type { Deposit, Environment, Position, Withdrawal } from '@/lib/types';

/** Records of the account, sent by the server as they are stored, not as the assistant describes them. */
export type SupportCard =
    | {
          type: 'trades';
          account: Environment;
          total: number;
          items: { id: number; symbol: string | null; direction: Position['direction']; stake_cents: number; result: Position['result']; result_cents: number | null; opened_at: string }[];
      }
    | { type: 'balance'; accounts: { account: Environment; available_cents: number; reserved_cents: number; withdrawable_cents: number | null }[] }
    | { type: 'deposits'; items: { id: string; amount_cents: number; status: Deposit['status']; created_at: string | null }[] }
    | { type: 'withdrawals'; items: { id: string; amount_cents: number; status: Withdrawal['status']; created_at: string | null }[] }
    | { type: 'bonuses'; items: { id: number; code: string | null; bonus_cents: number; turnover_cents: number; required_turnover_cents: number }[] };

export type SupportArticle = { id: string; question: string; answer: string };

type SupportAnswer = { text: string; source: 'assistant' | 'help_center'; cards: SupportCard[]; articles: SupportArticle[] };

export type SupportMessage = { id: number; role: 'user'; text: string } | ({ id: number; role: 'assistant' } & SupportAnswer);

type SupportChatState = {
    /** Whose conversation this is: another person signing in on the same tab starts from nothing. */
    userId: number | null;
    messages: SupportMessage[];
    sending: boolean;
    /** HTTP status of the last failure (0 without connection), until the next attempt. */
    failure: number | null;
    start: (userId: number) => void;
    reset: () => void;
    send: (text: string) => Promise<void>;
    retry: () => Promise<void>;
};

export const MAX_MESSAGE_LENGTH = 600;

/** How much of the conversation goes with each message, so follow-up questions make sense. */
const HISTORY_MESSAGES = 8;

let nextId = 1;

function plainText(message: SupportMessage): string {
    if (message.role === 'user') return message.text;

    return [message.text, ...message.articles.map((article) => `${article.question} ${article.answer}`)].join('\n').slice(0, 4000);
}

/**
 * The support conversation. It is kept in memory only: it survives moving
 * between pages and closing the panel, and is gone on reload.
 */
export const useSupportChat = create<SupportChatState>((set, get) => {
    const ask = async (messages: SupportMessage[]) => {
        const { userId } = get();
        const question = messages[messages.length - 1];
        set({ messages, sending: true, failure: null });

        // An answer that arrives after a reset or a change of account belongs to no one.
        const stale = () => get().userId !== userId || get().messages !== messages;

        try {
            const { data } = await api<{ data: SupportAnswer }>('/support/messages', {
                method: 'POST',
                body: {
                    message: question.text,
                    history: messages.slice(0, -1).slice(-HISTORY_MESSAGES).map((message) => ({ role: message.role, text: plainText(message) })),
                    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                },
            });
            if (!stale()) set({ messages: [...messages, { id: nextId++, role: 'assistant', ...data }], sending: false });
        } catch (exception) {
            if (!stale()) set({ sending: false, failure: exception instanceof ApiError ? exception.status : 0 });
        }
    };

    return {
        userId: null,
        messages: [],
        sending: false,
        failure: null,
        start: (userId) => {
            if (get().userId !== userId) set({ userId, messages: [], sending: false, failure: null });
        },
        reset: () => set({ messages: [], sending: false, failure: null }),
        send: async (text) => {
            const trimmed = text.trim().slice(0, MAX_MESSAGE_LENGTH);

            if (trimmed === '' || get().sending) return;

            await ask([...get().messages, { id: nextId++, role: 'user', text: trimmed }]);
        },
        retry: async () => {
            const { messages, sending } = get();

            if (!sending && messages[messages.length - 1]?.role === 'user') await ask([...messages]);
        },
    };
});
