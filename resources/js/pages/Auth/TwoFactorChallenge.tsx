import { useForm } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import { FieldError } from '@/components/ui';
import GuestLayout from '@/layouts/GuestLayout';
import { useTranslation } from '@/lib/i18n';

export default function TwoFactorChallenge() {
    const { t } = useTranslation();
    const [useRecovery, setUseRecovery] = useState(false);
    const form = useForm({ code: '', recovery_code: '' });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post('/two-factor-challenge');
    };

    return (
        <GuestLayout title={t('auth.twoFactor.title')} subtitle={useRecovery ? t('auth.twoFactor.subtitleRecovery') : t('auth.twoFactor.subtitleApp')}>
            <form onSubmit={submit} className="flex flex-col gap-4">
                {useRecovery ? (
                    <div>
                        <label className="label" htmlFor="recovery_code">
                            {t('auth.twoFactor.recoveryCode')}
                        </label>
                        <input id="recovery_code" className="field numeric mt-1" autoComplete="one-time-code" autoFocus value={form.data.recovery_code} onChange={(event) => form.setData('recovery_code', event.target.value)} />
                        <FieldError message={form.errors.recovery_code} />
                    </div>
                ) : (
                    <div>
                        <label className="label" htmlFor="code">
                            {t('auth.twoFactor.code')}
                        </label>
                        <input id="code" className="field numeric mt-1" inputMode="numeric" autoComplete="one-time-code" autoFocus value={form.data.code} onChange={(event) => form.setData('code', event.target.value)} />
                        <FieldError message={form.errors.code} />
                    </div>
                )}
                <button type="submit" className="btn btn-primary" disabled={form.processing}>
                    {t('auth.confirm')}
                </button>
                <button
                    type="button"
                    className="text-xs text-text-2 hover:text-text-1"
                    onClick={() => {
                        form.reset();
                        setUseRecovery(!useRecovery);
                    }}
                >
                    {useRecovery ? t('auth.twoFactor.useApp') : t('auth.twoFactor.useRecovery')}
                </button>
            </form>
        </GuestLayout>
    );
}
