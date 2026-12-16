import { router, usePage } from '@inertiajs/react';
import { Bell, BellRing, ChevronLeft, ChevronRight, CircleUserRound, CreditCard, FlaskConical, Laptop, Lock, LogIn, LogOut, Settings2, ShieldAlert, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react';
import { EmailInput, EmptyState, FieldError, Modal, Money, Segmented, SettingsGroup, Switch, TextField } from '@/components/ui';
import { ApiError, api, request } from '@/lib/api';
import { formatCents, formatDateTime, formatDuration } from '@/lib/format';
import type { AccountOverview, SharedProps, WalletSummary } from '@/lib/types';
import { OnboardingCard } from '@/components/account/OnboardingCard';
import { AccountActionsTab, ChartDisplayGroup, IdentityCard, InterfaceGroup, NotificationsTab, PaymentMethodsTab, ShortcutsGroup, StatementCard } from '@/components/account/AccountSections';
import { useAccountPanel, type AccountTab } from '@/stores/accountPanel';
import { usePreferences } from '@/stores/preferences';
import { useToasts } from '@/stores/toasts';
import { useWallet } from '@/stores/wallet';
import { formatPhone } from '@/lib/phone';
import { isValidCpf, maskCpf } from '@/lib/cpf';
import { defineMessages, rich, translator } from '@/lib/i18n';

const MESSAGES = defineMessages({
    profile: ['Dados pessoais', 'Personal data', 'Datos personales'],
    notifications: ['Notificações', 'Notifications', 'Notificaciones'],
    preferences: ['Negociação e aparência', 'Trading and appearance', 'Operación y apariencia'],
    payments: ['Métodos de pagamento', 'Payment methods', 'Métodos de pago'],
    security: ['Proteção e segurança', 'Protection and security', 'Protección y seguridad'],
    account: ['Definições da conta', 'Account settings', 'Ajustes de la cuenta'],
    demo: ['Conta demo', 'Demo account', 'Cuenta demo'],
    area: ['Área', 'Area', 'Área'],
    line: ['Linha', 'Line', 'Línea'],
    candles: ['Velas', 'Candles', 'Velas'],
    bars: ['Barras', 'Bars', 'Barras'],
    sma: ['MM 20', 'MA 20', 'MM 20'],
    ema: ['MME 50', 'EMA 50', 'MME 50'],
    stoch: ['Estocástico', 'Stochastic', 'Estocástico'],
    brazil: ['Brasil', 'Brazil', 'Brasil'],
    profileSaved: ['Dados pessoais atualizados', 'Personal data updated', 'Datos personales actualizados'],
    profileFailed: ['Não foi possível salvar os dados.', 'Could not save your details.', 'No se pudieron guardar los datos.'],
    createdAt: ['Conta criada em {date}.', 'Account created on {date}.', 'Cuenta creada el {date}.'],
    firstName: ['Nome', 'First name', 'Nombre'],
    lastName: ['Sobrenome', 'Last name', 'Apellido'],
    birthDate: ['Data de nascimento', 'Date of birth', 'Fecha de nacimiento'],
    locked: ['Bloqueado', 'Locked', 'Bloqueado'],
    cpfLocked: ['Confirmado pelos seus pagamentos. Para alterar, fale com o suporte.', 'Confirmed by your payments. To change it, contact support.', 'Confirmado por tus pagos. Para cambiarlo, habla con soporte.'],
    cpfHint: ['Usado nos depósitos e saques PIX. Fica fixo depois do primeiro depósito.', 'Used for PIX deposits and withdrawals. It is fixed after the first deposit.', 'Se usa en los depósitos y retiros PIX. Queda fijo después del primer depósito.'],
    invalidCpf: ['CPF inválido. Confira os números.', 'Invalid CPF. Check the numbers.', 'CPF inválido. Revisa los números.'],
    email: ['E-mail', 'Email', 'Correo electrónico'],
    phone: ['Telefone', 'Phone', 'Teléfono'],
    phoneOptional: ['Telefone (opcional)', 'Phone (optional)', 'Teléfono (opcional)'],
    timezone: ['Zona horária', 'Time zone', 'Zona horaria'],
    automatic: ['Automático (deste dispositivo)', 'Automatic (from this device)', 'Automático (de este dispositivo)'],
    otherCountries: ['Outros países', 'Other countries', 'Otros países'],
    timezoneHint: ['A zona horária afeta apenas a exibição de horários na plataforma.', 'The time zone only affects how times are shown on the platform.', 'La zona horaria solo afecta cómo se muestran los horarios en la plataforma.'],
    saving: ['Salvando…', 'Saving…', 'Guardando…'],
    saveChanges: ['Salvar alterações', 'Save changes', 'Guardar cambios'],
    preferenceFailed: ['Não foi possível salvar a preferência.', 'Could not save the preference.', 'No se pudo guardar la preferencia.'],
    stakeRange: ['Informe um valor entre {min} e {max}.', 'Enter an amount between {min} and {max}.', 'Indica un monto entre {min} y {max}.'],
    chart: ['Gráfico', 'Chart', 'Gráfico'],
    chartText: ['Como o gráfico abre. As mudanças valem na hora e ficam salvas na sua conta.', 'How the chart opens. Changes apply right away and are saved to your account.', 'Cómo se abre el gráfico. Los cambios se aplican al instante y quedan guardados en tu cuenta.'],
    defaultPeriod: ['Período padrão', 'Default period', 'Período predeterminado'],
    defaultType: ['Tipo padrão', 'Default type', 'Tipo predeterminado'],
    indicators: ['Indicadores ao abrir', 'Indicators on open', 'Indicadores al abrir'],
    animations: ['Animações em tempo real', 'Real-time animations', 'Animaciones en tiempo real'],
    animationsText: [
        'Movimento suave do preço e do eixo do tempo. Desligue em computadores mais lentos. Os preços são os mesmos.',
        'Smooth movement of the price and time axis. Turn it off on slower computers. Prices stay the same.',
        'Movimiento suave del precio y del eje de tiempo. Desactívalo en computadoras más lentas. Los precios son los mismos.',
    ],
    trades: ['Operações', 'Trades', 'Operaciones'],
    tradesText: ['Valores usados ao abrir a tela Negociar. O servidor continua validando cada operação.', 'Values used when opening the Trade screen. The server still validates every trade.', 'Valores usados al abrir la pantalla Operar. El servidor sigue validando cada operación.'],
    defaultStake: ['Valor padrão (R$)', 'Default amount (R$)', 'Monto predeterminado (R$)'],
    defaultDuration: ['Prazo padrão', 'Default duration', 'Plazo predeterminado'],
    confirmTrade: ['Confirmar antes de operar', 'Confirm before trading', 'Confirmar antes de operar'],
    confirmTradeText: ['Mostra um resumo com valor e prazo antes de enviar a operação.', 'Shows a summary with amount and duration before sending the trade.', 'Muestra un resumen con monto y plazo antes de enviar la operación.'],
    display: ['Exibição', 'Display', 'Visualización'],
    hideBalance: ['Ocultar saldo', 'Hide balance', 'Ocultar saldo'],
    hideBalanceText: ['Esconde os valores da carteira na tela, para usar em público ou em apresentações.', 'Hides wallet amounts on screen, for use in public or in presentations.', 'Oculta los montos de la billetera en pantalla, para usar en público o en presentaciones.'],
    passwordChanged: ['Senha alterada', 'Password changed', 'Contraseña cambiada'],
    changePassword: ['Alterar senha', 'Change password', 'Cambiar contraseña'],
    currentPassword: ['Senha atual', 'Current password', 'Contraseña actual'],
    newPassword: ['Nova senha', 'New password', 'Nueva contraseña'],
    confirmNewPassword: ['Confirme a nova senha', 'Confirm the new password', 'Confirma la nueva contraseña'],
    changing: ['Alterando…', 'Changing…', 'Cambiando…'],
    twoFactorOff: ['Verificação em duas etapas desativada', 'Two-step verification turned off', 'Verificación en dos pasos desactivada'],
    actionFailed: ['Não foi possível concluir.', 'Could not complete.', 'No se pudo completar.'],
    passwordFailed: ['Não foi possível confirmar a senha.', 'Could not confirm the password.', 'No se pudo confirmar la contraseña.'],
    twoFactorOn: ['Verificação em duas etapas ativada', 'Two-step verification turned on', 'Verificación en dos pasos activada'],
    invalidCode: ['Código inválido.', 'Invalid code.', 'Código inválido.'],
    twoFactor: ['Verificação em duas etapas', 'Two-step verification', 'Verificación en dos pasos'],
    twoFactorText: ['Pede um código do seu aplicativo autenticador a cada login.', 'Asks for a code from your authenticator app at each login.', 'Pide un código de tu aplicación autenticadora en cada inicio de sesión.'],
    enabled: ['Ativada', 'On', 'Activada'],
    pending: ['Aguardando confirmação', 'Awaiting confirmation', 'Esperando confirmación'],
    disabled: ['Desativada', 'Off', 'Desactivada'],
    qrLabel: ['QR Code para o aplicativo autenticador', 'QR Code for the authenticator app', 'Código QR para la aplicación autenticadora'],
    qrHint: ['Leia o QR Code no aplicativo autenticador e informe o código de 6 dígitos para concluir.', 'Scan the QR Code in the authenticator app and enter the 6-digit code to finish.', 'Escanea el código QR en la aplicación autenticadora e indica el código de 6 dígitos para terminar.'],
    code: ['Código', 'Code', 'Código'],
    confirm: ['Confirmar', 'Confirm', 'Confirmar'],
    recoveryHint: ['Guarde estes códigos em local seguro. Cada um funciona uma vez, se você perder o aplicativo.', 'Keep these codes somewhere safe. Each one works once, if you lose the app.', 'Guarda estos códigos en un lugar seguro. Cada uno funciona una vez, si pierdes la aplicación.'],
    enable: ['Ativar', 'Turn on', 'Activar'],
    seeCodes: ['Ver códigos de recuperação', 'See recovery codes', 'Ver códigos de recuperación'],
    disable: ['Desativar', 'Turn off', 'Desactivar'],
    cancel: ['Cancelar', 'Cancel', 'Cancelar'],
    confirmYourPassword: ['Confirme sua senha', 'Confirm your password', 'Confirma tu contraseña'],
    password: ['Senha', 'Password', 'Contraseña'],
    oneSession: ['1 sessão encerrada', '1 session ended', '1 sesión cerrada'],
    manySessions: ['{count} sessões encerradas', '{count} sessions ended', '{count} sesiones cerradas'],
    revokeFailed: ['Não foi possível encerrar.', 'Could not end it.', 'No se pudo cerrar.'],
    devices: ['Dispositivos conectados', 'Connected devices', 'Dispositivos conectados'],
    devicesText: ['Sessões ativas na sua conta. A identificação do dispositivo é aproximada.', 'Active sessions on your account. Device identification is approximate.', 'Sesiones activas en tu cuenta. La identificación del dispositivo es aproximada.'],
    thisDevice: ['Este dispositivo', 'This device', 'Este dispositivo'],
    unknownIp: ['IP desconhecido', 'Unknown IP', 'IP desconocida'],
    end: ['Encerrar', 'End', 'Cerrar'],
    allOthers: ['todas as outras sessões', 'all other sessions', 'todas las demás sesiones'],
    endOthers: ['Encerrar as outras {count} sessões', 'End the other {count} sessions', 'Cerrar las otras {count} sesiones'],
    endSession: ['Encerrar sessão', 'End session', 'Cerrar sesión'],
    confirmToEnd: ['Confirme sua senha para encerrar: {label}.', 'Confirm your password to end: {label}.', 'Confirma tu contraseña para cerrar: {label}.'],
    login: ['Login', 'Sign in', 'Inicio de sesión'],
    logout: ['Saída', 'Sign out', 'Cierre de sesión'],
    failedLogin: ['Tentativa com senha incorreta', 'Attempt with wrong password', 'Intento con contraseña incorrecta'],
    accessHistory: ['Histórico de acessos', 'Access history', 'Historial de accesos'],
    accessHistoryText: ['Os 20 eventos mais recentes.', 'The 20 most recent events.', 'Los 20 eventos más recientes.'],
    noEvents: ['Nenhum evento registrado', 'No events recorded', 'Ningún evento registrado'],
    noEventsHint: ['Os próximos logins aparecerão aqui.', 'Upcoming logins will show up here.', 'Los próximos inicios de sesión aparecerán aquí.'],
    demoReset: ['Saldo demo reiniciado', 'Demo balance reset', 'Saldo demo reiniciado'],
    demoResetFailed: ['Não foi possível reiniciar o saldo.', 'Could not reset the balance.', 'No se pudo reiniciar el saldo.'],
    demoBalance: ['Saldo da conta demo', 'Demo account balance', 'Saldo de la cuenta demo'],
    demoBalanceText: ['Saldo virtual para treinar, separado da conta real. Não pode ser sacado nem transferido.', 'Virtual balance for practice, separate from the real account. It cannot be withdrawn or transferred.', 'Saldo virtual para practicar, separado de la cuenta real. No se puede retirar ni transferir.'],
    available: ['Disponível', 'Available', 'Disponible'],
    inTrades: ['Em operações', 'In trades', 'En operaciones'],
    resetBalance: ['Reiniciar saldo', 'Reset balance', 'Reiniciar saldo'],
    resetText: [
        'Define um novo saldo para a conta demo. O histórico é mantido, e o reinício fica registrado no extrato. Não é possível com operações abertas.',
        'Sets a new balance for the demo account. History is kept, and the reset is recorded in the statement. Not possible with open trades.',
        'Define un nuevo saldo para la cuenta demo. El historial se mantiene y el reinicio queda registrado en el extracto. No es posible con operaciones abiertas.',
    ],
    newBalance: ['Novo saldo', 'New balance', 'Nuevo saldo'],
    resetConfirm: ['Reiniciar saldo da conta demo?', 'Reset the demo account balance?', '¿Reiniciar el saldo de la cuenta demo?'],
    resetConfirmText: [
        'Seu saldo demo passará a ser <strong>{amount}</strong>. O histórico continua no extrato.',
        'Your demo balance will become <strong>{amount}</strong>. History stays in the statement.',
        'Tu saldo demo pasará a ser <strong>{amount}</strong>. El historial sigue en el extracto.',
    ],
    resetting: ['Reiniciando…', 'Resetting…', 'Reiniciando…'],
    settings: ['Configurações da conta', 'Account settings', 'Ajustes de la cuenta'],
    previousSections: ['Ver seções anteriores', 'See previous sections', 'Ver secciones anteriores'],
    moreSections: ['Ver mais seções', 'See more sections', 'Ver más secciones'],
    loadFailed: ['Não foi possível carregar sua conta', 'Could not load your account', 'No se pudo cargar tu cuenta'],
    tryAgain: ['Tentar novamente', 'Try again', 'Intentar de nuevo'],
    loading: ['Carregando', 'Loading', 'Cargando'],
    sections: ['Seções da conta', 'Account sections', 'Secciones de la cuenta'],
});
const t = translator(MESSAGES);

export const ACCOUNT_TABS: {
    value: AccountTab;
    label: string;
    icon: ReactNode;
}[] = [
    {
        value: 'profile',
        get label() {
            return t('profile');
        },
        icon: <CircleUserRound size={16} aria-hidden="true" />,
    },
    {
        value: 'notifications',
        get label() {
            return t('notifications');
        },
        icon: <BellRing size={16} aria-hidden="true" />,
    },
    {
        value: 'preferences',
        get label() {
            return t('preferences');
        },
        icon: <SlidersHorizontal size={16} aria-hidden="true" />,
    },
    {
        value: 'payments',
        get label() {
            return t('payments');
        },
        icon: <CreditCard size={16} aria-hidden="true" />,
    },
    {
        value: 'security',
        get label() {
            return t('security');
        },
        icon: <ShieldCheck size={16} aria-hidden="true" />,
    },
    {
        value: 'account',
        get label() {
            return t('account');
        },
        icon: <Settings2 size={16} aria-hidden="true" />,
    },
    {
        value: 'demo',
        get label() {
            return t('demo');
        },
        icon: <FlaskConical size={16} aria-hidden="true" />,
    },
];

const TYPE_LABELS: Record<string, string> = {
    get area() {
        return t('area');
    },
    get line() {
        return t('line');
    },
    get candles() {
        return t('candles');
    },
    get bars() {
        return t('bars');
    },
};
const INTERVAL_LABELS: Record<string, string> = {
    '1s': '1s',
    '1m': '1m',
    '5m': '5m',
    '15m': '15m',
    '30m': '30m',
    '1h': '1h',
    '4h': '4h',
    '1d': '1D',
};
const INDICATOR_LABELS: Record<string, string> = {
    get sma() {
        return t('sma');
    },
    get ema() {
        return t('ema');
    },
    bb: 'Bollinger',
    volume: 'Volume',
    rsi: 'RSI',
    macd: 'MACD',
    get stoch() {
        return t('stoch');
    },
};

function errorMessage(error: unknown, fallback: string): string {
    return error instanceof ApiError ? error.message : fallback;
}

/** Brazilian zones first, by the city people know them by. */
const BRAZIL_TIMEZONES: [string, string][] = [
    ['America/Sao_Paulo', 'São Paulo, Brasília'],
    ['America/Bahia', 'Salvador'],
    ['America/Fortaleza', 'Fortaleza'],
    ['America/Recife', 'Recife'],
    ['America/Belem', 'Belém'],
    ['America/Manaus', 'Manaus'],
    ['America/Cuiaba', 'Cuiabá'],
    ['America/Campo_Grande', 'Campo Grande'],
    ['America/Porto_Velho', 'Porto Velho'],
    ['America/Boa_Vista', 'Boa Vista'],
    ['America/Rio_Branco', 'Rio Branco'],
    ['America/Noronha', 'Fernando de Noronha'],
];

/** "GMT-3" for a zone, as it stands today. */
function zoneOffset(zone: string): string {
    try {
        return new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'shortOffset' }).formatToParts(new Date()).find((part) => part.type === 'timeZoneName')?.value ?? '';
    } catch {
        return '';
    }
}

