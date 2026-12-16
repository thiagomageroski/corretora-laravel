import { router, usePage } from '@inertiajs/react';
import { Check } from 'lucide-react';
import type { SharedProps } from '@/lib/types';
import { useAccountPanel } from '@/stores/accountPanel';
import { defineMessages, useMessages } from '@/lib/i18n';

const MESSAGES = defineMessages({
    pickAsset: ['Escolher ativo', 'Pick an asset', 'Elegir activo'],
    trade: ['Negociar', 'Trade', 'Operar'],
    deposit: ['Depositar', 'Deposit', 'Depositar'],
    title: ['Alguns passos simples para começar a negociar', 'A few simple steps to start trading', 'Algunos pasos sencillos para empezar a operar'],
    progress: ['{done} de {total} concluídos', '{done} of {total} done', '{done} de {total} completados'],
});

/** Opens the deposit card that lives in the app layout. */
export function requestDeposit(): void {
    window.dispatchEvent(new CustomEvent('open-deposit'));
}

/**
 * Checklist of the first steps, built from what the user really did, at the
 * top of the personal data. Hidden once everything is done. It sizes itself to
 * its container, so it fits the account drawer as well as the full page.
 */
export function OnboardingCard() {
    const { props } = usePage<SharedProps>();
    const t = useMessages(MESSAGES);
    const closeAccount = useAccountPanel((state) => state.close);
    const onboarding = props.onboarding;

    if (!onboarding || onboarding.progress >= 100) return null;

    // Every step leaves the account settings, so close them first.
    const go = (run: () => void) => () => {
        closeAccount();
        run();
    };
    const actions: Record<string, { label: string; run: () => void }> = {
        asset: { label: t('pickAsset'), run: go(() => router.visit('/negociar')) },
        trade: { label: t('trade'), run: go(() => router.visit('/negociar')) },
        deposit: { label: t('deposit'), run: go(requestDeposit) },
    };
    const next = onboarding.steps.find((step) => !step.done);

    return (
        <section id="primeiros-passos" className="@container panel relative overflow-hidden" aria-labelledby="onboarding-title">
            <div className="glow-backdrop absolute inset-0 opacity-50" aria-hidden="true" />
            <div className="relative flex items-center gap-4 border-b border-ink-800 px-4 py-3.5">
                <div className="numeric text-2xl font-medium text-accent">{onboarding.progress}%</div>
                <div className="min-w-0 flex-1">
                    <h2 id="onboarding-title" className="text-[14px] font-bold">
                        {t('title')}
                    </h2>
                    <p className="mt-0.5 text-xs text-text-3">
                        {t('progress', { done: onboarding.done, total: onboarding.total })}
                    </p>
                    <div className="progress-track mt-2 w-56 max-w-full">
                        <div className="h-full rounded-full bg-accent transition-[width] duration-700" style={{ width: `${onboarding.progress}%` }} />
                    </div>
                </div>
            </div>
            <ol className="relative grid gap-px bg-ink-800 @xl:grid-cols-2 @xl:[&>li:last-child]:col-span-2">
                {onboarding.steps.map((step, index) => {
                    const action = actions[step.key];
                    const isNext = next?.key === step.key;

                    return (
                        <li key={step.key} className={`flex items-center gap-3 bg-ink-900 px-4 py-3 ${isNext ? 'bg-gradient-to-r from-accent/[0.07] to-ink-900' : ''}`}>
                            <span
                                className={`numeric grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${step.done ? 'bg-up text-[#04130e]' : isNext ? 'border border-accent text-accent' : 'border border-ink-600 text-text-3'}`}
                            >
                                {step.done ? <Check size={14} aria-hidden="true" /> : index + 1}
                            </span>
                            <span className={`min-w-0 flex-1 text-[13px] ${step.done ? 'text-text-3 line-through' : 'font-semibold'}`}>{step.title}</span>
                            {!step.done && action && (
                                <button type="button" className={`btn btn-sm shrink-0 ${isNext ? 'btn-primary' : 'btn-ghost'}`} onClick={action.run}>
                                    {action.label}
                                </button>
                            )}
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}
