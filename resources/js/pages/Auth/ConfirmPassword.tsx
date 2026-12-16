import { useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { FieldError } from '@/components/ui';
import GuestLayout from '@/layouts/GuestLayout';
import { useTranslation } from '@/lib/i18n';

export default function ConfirmPassword() {
    const { t } = useTranslation();
    const form = useForm({ password: '' });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post('/user/confirm-password', { onFinish: () => form.reset() });
    };

    return (
        <GuestLayout title={t('auth.confirmPassword.title')} subtitle={t('auth.confirmPassword.subtitle')}>
            <form onSubmit={submit} className="flex flex-col gap-4">
                <div>
                    <label className="label" htmlFor="password">
                        {t('auth.password')}
                    </label>
                    <input id="password" type="password" className="field mt-1" autoComplete="current-password" autoFocus required value={form.data.password} onChange={(event) => form.setData('password', event.target.value)} />
                    <FieldError message={form.errors.password} />
                </div>
                <button type="submit" className="btn btn-primary" disabled={form.processing}>
                    {t('auth.confirm')}
                </button>
            </form>
        </GuestLayout>
    );
}