function useTimezoneOptions() {
    return useMemo(() => {
        let all: string[];

        try {
            all = Intl.supportedValuesOf('timeZone');
        } catch {
            all = ['America/Sao_Paulo', 'UTC'];
        }

        const brazil = new Set(BRAZIL_TIMEZONES.map(([zone]) => zone));

        return {
            brazil: BRAZIL_TIMEZONES.map(([zone, city]) => ({ value: zone, label: `${t('brazil')} - ${city} (${zoneOffset(zone)})` })),
            others: all.filter((zone) => !brazil.has(zone)).map((zone) => ({ value: zone, label: `${zone.replaceAll('_', ' ')} (${zoneOffset(zone)})` })),
        };
    }, []);
}

function BrazilFlag() {
    return (
        <svg viewBox="0 0 20 14" width="20" height="14" className="shrink-0 rounded-[3px]" aria-hidden="true">
            <rect width="20" height="14" fill="#009b3a" />
            <path d="M10 1.8 18.2 7 10 12.2 1.8 7Z" fill="#fedf00" />
            <circle cx="10" cy="7" r="3.1" fill="#002776" />
        </svg>
    );
}

function ProfileTab({ account, onChanged }: { account: AccountOverview; onChanged: () => void }) {
    const push = useToasts((state) => state.push);
    const timezone = usePreferences((state) => state.preferences.timezone);
    const savePreferences = usePreferences((state) => state.save);
    const timezones = useTimezoneOptions();
    const { profile } = account;
    const [form, setForm] = useState({
        first_name: profile.first_name,
        last_name: profile.last_name,
        birth_date: profile.birth_date ?? '',
        cpf: maskCpf(profile.cpf ?? ''),
        email: profile.email,
        phone: formatPhone(profile.phone ?? ''),
    });
    const [zone, setZone] = useState(timezone);
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [saving, setSaving] = useState(false);
    const cpfDigits = form.cpf.replace(/\D/g, '');
    const cpfInvalid = cpfDigits.length === 11 && !isValidCpf(form.cpf);
    const field = (key: keyof typeof form) => (value: string) => {
        setForm((current) => ({ ...current, [key]: value }));
        setErrors((current) => ({ ...current, [key]: [] }));
    };

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setSaving(true);
        setErrors({});

        try {
            await request('/user/profile-information', {
                method: 'PUT',
                body: profile.cpf_locked ? { ...form, cpf: profile.cpf } : form,
            });

            if (zone !== timezone) await savePreferences({ timezone: zone });

            push({ tone: 'up', title: t('profileSaved') });
            onChanged();
            router.reload({ only: ['auth', 'realAccount'] });
        } catch (error) {
            if (error instanceof ApiError) setErrors(error.errors);
            push({
                tone: 'down',
                title: errorMessage(error, t('profileFailed')),
            });
        } finally {
            setSaving(false);
        }
    };

    return (
        <SettingsGroup title={t('profile')} description={profile.member_since ? t('createdAt', { date: formatDateTime(profile.member_since) }) : undefined}>
            <form onSubmit={submit} className="flex flex-col gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    <TextField id="account-first-name" label={t('firstName')} autoComplete="given-name" required value={form.first_name} error={errors.first_name?.[0]} onChange={(event) => field('first_name')(event.target.value)} />
                    <TextField id="account-last-name" label={t('lastName')} autoComplete="family-name" required value={form.last_name} error={errors.last_name?.[0]} onChange={(event) => field('last_name')(event.target.value)} />
                    <TextField
                        id="account-birth-date"
                        label={t('birthDate')}
                        type="date"
                        autoComplete="bday"
                        max={new Date().toISOString().slice(0, 10)}
                        className="[color-scheme:dark]"
                        value={form.birth_date}
                        error={errors.birth_date?.[0]}
                        onChange={(event) => field('birth_date')(event.target.value)}
                    />
                    <TextField
                        id="account-cpf"
                        label="CPF"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="000.000.000-00"
                        className={profile.cpf_locked ? 'cursor-not-allowed text-text-2' : undefined}
                        readOnly={profile.cpf_locked}
                        trailing={profile.cpf_locked ? <Lock size={12} className="text-text-3" aria-label={t('locked')} /> : undefined}
                        hint={profile.cpf_locked ? t('cpfLocked') : t('cpfHint')}
                        value={form.cpf}
                        error={errors.cpf?.[0] ?? (cpfInvalid ? t('invalidCpf') : undefined)}
                        onChange={(event) => field('cpf')(maskCpf(event.target.value))}
                    />
                    <div className="sm:col-span-2">
                        <label className="label" htmlFor="account-email">
                            {t('email')}
                        </label>
                        <EmailInput id="account-email" className="mt-1.5" autoComplete="email" value={form.email} error={errors.email?.[0]} onChange={field('email')} />
                    </div>
                </div>

                <div>
                    <label className="label" htmlFor="account-phone">
                        {profile.phone_required ? t('phone') : t('phoneOptional')}
                    </label>
                    <div className="relative mt-1.5">
                        <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center gap-2 text-[14px] font-semibold text-text-1">
                            <BrazilFlag />
                            +55
                            <span className="h-5 w-px bg-ink-700" />
                        </span>
                        <input
                            id="account-phone"
                            className="field !pl-[5.75rem]"
                            type="tel"
                            inputMode="numeric"
                            autoComplete="tel-national"
                            placeholder="(11) 99999-9999"
                            maxLength={15}
                            value={form.phone}
                            aria-invalid={errors.phone?.[0] ? true : undefined}
                            onChange={(event) => field('phone')(formatPhone(event.target.value))}
                        />
                    </div>
                    <FieldError message={errors.phone?.[0]} />
                </div>

                <div>
                    <label className="label" htmlFor="account-timezone">
                        {t('timezone')}
                    </label>
                    <select id="account-timezone" className="field mt-1.5" value={zone} onChange={(event) => setZone(event.target.value)}>
                        <option value="auto">{t('automatic')}</option>
                        <optgroup label={t('brazil')}>
                            {timezones.brazil.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </optgroup>
                        <optgroup label={t('otherCountries')}>
                            {timezones.others.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </optgroup>
                    </select>
                    <p className="mt-1.5 text-xs text-text-3">{t('timezoneHint')}</p>
                </div>

                <div>
                    <button type="submit" className="btn btn-primary" disabled={saving || cpfInvalid}>
                        {saving ? t('saving') : t('saveChanges')}
                    </button>
                </div>
            </form>
        </SettingsGroup>
    );
}

function PreferencesTab({ account }: { account: AccountOverview }) {
    const preferences = usePreferences((state) => state.preferences);
    const save = usePreferences((state) => state.save);
    const setChart = usePreferences((state) => state.setChart);
    const push = useToasts((state) => state.push);
    const [stake, setStake] = useState((preferences.default_stake_cents / 100).toString());
    const [stakeError, setStakeError] = useState<string>();
    const { options } = account;

    const update = (changes: Parameters<typeof save>[0]) => {
        save(changes).catch((error) =>
            push({
                tone: 'down',
                title: errorMessage(error, t('preferenceFailed')),
            }),
        );
    };

    const saveStake = () => {
        const cents = Math.round(Number(stake.replace(',', '.')) * 100);

        if (!Number.isFinite(cents) || cents < options.min_stake_cents || cents > options.max_stake_cents) {
            setStakeError(t('stakeRange', { min: formatCents(options.min_stake_cents), max: formatCents(options.max_stake_cents) }));

            return;
        }

        setStakeError(undefined);

        if (cents !== preferences.default_stake_cents) {
            update({ default_stake_cents: cents });
        }
    };

    const toggleIndicator = (indicator: string) => {
        const current = preferences.chart_indicators;
        const next = current.includes(indicator) ? current.filter((item) => item !== indicator) : [...current, indicator];
        update({ chart_indicators: next });
        setChart({ indicators: next });
    };

    return (
        <div className="flex flex-col gap-4">
            <SettingsGroup title={t('chart')} description={t('chartText')}>
                <div className="flex flex-col gap-4">
                    <div>
                        <span className="label">{t('defaultPeriod')}</span>
                        <div className="no-scrollbar mt-1.5 overflow-x-auto">
                            <Segmented
                                label={t('defaultPeriod')}
                                value={preferences.chart_interval}
                                options={options.chart_intervals.map((value) => ({
                                    value,
                                    label: INTERVAL_LABELS[value] ?? value,
                                }))}
                                onChange={(value) => {
                                    update({ chart_interval: value });
                                    setChart({ interval: value });
                                }}
                            />
                        </div>
                    </div>
                    <div>
                        <span className="label">{t('defaultType')}</span>
                        <div className="mt-1.5">
                            <Segmented
                                label={t('defaultType')}
                                value={preferences.chart_type}
                                options={options.chart_types.map((value) => ({
                                    value: value as typeof preferences.chart_type,
                                    label: TYPE_LABELS[value] ?? value,
                                }))}
                                onChange={(value) => {
                                    update({ chart_type: value });
                                    setChart({ type: value });
                                }}
                            />
                        </div>
                    </div>
                    <div>
                        <span className="label">{t('indicators')}</span>
                        <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label={t('indicators')}>
                            {options.indicators.map((indicator) => (
                                <button key={indicator} type="button" className="chip border border-ink-700" aria-pressed={preferences.chart_indicators.includes(indicator)} onClick={() => toggleIndicator(indicator)}>
                                    {INDICATOR_LABELS[indicator] ?? indicator}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
                <div className="mt-2 divide-y divide-ink-800">
                    <Switch
                        label={t('animations')}
                        description={t('animationsText')}
                        checked={preferences.chart_animations}
                        onChange={(chart_animations) => update({ chart_animations })}
                    />
                </div>
            </SettingsGroup>

            <SettingsGroup title={t('trades')} description={t('tradesText')}>
                <div className="grid gap-4 sm:grid-cols-2">
                    <TextField id="default-stake" label={t('defaultStake')} inputMode="decimal" className="numeric" value={stake} error={stakeError} onChange={(event) => setStake(event.target.value)} onBlur={saveStake} />
                    <div>
                        <span className="label">{t('defaultDuration')}</span>
                        <div className="mt-1.5">
                            <select
                                className="field"
                                aria-label={t('defaultDuration')}
                                value={preferences.default_duration_seconds}
                                onChange={(event) =>
                                    update({
                                        default_duration_seconds: Number(event.target.value),
                                    })
                                }
                            >
                                {options.durations_seconds.map((seconds) => (
                                    <option key={seconds} value={seconds}>
                                        {formatDuration(seconds)}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>
                <div className="mt-2 divide-y divide-ink-800">
                    <Switch
                        label={t('confirmTrade')}
                        description={t('confirmTradeText')}
                        checked={preferences.confirm_before_trade}
                        onChange={(confirm_before_trade) => update({ confirm_before_trade })}
                    />
                </div>
            </SettingsGroup>

            <ChartDisplayGroup />
            <InterfaceGroup scales={options.interface_scales} />
            <ShortcutsGroup />

            <SettingsGroup title={t('display')}>
                <div className="divide-y divide-ink-800">
                    <Switch label={t('hideBalance')} description={t('hideBalanceText')} checked={preferences.hide_balance} onChange={(hide_balance) => update({ hide_balance })} />
                </div>
            </SettingsGroup>
        </div>
    );
}

function PasswordForm() {
    const push = useToasts((state) => state.push);
    const [form, setForm] = useState({
        current_password: '',
        password: '',
        password_confirmation: '',
    });
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [saving, setSaving] = useState(false);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setSaving(true);
        setErrors({});

        try {
            await request('/user/password', { method: 'PUT', body: form });
            setForm({
                current_password: '',
                password: '',
                password_confirmation: '',
            });
            push({ tone: 'up', title: t('passwordChanged') });
        } catch (error) {
            if (error instanceof ApiError) setErrors(error.errors);
        } finally {
            setSaving(false);
        }
    };

    return (
        <SettingsGroup title={t('changePassword')}>
            <form onSubmit={submit} className="flex flex-col gap-4">
                <TextField
                    id="current-password"
                    label={t('currentPassword')}
                    type="password"
                    autoComplete="current-password"
                    required
                    value={form.current_password}
                    error={errors.current_password?.[0]}
                    onChange={(event) =>
                        setForm({
                            ...form,
                            current_password: event.target.value,
                        })
                    }
                />
                <div className="grid gap-4 sm:grid-cols-2">
                    <TextField
                        id="new-password"
                        label={t('newPassword')}
                        type="password"
                        autoComplete="new-password"
                        required
                        value={form.password}
                        error={errors.password?.[0]}
                        onChange={(event) => setForm({ ...form, password: event.target.value })}
                    />
                    <TextField
                        id="new-password-confirmation"
                        label={t('confirmNewPassword')}
                        type="password"
                        autoComplete="new-password"
                        required
                        value={form.password_confirmation}
                        onChange={(event) =>
                            setForm({
                                ...form,
                                password_confirmation: event.target.value,
                            })
                        }
                    />
                </div>
                <div>
                    <button type="submit" className="btn btn-ghost" disabled={saving}>
                        {saving ? t('changing') : t('changePassword')}
                    </button>
                </div>
            </form>
        </SettingsGroup>
    );
}

function TwoFactorPanel({ account, onChanged }: { account: AccountOverview; onChanged: () => void }) {
    const push = useToasts((state) => state.push);
    const { enabled, confirmed } = account.two_factor;
    const [password, setPassword] = useState('');
    const [needsPassword, setNeedsPassword] = useState<'enable' | 'disable' | 'codes' | null>(null);
    const [passwordError, setPasswordError] = useState<string>();
    const [qrCode, setQrCode] = useState<string | null>(null);
    const [code, setCode] = useState('');
    const [codeError, setCodeError] = useState<string>();
    const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
    const [busy, setBusy] = useState(false);

    const loadQrCode = useCallback(async () => {
        const response = await request<{ svg: string }>('/user/two-factor-qr-code');
        setQrCode(response.svg);
    }, []);

    useEffect(() => {
        if (enabled && !confirmed && qrCode === null) {
            loadQrCode().catch(() => setNeedsPassword('enable'));
        }
    }, [enabled, confirmed, qrCode, loadQrCode]);

    const run = async (action: 'enable' | 'disable' | 'codes') => {
        setBusy(true);

        try {
            if (action === 'enable') {
                await request('/user/two-factor-authentication', {
                    method: 'POST',
                });
                await loadQrCode();
                onChanged();
            } else if (action === 'disable') {
                await request('/user/two-factor-authentication', {
                    method: 'DELETE',
                });
                setQrCode(null);
                setRecoveryCodes(null);
                push({
                    tone: 'info',
                    title: t('twoFactorOff'),
                });
                onChanged();
            } else {
                setRecoveryCodes(await request<string[]>('/user/two-factor-recovery-codes'));
            }
        } catch (error) {
            if (error instanceof ApiError && error.status === 423) {
                setNeedsPassword(action);
            } else {
                push({
                    tone: 'down',
                    title: errorMessage(error, t('actionFailed')),
                });
            }
        } finally {
            setBusy(false);
        }
    };

    const confirmPassword = async (event: FormEvent) => {
        event.preventDefault();
        setPasswordError(undefined);

        try {
            await request('/user/confirm-password', {
                method: 'POST',
                body: { password },
            });
            const action = needsPassword;
            setNeedsPassword(null);
            setPassword('');

            if (action) await run(action);
        } catch (error) {
            setPasswordError(error instanceof ApiError ? (error.firstError('password') ?? error.message) : t('passwordFailed'));
        }
    };

    const confirmCode = async (event: FormEvent) => {
        event.preventDefault();
        setCodeError(undefined);

        try {
            await request('/user/confirmed-two-factor-authentication', {
                method: 'POST',
                body: { code },
            });
            setCode('');
            setQrCode(null);
            push({ tone: 'up', title: t('twoFactorOn') });
            setRecoveryCodes(await request<string[]>('/user/two-factor-recovery-codes'));
            onChanged();
        } catch (error) {
            setCodeError(error instanceof ApiError ? (error.firstError('code') ?? error.message) : t('invalidCode'));
        }
    };

    return (
        <SettingsGroup title={t('twoFactor')} description={t('twoFactorText')}>
            <div className="flex items-center gap-2 text-[13px]">
                {confirmed ? <ShieldCheck size={16} className="text-up" aria-hidden="true" /> : <ShieldAlert size={16} className="text-demo" aria-hidden="true" />}
                <span className="font-medium">{confirmed ? t('enabled') : enabled ? t('pending') : t('disabled')}</span>
            </div>

            {enabled && !confirmed && qrCode && (
                <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
                    {/* The SVG comes from our own server, which generates it from the user's secret. */}
                    <div className="w-fit shrink-0 rounded-xl bg-white p-3" dangerouslySetInnerHTML={{ __html: qrCode }} aria-label={t('qrLabel')} role="img" />
                    <form onSubmit={confirmCode} className="flex min-w-0 flex-1 flex-col gap-3">
                        <p className="text-xs leading-relaxed text-text-2">{t('qrHint')}</p>
                        <TextField id="two-factor-code" label={t('code')} inputMode="numeric" autoComplete="one-time-code" className="numeric" value={code} error={codeError} onChange={(event) => setCode(event.target.value)} />
                        <div>
                            <button type="submit" className="btn btn-primary btn-sm">
                                {t('confirm')}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {recoveryCodes && (
                <div className="mt-4 rounded-xl border border-ink-700 bg-ink-950 p-4">
                    <p className="text-xs font-semibold text-demo">{t('recoveryHint')}</p>
                    <ul className="numeric mt-3 grid gap-1 text-xs sm:grid-cols-2">
                        {recoveryCodes.map((item) => (
                            <li key={item}>{item}</li>
                        ))}
                    </ul>
                </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
                {!enabled && (
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => void run('enable')}>
                        {t('enable')}
                    </button>
                )}
                {confirmed && !recoveryCodes && (
                    <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void run('codes')}>
                        {t('seeCodes')}
                    </button>
                )}
                {enabled && (
                    <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => void run('disable')}>
                        {confirmed ? t('disable') : t('cancel')}
                    </button>
                )}
            </div>

            <Modal open={needsPassword !== null} title={t('confirmYourPassword')} onClose={() => setNeedsPassword(null)}>
                <form onSubmit={confirmPassword} className="flex flex-col gap-4">
                    <TextField id="confirm-password" label={t('password')} type="password" autoComplete="current-password" autoFocus required value={password} error={passwordError} onChange={(event) => setPassword(event.target.value)} />
                    <div className="flex justify-end gap-2">
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNeedsPassword(null)}>
                            {t('cancel')}
                        </button>
                        <button type="submit" className="btn btn-primary btn-sm">
                            {t('confirm')}
                        </button>
                    </div>
                </form>
            </Modal>
        </SettingsGroup>
    );
}

function SessionsPanel({ account, onChanged }: { account: AccountOverview; onChanged: () => void }) {
    const push = useToasts((state) => state.push);
    const [target, setTarget] = useState<{
        id: string | null;
        label: string;
    } | null>(null);
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string>();

    const revoke = async (event: FormEvent) => {
        event.preventDefault();
        setError(undefined);

        try {
            const response = await api<{ revoked: number }>('/account/sessions/revoke', {
                method: 'POST',
                body: { password, session_id: target?.id ?? undefined },
            });
            push({
                tone: 'info',
                title: response.revoked === 1 ? t('oneSession') : t('manySessions', { count: response.revoked }),
            });
            setTarget(null);
            setPassword('');
            onChanged();
        } catch (exception) {
            setError(exception instanceof ApiError ? (exception.firstError('password') ?? exception.message) : t('revokeFailed'));
        }
    };

    const others = account.sessions.filter((session) => !session.is_current).length;

    return (
        <SettingsGroup title={t('devices')} description={t('devicesText')}>
            <ul className="flex flex-col gap-2">
                {account.sessions.map((session) => (
                    <li key={session.id} className="flex items-center gap-3 rounded-xl border border-ink-800 bg-ink-950 p-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-ink-800 text-text-2">
                            <Laptop size={16} aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 font-medium">
                                {session.device}
                                {session.is_current && <span className="rounded-md bg-up-soft px-1.5 py-0.5 text-[10px] font-bold text-up uppercase">{t('thisDevice')}</span>}
                            </div>
                            <div className="numeric truncate text-xs text-text-3">
                                {session.ip_address ?? t('unknownIp')} · {formatDateTime(session.last_active_at)}
                            </div>
                        </div>
                        {!session.is_current && (
                            <button
                                type="button"
                                className="btn btn-ghost btn-sm shrink-0"
                                onClick={() =>
                                    setTarget({
                                        id: session.id,
                                        label: session.device,
                                    })
                                }
                            >
                                {t('end')}
                            </button>
                        )}
                    </li>
                ))}
            </ul>
            {others > 1 && (
                <button
                    type="button"
                    className="btn btn-danger btn-sm mt-3"
                    onClick={() =>
                        setTarget({
                            id: null,
                            label: t('allOthers'),
                        })
                    }
                >
                    {t('endOthers', { count: others })}
                </button>
            )}

            <Modal open={target !== null} title={t('endSession')} onClose={() => setTarget(null)}>
                <form onSubmit={revoke} className="flex flex-col gap-4">
                    <p className="text-[13px] text-text-2">{t('confirmToEnd', { label: target?.label ?? '' })}</p>
                    <TextField id="revoke-password" label={t('password')} type="password" autoComplete="current-password" autoFocus required value={password} error={error} onChange={(event) => setPassword(event.target.value)} />
                    <div className="flex justify-end gap-2">
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTarget(null)}>
                            {t('cancel')}
                        </button>
                        <button type="submit" className="btn btn-danger btn-sm">
                            {t('end')}
                        </button>
                    </div>
                </form>
            </Modal>
        </SettingsGroup>
    );
}

const EVENT_STYLE = {
    login: {
        get label() {
            return t('login');
        },
        icon: <LogIn size={15} className="text-up" aria-hidden="true" />,
    },
    logout: {
        get label() {
            return t('logout');
        },
        icon: <LogOut size={15} className="text-text-2" aria-hidden="true" />,
    },
    failed: {
        get label() {
            return t('failedLogin');
        },
        icon: <ShieldAlert size={15} className="text-down" aria-hidden="true" />,
    },
};

function AccessHistory({ account }: { account: AccountOverview }) {
    return (
        <SettingsGroup title={t('accessHistory')} description={t('accessHistoryText')}>
            {account.login_events.length === 0 ? (
                <EmptyState icon={<Bell size={18} aria-hidden="true" />} title={t('noEvents')}>
                    {t('noEventsHint')}
                </EmptyState>
            ) : (
                <ul className="divide-y divide-ink-800">
                    {account.login_events.map((event) => (
                        <li key={event.id} className="flex items-center gap-3 py-2.5">
                            {EVENT_STYLE[event.event].icon}
                            <div className="min-w-0 flex-1">
                                <div className="text-[13px] font-medium">{EVENT_STYLE[event.event].label}</div>
                                <div className="truncate text-xs text-text-3">
                                    {event.device} · {event.ip_address ?? t('unknownIp')}
                                </div>
                            </div>
                            <span className="numeric shrink-0 text-xs text-text-2">{formatDateTime(event.created_at)}</span>
                        </li>
                    ))}
                </ul>
            )}
        </SettingsGroup>
    );
}

function DemoTab({ account }: { account: AccountOverview }) {
    const { props } = usePage<SharedProps>();
    // Always the demo balance, whichever account the header is showing.
    const [wallet, setWallet] = useState<WalletSummary | null>(props.demoWallet);
    const refresh = useWallet((state) => state.refresh);

    useEffect(() => {
        let active = true;
        api<WalletSummary>('/wallet?environment=demo')
            .then((summary) => active && setWallet(summary))
            .catch(() => undefined);

        return () => {
            active = false;
        };
    }, []);
    const push = useToasts((state) => state.push);
    const options = account.options.demo_reset_cents;
    const [amount, setAmount] = useState(options[1] ?? options[0]);
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);

    const reset = async () => {
        setBusy(true);

        try {
            const balance = await api<{
                available_cents: number;
                reserved_cents: number;
            }>('/wallet/demo/reset', {
                method: 'POST',
                body: { amount_cents: amount },
            });
            setWallet((current) => ({
                ...current,
                environment: 'demo',
                ...balance,
            }));
            await refresh();
            setConfirming(false);
            push({
                tone: 'up',
                title: t('demoReset'),
                detail: formatCents(amount),
            });
            router.reload({
                only: ['wallet', 'entries', 'demoWallet', 'activeWallet', 'performance'],
            });
        } catch (error) {
            setConfirming(false);
            push({
                tone: 'down',
                title: errorMessage(error, t('demoResetFailed')),
            });
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="flex flex-col gap-4">
            <SettingsGroup title={t('demoBalance')} description={t('demoBalanceText')}>
                <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-ink-800 bg-ink-950 p-3.5">
                        <div className="label">{t('available')}</div>
                        <Money cents={wallet?.available_cents ?? 0} className="mt-1.5 block text-lg" />
                    </div>
                    <div className="rounded-xl border border-ink-800 bg-ink-950 p-3.5">
                        <div className="label">{t('inTrades')}</div>
                        <Money cents={wallet?.reserved_cents ?? 0} className="mt-1.5 block text-lg" />
                    </div>
                </div>
            </SettingsGroup>

            <SettingsGroup title={t('resetBalance')} description={t('resetText')}>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label={t('newBalance')}>
                    {options.map((option) => (
                        <button
                            key={option}
                            type="button"
                            className={`numeric h-11 rounded-lg border text-[13px] transition-colors ${amount === option ? 'border-accent bg-accent-soft text-text-1' : 'border-ink-700 text-text-2 hover:border-ink-600'}`}
                            aria-pressed={amount === option}
                            onClick={() => setAmount(option)}
                        >
                            {formatCents(option).replace(',00', '')}
                        </button>
                    ))}
                </div>
                <button type="button" className="btn btn-ghost mt-4" onClick={() => setConfirming(true)}>
                    {t('resetBalance')}
                </button>
            </SettingsGroup>

            <Modal open={confirming} title={t('resetConfirm')} onClose={() => setConfirming(false)}>
                <p className="text-[13px] leading-relaxed text-text-2">
                    {rich(t('resetConfirmText', { amount: formatCents(amount) }), { strong: (chunk) => <strong className="numeric text-text-1">{chunk}</strong> })}
                </p>
                <div className="mt-5 flex justify-end gap-2">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>
                        {t('cancel')}
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => void reset()}>
                        {busy ? t('resetting') : t('confirm')}
                    </button>
                </div>
            </Modal>
        </div>
    );
}

/**
 * True while the reader scrolls down the nearest scrolling area: the section
 * switcher then slides away and comes back as soon as they scroll up.
 */
function useHideOnScroll(anchor: RefObject<HTMLElement | null>): boolean {
    const [hidden, setHidden] = useState(false);

    useEffect(() => {
        const container = anchor.current?.closest('.thin-scroll');

        if (!container) return;

        let last = container.scrollTop;
        let frame = 0;
        const onScroll = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const top = container.scrollTop;
                const delta = top - last;

                if (top < 72) {
                    setHidden(false);
                    last = top;
                } else if (Math.abs(delta) > 8) {
                    setHidden(delta > 0);
                    last = top;
                }
            });
        };

        container.addEventListener('scroll', onScroll, { passive: true });

        return () => {
            container.removeEventListener('scroll', onScroll);
            cancelAnimationFrame(frame);
        };
    }, [anchor]);

    return hidden;
}

/**
 * The section switcher on phones and in the drawer: one row of pills that
 * the finger drags sideways. The chosen section scrolls itself into the
 * middle, and a fade on each side shows when there is more to see.
 */
function SectionBar({ tab, onSelect }: { tab: AccountTab; onSelect: (tab: AccountTab) => void }) {
    const scroller = useRef<HTMLDivElement>(null);
    const [edges, setEdges] = useState({ start: true, end: false });

    const measure = useCallback(() => {
        const element = scroller.current;

        if (!element) return;

        setEdges({ start: element.scrollLeft <= 4, end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 4 });
    }, []);

    useEffect(() => {
        const element = scroller.current;
        const active = element?.querySelector<HTMLElement>('[aria-selected="true"]');

        if (element && active) {
            element.scrollTo({ left: active.offsetLeft - (element.clientWidth - active.offsetWidth) / 2, behavior: 'smooth' });
        }
    }, [tab]);

    useEffect(() => {
        measure();
        window.addEventListener('resize', measure);

        return () => window.removeEventListener('resize', measure);
    }, [measure]);

    return (
        <div className="relative min-w-0">
            <div ref={scroller} onScroll={measure} role="tablist" aria-label={t('settings')} className="no-scrollbar relative flex w-full snap-x snap-proximity gap-1.5 overflow-x-auto overscroll-x-contain scroll-px-4 px-4 py-2.5">
                {ACCOUNT_TABS.map((item) => {
                    const active = tab === item.value;

                    return (
                        <button
                            key={item.value}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => onSelect(item.value)}
                            className={`flex h-9 shrink-0 snap-start items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold whitespace-nowrap transition-all duration-200 active:scale-[0.97] ${active ? 'border-accent bg-accent text-on-accent shadow-[0_6px_18px_-10px_var(--color-accent)]' : 'border-ink-700 bg-ink-850 text-text-2 hover:border-ink-600 hover:text-text-1'}`}
                        >
                            {item.icon}
                            {item.label}
                        </button>
                    );
                })}
            </div>
            <span className={`pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-ink-950 to-transparent transition-opacity duration-200 ${edges.start ? 'opacity-0' : 'opacity-100'}`} aria-hidden="true" />
            <span className={`pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-ink-950 to-transparent transition-opacity duration-200 ${edges.end ? 'opacity-0' : 'opacity-100'}`} aria-hidden="true" />
            {/* A mouse cannot drag the row, so devices with one get arrows; fingers just swipe. */}
            {(['start', 'end'] as const).map((side) =>
                edges[side] ? null : (
                    <button
                        key={side}
                        type="button"
                        tabIndex={-1}
                        aria-label={side === 'start' ? t('previousSections') : t('moreSections')}
                        onClick={() => scroller.current?.scrollBy({ left: side === 'start' ? -220 : 220, behavior: 'smooth' })}
                        className={`absolute top-1/2 hidden size-8 -translate-y-1/2 place-items-center rounded-full border border-ink-700 bg-ink-900 text-text-2 shadow-[var(--shadow-float)] hover:text-text-1 [@media(hover:hover)]:grid ${side === 'start' ? 'left-1.5' : 'right-1.5'}`}
                    >
                        {side === 'start' ? <ChevronLeft size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
                    </button>
                ),
            )}
        </div>
    );
}

export default function AccountSettings({ layout = 'drawer' }: { layout?: 'drawer' | 'page' }) {
    const tab = useAccountPanel((state) => state.tab);
    const setTab = useAccountPanel((state) => state.setTab);
    const root = useRef<HTMLDivElement>(null);
    const [account, setAccount] = useState<AccountOverview | null>(null);

    // A new section starts at its top, with the switcher in view.
    const switcherHidden = useHideOnScroll(root);
    const selectTab = useCallback(
        (next: AccountTab) => {
            setTab(next);
            root.current?.closest('.thin-scroll')?.scrollTo({ top: 0, behavior: 'smooth' });
        },
        [setTab],
    );
    const [failed, setFailed] = useState(false);

    const load = useCallback(() => {
        api<AccountOverview>('/account')
            .then((response) => {
                setAccount(response);
                setFailed(false);
            })
            .catch(() => setFailed(true));
    }, []);

    useEffect(load, [load]);

    const content = (
        <>
            {failed && (
                <EmptyState title={t('loadFailed')}>
                    <button type="button" className="underline" onClick={load}>
                        {t('tryAgain')}
                    </button>
                </EmptyState>
            )}
            {!account && !failed && (
                <div className="flex flex-col gap-3" role="status" aria-label={t('loading')}>
                    <div className="skeleton h-32 w-full" />
                    <div className="skeleton h-56 w-full" />
                </div>
            )}
            {account && (
                <div key={tab} className="stagger flex flex-col gap-4">
                    {tab === 'profile' && (
                        <>
                            <OnboardingCard />
                            <IdentityCard account={account} onChanged={load} />
                            <ProfileTab account={account} onChanged={load} />
                            <StatementCard account={account} />
                        </>
                    )}
                    {tab === 'notifications' && <NotificationsTab />}
                    {tab === 'preferences' && <PreferencesTab account={account} />}
                    {tab === 'payments' && <PaymentMethodsTab account={account} onChanged={load} />}
                    {tab === 'security' && (
                        <>
                            <TwoFactorPanel account={account} onChanged={load} />
                            <PasswordForm />
                            <SessionsPanel account={account} onChanged={load} />
                            <AccessHistory account={account} />
                        </>
                    )}
                    {tab === 'account' && <AccountActionsTab account={account} onChanged={load} />}
                    {tab === 'demo' && <DemoTab account={account} />}
                </div>
            )}
        </>
    );

    if (layout === 'page') {
        const current = ACCOUNT_TABS.find((item) => item.value === tab);

        return (
            <div ref={root} className="flex flex-col gap-5 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-6">
                <nav
                    aria-label={t('sections')}
                    className={`sticky top-0 z-10 -mx-4 border-b border-ink-800 bg-ink-950/90 backdrop-blur-md transition-transform duration-300 ease-out sm:-mx-6 lg:top-6 lg:mx-0 lg:translate-y-0 lg:self-start lg:border-b-0 lg:bg-transparent lg:backdrop-blur-none ${switcherHidden ? '-translate-y-full' : 'translate-y-0'}`}
                >
                    <div className="lg:hidden">
                        <SectionBar tab={tab} onSelect={selectTab} />
                    </div>
                    <ul className="hidden lg:flex lg:flex-col">
                        {ACCOUNT_TABS.map((item) => {
                            const active = tab === item.value;

                            return (
                                <li key={item.value} className="shrink-0 lg:border-b lg:border-dashed lg:border-ink-700 lg:last:border-b-0">
                                    <button
                                        type="button"
                                        aria-current={active ? 'page' : undefined}
                                        onClick={() => selectTab(item.value)}
                                        className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13px] font-semibold transition-colors lg:rounded-none lg:px-1 lg:py-3.5 lg:text-[14px] ${active ? 'bg-ink-800 text-accent lg:bg-transparent' : 'text-text-2 hover:text-text-1'}`}
                                    >
                                        <span className={active ? 'text-accent' : 'text-text-3'}>{item.icon}</span>
                                        {item.label}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </nav>
                <section className="min-w-0">
                    <h2 className="mb-4 text-lg font-bold tracking-tight lg:text-xl">{current?.label}</h2>
                    {content}
                </section>
            </div>
        );
    }

    return (
        <div ref={root} className="flex flex-col">
            <div className={`sticky top-0 z-10 border-b border-ink-800 bg-ink-950/90 backdrop-blur-md transition-transform duration-300 ease-out ${switcherHidden ? '-translate-y-full' : 'translate-y-0'}`}>
                <SectionBar tab={tab} onSelect={selectTab} />
            </div>
            <div className="p-4 sm:p-5" role="tabpanel" aria-label={ACCOUNT_TABS.find((item) => item.value === tab)?.label}>
                <h3 className="mb-4 text-base font-bold tracking-tight">{ACCOUNT_TABS.find((item) => item.value === tab)?.label}</h3>
                {content}
            </div>
        </div>
    );
}
