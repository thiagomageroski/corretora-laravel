import { router } from '@inertiajs/react';
import { Camera, Copy, Download, KeyRound, Plus, ShieldAlert, Trash2, UserRound } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Modal, SettingsGroup, Switch, TextField } from '@/components/ui';
import { ApiError, api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { playResultTone } from '@/lib/sound';
import { SHORTCUTS } from '@/lib/shortcuts';
import type { AccountOverview, Preferences, SavedPixKey } from '@/lib/types';
import { usePreferences } from '@/stores/preferences';
import { useToasts } from '@/stores/toasts';
import { activeIntl, defineMessages, translator } from '@/lib/i18n';

const MESSAGES = defineMessages({
    preferenceFailed: ['Não foi possível salvar a preferência.', 'Could not save the preference.', 'No se pudo guardar la preferencia.'],
    photoFailed: ['Não foi possível enviar a foto.', 'Could not upload the photo.', 'No se pudo subir la foto.'],
    photoUpdated: ['Foto atualizada', 'Photo updated', 'Foto actualizada'],
    idCopied: ['ID copiado', 'ID copied', 'ID copiado'],
    uploadPhoto: ['Enviar uma foto', 'Upload a photo', 'Subir una foto'],
    joined: ['Cadastro:', 'Joined:', 'Registro:'],
    copyId: ['Copiar ID', 'Copy ID', 'Copiar ID'],
    profileId: ['ID de perfil:', 'Profile ID:', 'ID de perfil:'],
    changePhoto: ['Trocar foto', 'Change photo', 'Cambiar foto'],
    sendPhoto: ['Enviar foto', 'Upload photo', 'Subir foto'],
    removePhoto: ['Remover foto', 'Remove photo', 'Quitar foto'],
    photoHint: ['JPG, PNG ou WebP de até 2 MB. Sua foto aparece só para você, no menu da conta.', 'JPG, PNG or WebP up to 2 MB. Your photo is only shown to you, in the account menu.', 'JPG, PNG o WebP de hasta 2 MB. Tu foto solo la ves tú, en el menú de la cuenta.'],
    statementTitle: ['Extrato da conta: mensal', 'Account statement: monthly', 'Extracto de la cuenta: mensual'],
    statementText: [
        'Baixe todas as movimentações de um mês em uma planilha (CSV), com data, tipo, valores e saldo após cada lançamento.',
        'Download all of a month’s movements as a spreadsheet (CSV), with date, type, amounts and the balance after each entry.',
        'Descarga todos los movimientos de un mes en una hoja de cálculo (CSV), con fecha, tipo, montos y saldo después de cada asiento.',
    ],
    month: ['Mês', 'Month', 'Mes'],
    account: ['Conta', 'Account', 'Cuenta'],
    realAccount: ['Conta real', 'Real account', 'Cuenta real'],
    demoAccount: ['Conta demo', 'Demo account', 'Cuenta demo'],
    downloadStatement: ['Baixar extrato', 'Download statement', 'Descargar extracto'],
    emailTitle: ['Notificações por e-mail', 'Email notifications', 'Notificaciones por correo'],
    emailText: ['Avisos de segurança, como a redefinição de senha, são sempre enviados.', 'Security notices, such as password resets, are always sent.', 'Los avisos de seguridad, como el restablecimiento de contraseña, siempre se envían.'],
    transactions: ['Depósitos e saques', 'Deposits and withdrawals', 'Depósitos y retiros'],
    transactionsText: ['Comprovante por e-mail quando um depósito é creditado ou um saque é concluído.', 'Email receipt when a deposit is credited or a withdrawal is completed.', 'Comprobante por correo cuando se acredita un depósito o se completa un retiro.'],
    news: ['Novidades da plataforma', 'Platform news', 'Novedades de la plataforma'],
    newsText: ['Novos recursos, ativos e mudanças importantes.', 'New features, assets and important changes.', 'Nuevas funciones, activos y cambios importantes.'],
    offers: ['Ofertas e promoções', 'Offers and promotions', 'Ofertas y promociones'],
    offersText: ['Campanhas e condições especiais. Você pode desligar quando quiser.', 'Campaigns and special conditions. You can turn this off at any time.', 'Campañas y condiciones especiales. Puedes desactivarlo cuando quieras.'],
    onPlatform: ['Na plataforma', 'On the platform', 'En la plataforma'],
    settleToast: ['Resultado no gráfico', 'Result on the chart', 'Resultado en el gráfico'],
    settleToastText: ['Mostra um card com o lucro ou a perda quando uma operação encerra.', 'Shows a card with the profit or loss when a trade closes.', 'Muestra una tarjeta con la ganancia o la pérdida cuando se cierra una operación.'],
    settleSound: ['Som ao encerrar operação', 'Sound when a trade closes', 'Sonido al cerrar una operación'],
    settleSoundText: ['Um tom curto para resultado positivo, negativo ou neutro.', 'A short tone for a positive, negative or neutral result.', 'Un tono corto para resultado positivo, negativo o neutro.'],
    leaderboard: ['Aparecer na tabela de líderes', 'Appear on the leaderboard', 'Aparecer en la tabla de líderes'],
    leaderboardText: [
        'Mostra seu primeiro nome e a inicial do sobrenome no ranking. Desligado, você aparece como “Trader anônimo”.',
        'Shows your first name and last-name initial in the ranking. When off, you appear as “Anonymous trader”.',
        'Muestra tu nombre y la inicial de tu apellido en el ranking. Desactivado, apareces como “Trader anónimo”.',
    ],
    scaleTitle: ['Escala da interface', 'Interface scale', 'Escala de la interfaz'],
    scaleText: [
        'Aumenta ou diminui todos os elementos da plataforma, como o zoom do navegador. Vale para telas de computador; no celular, use o zoom do próprio aparelho.',
        'Makes every element of the platform bigger or smaller, like the browser zoom. Applies to computer screens; on a phone, use the device’s own zoom.',
        'Aumenta o reduce todos los elementos de la plataforma, como el zoom del navegador. Vale para pantallas de computadora; en el celular, usa el zoom del propio dispositivo.',
    ],
    chartTitle: ['Operações e informações no gráfico', 'Trades and information on the chart', 'Operaciones e información en el gráfico'],
    positionLines: ['Linha das operações abertas', 'Open trades line', 'Línea de operaciones abiertas'],
    positionLinesText: ['Linha pontilhada no preço de entrada de cada operação aberta no ativo.', 'Dotted line at the entry price of each open trade on the asset.', 'Línea punteada en el precio de entrada de cada operación abierta en el activo.'],
    stakeLabels: ['Valor da operação no gráfico', 'Trade amount on the chart', 'Monto de la operación en el gráfico'],
    stakeLabelsText: ['Mostra o valor investido junto da linha de entrada.', 'Shows the amount invested next to the entry line.', 'Muestra el monto invertido junto a la línea de entrada.'],
    shortcutsTitle: ['Atalhos do teclado', 'Keyboard shortcuts', 'Atajos de teclado'],
    shortcutsText: [
        'Funcionam na tela Negociar quando nenhum campo de texto está selecionado. Respeitam a confirmação antes de operar.',
        'They work on the Trade screen when no text field is selected. They respect the confirmation before trading.',
        'Funcionan en la pantalla Operar cuando ningún campo de texto está seleccionado. Respetan la confirmación antes de operar.',
    ],
    enableShortcuts: ['Ativar atalhos', 'Enable shortcuts', 'Activar atajos'],
    phone: ['Celular', 'Mobile', 'Celular'],
    random: ['Aleatória', 'Random', 'Aleatoria'],
    keySaved: ['Chave PIX salva', 'PIX key saved', 'Clave PIX guardada'],
    keySaveFailed: ['Não foi possível salvar a chave.', 'Could not save the key.', 'No se pudo guardar la clave.'],
    keyRemoveFailed: ['Não foi possível remover a chave.', 'Could not remove the key.', 'No se pudo quitar la clave.'],
    keysTitle: ['Chaves PIX para saque', 'PIX keys for withdrawals', 'Claves PIX para retiros'],
    keysText: ['Salve até 5 chaves registradas no seu CPF e escolha uma ao sacar, sem precisar digitar.', 'Save up to 5 keys registered under your CPF and pick one when withdrawing, without typing.', 'Guarda hasta 5 claves registradas a tu CPF y elige una al retirar, sin escribir.'],
    noKeys: ['Nenhuma chave salva ainda.', 'No keys saved yet.', 'Ninguna clave guardada aún.'],
    removeKey: ['Remover chave', 'Remove key', 'Quitar clave'],
    addKey: ['Adicionar chave', 'Add key', 'Añadir clave'],
    keyType: ['Tipo de chave', 'Key type', 'Tipo de clave'],
    key: ['Chave', 'Key', 'Clave'],
    nickname: ['Apelido (opcional)', 'Nickname (optional)', 'Apodo (opcional)'],
    nicknamePlaceholder: ['Ex.: Nubank', 'E.g. Nubank', 'Ej.: Nubank'],
    saveKey: ['Salvar chave', 'Save key', 'Guardar clave'],
    restored: ['Configurações restauradas', 'Settings restored', 'Ajustes restaurados'],
    restoredText: ['Todas as preferências voltaram ao padrão.', 'All preferences are back to default.', 'Todas las preferencias volvieron a los valores predeterminados.'],
    restoreFailed: ['Não foi possível restaurar.', 'Could not restore.', 'No se pudo restaurar.'],
    deletionReceived: ['Solicitação de exclusão recebida', 'Deletion request received', 'Solicitud de eliminación recibida'],
    deletionReceivedText: ['Nossa equipe vai concluir o processo e avisar por e-mail.', 'Our team will complete the process and let you know by email.', 'Nuestro equipo completará el proceso y te avisará por correo.'],
    actionFailed: ['Não foi possível concluir.', 'Could not complete.', 'No se pudo completar.'],
    restoreTitle: ['Restaurar configurações', 'Restore settings', 'Restaurar ajustes'],
    restoreText: [
        'Se algo na plataforma não estiver como você espera, volte todas as preferências de gráfico, operação, notificações e aparência ao padrão. Seus saldos e histórico não mudam.',
        'If something on the platform is not how you expect, return all chart, trading, notification and appearance preferences to default. Your balances and history do not change.',
        'Si algo en la plataforma no está como esperas, vuelve todas las preferencias de gráfico, operación, notificaciones y apariencia a los valores predeterminados. Tus saldos e historial no cambian.',
    ],
    restoreDefault: ['Restaurar padrão', 'Restore default', 'Restaurar predeterminados'],
    closeTitle: ['Fechamento temporário da conta', 'Temporary account closure', 'Cierre temporal de la cuenta'],
    closeText: [
        'Depois de fechada, não será possível entrar nem operar. Seus saldos ficam guardados e a conta pode ser reaberta pelo suporte. É preciso não ter operações abertas nem saques em andamento.',
        'Once closed, you will not be able to sign in or trade. Your balances are kept and support can reopen the account. You must have no open trades or withdrawals in progress.',
        'Una vez cerrada, no podrás entrar ni operar. Tus saldos quedan guardados y soporte puede reabrir la cuenta. No debes tener operaciones abiertas ni retiros en curso.',
    ],
    closeAccount: ['Fechar conta', 'Close account', 'Cerrar cuenta'],
    deleteTitle: ['Exclusão da conta e dos dados pessoais', 'Deletion of the account and personal data', 'Eliminación de la cuenta y de los datos personales'],
    deleteText: [
        'A exclusão é permanente. Antes de pedir, encerre as operações abertas e saque todo o saldo da conta real. Registros financeiros são mantidos pelo prazo exigido por lei.',
        'Deletion is permanent. Before requesting it, close your open trades and withdraw the full real-account balance. Financial records are kept for the period required by law.',
        'La eliminación es permanente. Antes de pedirla, cierra las operaciones abiertas y retira todo el saldo de la cuenta real. Los registros financieros se conservan por el plazo que exige la ley.',
    ],
    deletionRequested: ['Exclusão solicitada em {date}. Nossa equipe vai concluir o processo.', 'Deletion requested on {date}. Our team will complete the process.', 'Eliminación solicitada el {date}. Nuestro equipo completará el proceso.'],
    requestDeletion: ['Solicitar exclusão', 'Request deletion', 'Solicitar eliminación'],
    closeConfirm: ['Fechar sua conta?', 'Close your account?', '¿Cerrar tu cuenta?'],
    deleteConfirm: ['Solicitar exclusão da conta?', 'Request account deletion?', '¿Solicitar la eliminación de la cuenta?'],
    closeWarning: ['Você será desconectado de todos os dispositivos e só poderá voltar com a ajuda do suporte.', 'You will be signed out of every device and can only come back with support’s help.', 'Se cerrará tu sesión en todos los dispositivos y solo podrás volver con ayuda de soporte.'],
    deleteWarning: ['Depois de concluída, a exclusão não pode ser desfeita.', 'Once completed, the deletion cannot be undone.', 'Una vez completada, la eliminación no se puede deshacer.'],
    confirmPassword: ['Confirme com sua senha.', 'Confirm with your password.', 'Confirma con tu contraseña.'],
    password: ['Senha', 'Password', 'Contraseña'],
    cancel: ['Cancelar', 'Cancel', 'Cancelar'],
});
const t = translator(MESSAGES);

function errorMessage(error: unknown, fallback: string): string {
    return error instanceof ApiError ? (Object.values(error.errors)[0]?.[0] ?? error.message) : fallback;
}

function csrfHeader(): Record<string, string> {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);

    return {
        'X-XSRF-TOKEN': match ? decodeURIComponent(match[1]) : '',
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
    };
}

function initials(name: string): string {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join('');
}

export function AccountAvatar({ name, url, size = 32 }: { name: string; url: string | null | undefined; size?: number }) {
    const style = { width: size, height: size };

    if (url) {
        return <img src={url} alt="" style={style} className="shrink-0 rounded-full object-cover ring-1 ring-ink-600" />;
    }

    return (
        <span style={{ ...style, fontSize: Math.max(10, size * 0.34) }} className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent to-[#7fbf1f] font-bold text-on-accent">
            {initials(name) || <UserRound size={size * 0.5} />}
        </span>
    );
}

function useSaver() {
    const save = usePreferences((state) => state.save);
    const push = useToasts((state) => state.push);

    return (changes: Partial<Preferences>) =>
        save(changes).catch((error) =>
            push({
                tone: 'down',
                title: errorMessage(error, t('preferenceFailed')),
            }),
        );
}

/* ------------------------------------------------------------------ Dados pessoais */

export function IdentityCard({ account, onChanged }: { account: AccountOverview; onChanged: () => void }) {
    const push = useToasts((state) => state.push);
    const input = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);
    const { profile } = account;
    const name = `${profile.first_name} ${profile.last_name}`.trim();

    const upload = async (file: File) => {
        setBusy(true);
        const body = new FormData();
        body.append('photo', file);

        try {
            const response = await fetch('/api/v1/account/avatar', {
                method: 'POST',
                credentials: 'same-origin',
                headers: csrfHeader(),
                body,
            });
            const payload = await response.json().catch(() => null);

            if (!response.ok) {
                throw new ApiError(payload?.message ?? t('photoFailed'), response.status, null, payload?.errors ?? {});
            }

            push({ tone: 'up', title: t('photoUpdated') });
            onChanged();
            router.reload({ only: ['auth'] });
        } catch (error) {
            push({
                tone: 'down',
                title: errorMessage(error, t('photoFailed')),
            });
        } finally {
            setBusy(false);
        }
    };

    const remove = async () => {
        setBusy(true);

        try {
            await api('/account/avatar', { method: 'DELETE' });
            onChanged();
            router.reload({ only: ['auth'] });
        } finally {
            setBusy(false);
        }
    };

    const copyId = () => {
        navigator.clipboard
            ?.writeText(profile.profile_id)
            .then(() => push({ tone: 'info', title: t('idCopied') }))
            .catch(() => undefined);
    };

    return (
        <section className="panel overflow-hidden">
            <div className="relative flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:text-left">
                <div className="glow-backdrop absolute inset-0 opacity-60" aria-hidden="true" />
                <div className="relative">
                    <AccountAvatar name={name} url={profile.avatar_url} size={88} />
                    <button
                        type="button"
                        disabled={busy}
                        aria-label={t('uploadPhoto')}
                        className="absolute -right-1 -bottom-1 grid size-8 place-items-center rounded-full border border-ink-600 bg-ink-800 text-text-1 shadow-[var(--shadow-float)] transition-colors hover:bg-ink-700"
                        onClick={() => input.current?.click()}
                    >
                        <Camera size={15} aria-hidden="true" />
                    </button>
                    <input
                        ref={input}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = '';

                            if (file) void upload(file);
                        }}
                    />
                </div>
                <div className="relative min-w-0 flex-1">
                    <div className="truncate text-lg font-bold">{name}</div>
                    <div className="truncate text-[13px] text-text-2">{profile.email}</div>
                    <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-text-3 sm:justify-start">
                        <span>
                            {t('joined')} <span className="text-text-2">{profile.member_since ? formatDateTime(profile.member_since).split(',')[0] : '—'}</span>
                        </span>
                        <button type="button" className="inline-flex items-center gap-1 hover:text-text-1" onClick={copyId} title={t('copyId')}>
                            {t('profileId')} <span className="numeric text-text-2">{profile.profile_id}</span>
                            <Copy size={12} aria-hidden="true" />
                        </button>
                    </div>
                </div>
                <div className="relative flex gap-2">
                    <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => input.current?.click()}>
                        <Plus size={15} aria-hidden="true" />
                        {profile.avatar_url ? t('changePhoto') : t('sendPhoto')}
                    </button>
                    {profile.avatar_url && (
                        <button type="button" className="btn btn-ghost btn-sm" disabled={busy} aria-label={t('removePhoto')} onClick={() => void remove()}>
                            <Trash2 size={15} aria-hidden="true" />
                        </button>
                    )}
                </div>
            </div>
            <p className="border-t border-ink-800 px-6 py-3 text-xs text-text-3">{t('photoHint')}</p>
        </section>
    );
}

function monthLabel(month: string): string {
    const [year, number] = month.split('-').map(Number);
    const label = new Date(year, number - 1, 1).toLocaleDateString(activeIntl(), {
        month: 'long',
        year: 'numeric',
    });

    return label.charAt(0).toUpperCase() + label.slice(1);
}

export function StatementCard({ account }: { account: AccountOverview }) {
    const months = account.options.statement_months;
    const [month, setMonth] = useState(months[0] ?? '');
    const [wallet, setWallet] = useState<'demo' | 'real'>(account.profile.real_account ? 'real' : 'demo');

    return (
        <SettingsGroup title={t('statementTitle')} description={t('statementText')}>
            <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-44 flex-1">
                    <label className="label" htmlFor="statement-month">
                        {t('month')}
                    </label>
                    <select id="statement-month" className="field mt-1.5" value={month} onChange={(event) => setMonth(event.target.value)}>
                        {months.map((value) => (
                            <option key={value} value={value}>
                                {monthLabel(value)}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="min-w-36">
                    <label className="label" htmlFor="statement-wallet">
                        {t('account')}
                    </label>
                    <select id="statement-wallet" className="field mt-1.5" value={wallet} onChange={(event) => setWallet(event.target.value as 'demo' | 'real')}>
                        {account.profile.real_account && <option value="real">{t('realAccount')}</option>}
                        <option value="demo">{t('demoAccount')}</option>
                    </select>
                </div>
                <a className="btn btn-primary" href={`/conta/extrato?mes=${month}&conta=${wallet}`} download>
                    <Download size={16} aria-hidden="true" />
                    {t('downloadStatement')}
                </a>
            </div>
        </SettingsGroup>
    );
}

/* ------------------------------------------------------------------ Notificações */

export function NotificationsTab() {
    const preferences = usePreferences((state) => state.preferences);
    const update = useSaver();

    return (
        <div className="flex flex-col gap-4">
            <SettingsGroup title={t('emailTitle')} description={t('emailText')}>
                <div className="divide-y divide-ink-800">
                    <Switch
                        label={t('transactions')}
                        description={t('transactionsText')}
                        checked={preferences.email_transactions}
                        onChange={(email_transactions) => void update({ email_transactions })}
                    />
                    <Switch label={t('news')} description={t('newsText')} checked={preferences.email_product_news} onChange={(email_product_news) => void update({ email_product_news })} />
                    <Switch
                        label={t('offers')}
                        description={t('offersText')}
                        checked={preferences.email_promotions}
                        onChange={(email_promotions) => void update({ email_promotions })}
                    />
                </div>
            </SettingsGroup>
            <SettingsGroup title={t('onPlatform')}>
                <div className="divide-y divide-ink-800">
                    <Switch
                        label={t('settleToast')}
                        description={t('settleToastText')}
                        checked={preferences.notify_settlement_toast}
                        onChange={(notify_settlement_toast) => void update({ notify_settlement_toast })}
                    />
                    <Switch
                        label={t('settleSound')}
                        description={t('settleSoundText')}
                        checked={preferences.sound_on_settlement}
                        onChange={(sound_on_settlement) => {
                            void update({ sound_on_settlement });

                            if (sound_on_settlement) playResultTone('won');
                        }}
                    />
                    <Switch
                        label={t('leaderboard')}
                        description={t('leaderboardText')}
                        checked={preferences.show_on_leaderboard}
                        onChange={(show_on_leaderboard) => void update({ show_on_leaderboard })}
                    />
                </div>
            </SettingsGroup>
        </div>
    );
}

/* ------------------------------------------------------------------ Negociação: aparência, gráfico e teclado */

export function InterfaceGroup({ scales }: { scales: number[] }) {
    const preferences = usePreferences((state) => state.preferences);
    const update = useSaver();

    return (
        <SettingsGroup title={t('scaleTitle')} description={t('scaleText')}>
            <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label={t('scaleTitle')}>
                {scales.map((scale) => (
                    <button
                        key={scale}
                        type="button"
                        role="radio"
                        aria-checked={preferences.interface_scale === scale}
                        className={`numeric flex h-11 items-center justify-center gap-2 rounded-lg border text-[13px] transition-colors ${preferences.interface_scale === scale ? 'border-accent bg-accent-soft text-text-1' : 'border-ink-700 text-text-2 hover:border-ink-600'}`}
                        onClick={() => void update({ interface_scale: scale })}
                    >
                        <span className={`size-3 rounded-full border-2 ${preferences.interface_scale === scale ? 'border-accent bg-accent' : 'border-ink-600'}`} aria-hidden="true" />
                        {scale}%
                    </button>
                ))}
            </div>
        </SettingsGroup>
    );
}

export function ChartDisplayGroup() {
    const preferences = usePreferences((state) => state.preferences);
    const update = useSaver();

    return (
        <SettingsGroup title={t('chartTitle')}>
            <div className="divide-y divide-ink-800">
                <Switch
                    label={t('positionLines')}
                    description={t('positionLinesText')}
                    checked={preferences.chart_position_lines}
                    onChange={(chart_position_lines) => void update({ chart_position_lines })}
                />
                <Switch
                    label={t('stakeLabels')}
                    description={t('stakeLabelsText')}
                    checked={preferences.chart_stake_labels}
                    disabled={!preferences.chart_position_lines}
                    onChange={(chart_stake_labels) => void update({ chart_stake_labels })}
                />
            </div>
        </SettingsGroup>
    );
}

export function ShortcutsGroup() {
    const preferences = usePreferences((state) => state.preferences);
    const update = useSaver();

    return (
        <SettingsGroup title={t('shortcutsTitle')} description={t('shortcutsText')}>
            <Switch label={t('enableShortcuts')} checked={preferences.keyboard_shortcuts} onChange={(keyboard_shortcuts) => void update({ keyboard_shortcuts })} />
            <ul className={`mt-3 grid gap-2 sm:grid-cols-2 ${preferences.keyboard_shortcuts ? '' : 'opacity-50'}`}>
                {SHORTCUTS.map((shortcut) => (
                    <li key={shortcut.label} className="flex items-center justify-between gap-3 rounded-lg border border-ink-800 bg-ink-950 px-3 py-2 text-[13px]">
                        <span className="text-text-2">{shortcut.label}</span>
                        <span className="flex gap-1">
                            {shortcut.keys.map((key) => (
                                <kbd key={key} className="numeric rounded-md border border-ink-600 bg-ink-800 px-1.5 py-0.5 text-[11px] text-text-1 shadow-[0_1px_0_0_var(--color-ink-600)]">
                                    {key}
                                </kbd>
                            ))}
                        </span>
                    </li>
                ))}
            </ul>
        </SettingsGroup>
    );
}

/* ------------------------------------------------------------------ Métodos de pagamento */

const KEY_TYPE_LABELS: Record<string, string> = {
    cpf: 'CPF',
    email: 'E-mail',
    get phone() {
        return t('phone');
    },
    get random() {
        return t('random');
    },
};

export function PaymentMethodsTab({ account, onChanged }: { account: AccountOverview; onChanged: () => void }) {
    const push = useToasts((state) => state.push);
    const [type, setType] = useState('cpf');
    const [key, setKey] = useState('');
    const [label, setLabel] = useState('');
    const [busy, setBusy] = useState(false);
    const keys: SavedPixKey[] = account.pix_keys;

    const add = async (event: FormEvent) => {
        event.preventDefault();
        setBusy(true);

        try {
            await api('/pix-keys', {
                method: 'POST',
                body: { type, key, label: label || null },
            });
            setKey('');
            setLabel('');
            push({ tone: 'up', title: t('keySaved') });
            onChanged();
        } catch (error) {
            push({
                tone: 'down',
                title: errorMessage(error, t('keySaveFailed')),
            });
        } finally {
            setBusy(false);
        }
    };

    const remove = async (id: number) => {
        try {
            await api(`/pix-keys/${id}`, { method: 'DELETE' });
            onChanged();
        } catch (error) {
            push({
                tone: 'down',
                title: errorMessage(error, t('keyRemoveFailed')),
            });
        }
    };

    return (
        <div className="flex flex-col gap-4">
            <SettingsGroup title={t('keysTitle')} description={t('keysText')}>
                {keys.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-ink-700 p-4 text-center text-[13px] text-text-3">{t('noKeys')}</p>
                ) : (
                    <ul className="flex flex-col gap-2">
                        {keys.map((item) => (
                            <li key={item.id} className="flex items-center gap-3 rounded-xl border border-ink-800 bg-ink-950 p-3">
                                <span className="icon-tile size-9 shrink-0 !rounded-lg">
                                    <KeyRound size={16} aria-hidden="true" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <div className="truncate text-[13px] font-semibold">{item.label || KEY_TYPE_LABELS[item.type]}</div>
                                    <div className="numeric truncate text-xs text-text-3">
                                        {KEY_TYPE_LABELS[item.type]} · {item.masked}
                                    </div>
                                </div>
                                <button type="button" className="grid size-8 place-items-center rounded-lg text-text-3 hover:bg-ink-800 hover:text-down" aria-label={t('removeKey')} onClick={() => void remove(item.id)}>
                                    <Trash2 size={15} aria-hidden="true" />
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </SettingsGroup>
            <SettingsGroup title={t('addKey')}>
                <form className="flex flex-col gap-3" onSubmit={(event) => void add(event)}>
                    <div className="segmented flex w-full" role="group" aria-label={t('keyType')}>
                        {account.options.pix_key_types.map((value) => (
                            <button key={value} type="button" className="chip flex-1 !px-0 text-[12px]" aria-pressed={type === value} onClick={() => setType(value)}>
                                {KEY_TYPE_LABELS[value] ?? value}
                            </button>
                        ))}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                        <TextField id="pix-key" label={t('key')} autoComplete="off" value={key} onChange={(event) => setKey(event.target.value)} required />
                        <TextField id="pix-label" label={t('nickname')} maxLength={40} placeholder={t('nicknamePlaceholder')} value={label} onChange={(event) => setLabel(event.target.value)} />
                    </div>
                    <div>
                        <button type="submit" className="btn btn-primary" disabled={busy || key.trim() === ''}>
                            {t('saveKey')}
                        </button>
                    </div>
                </form>
            </SettingsGroup>
        </div>
    );
}

/* ------------------------------------------------------------------ Definições da conta */

type PasswordAction = 'close' | 'delete' | null;

export function AccountActionsTab({ account, onChanged }: { account: AccountOverview; onChanged: () => void }) {
    const push = useToasts((state) => state.push);
    const replace = usePreferences((state) => state.replace);
    const [action, setAction] = useState<PasswordAction>(null);
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string>();
    const [busy, setBusy] = useState(false);

    const reset = async () => {
        try {
            const response = await api<{ preferences: Preferences }>('/account/preferences/reset', { method: 'POST' });
            replace(response.preferences);
            push({
                tone: 'up',
                title: t('restored'),
                detail: t('restoredText'),
            });
            onChanged();
        } catch (failure) {
            push({
                tone: 'down',
                title: errorMessage(failure, t('restoreFailed')),
            });
        }
    };

    const confirm = async (event: FormEvent) => {
        event.preventDefault();
        setBusy(true);
        setError(undefined);

        try {
            if (action === 'close') {
                await api('/account/close', {
                    method: 'POST',
                    body: { password },
                });
                window.location.href = '/';

                return;
            }

            await api('/account/deletion-request', {
                method: 'POST',
                body: { password },
            });
            push({
                tone: 'info',
                title: t('deletionReceived'),
                detail: t('deletionReceivedText'),
            });
            setAction(null);
            onChanged();
        } catch (failure) {
            setError(errorMessage(failure, t('actionFailed')));
        } finally {
            setBusy(false);
            setPassword('');
        }
    };

    const requested = account.profile.deletion_requested_at;

    return (
        <div className="flex flex-col gap-4">
            <SettingsGroup
                title={t('restoreTitle')}
                description={t('restoreText')}
            >
                <button type="button" className="btn btn-ghost" onClick={() => void reset()}>
                    {t('restoreDefault')}
                </button>
            </SettingsGroup>

            <SettingsGroup
                title={t('closeTitle')}
                description={t('closeText')}
            >
                <button type="button" className="btn btn-ghost" onClick={() => setAction('close')}>
                    {t('closeAccount')}
                </button>
            </SettingsGroup>

            <SettingsGroup
                title={t('deleteTitle')}
                description={t('deleteText')}
            >
                {requested ? (
                    <p className="flex items-center gap-2 rounded-xl border border-demo/30 bg-demo-soft p-3 text-[13px] text-text-1">
                        <ShieldAlert size={16} className="shrink-0 text-demo" aria-hidden="true" />
                        {t('deletionRequested', { date: formatDateTime(requested) })}
                    </p>
                ) : (
                    <button type="button" className="btn btn-danger" onClick={() => setAction('delete')}>
                        {t('requestDeletion')}
                    </button>
                )}
            </SettingsGroup>

            <Modal open={action !== null} title={action === 'close' ? t('closeConfirm') : t('deleteConfirm')} onClose={() => setAction(null)}>
                <form onSubmit={(event) => void confirm(event)} className="flex flex-col gap-4">
                    <p className="text-[13px] leading-relaxed text-text-2">
                        {action === 'close' ? t('closeWarning') : t('deleteWarning')} {t('confirmPassword')}
                    </p>
                    <TextField id="confirm-password" label={t('password')} type="password" autoComplete="current-password" value={password} error={error} onChange={(event) => setPassword(event.target.value)} required />
                    <div className="flex justify-end gap-2">
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAction(null)}>
                            {t('cancel')}
                        </button>
                        <button type="submit" className="btn btn-danger btn-sm" disabled={busy || password === ''}>
                            {action === 'close' ? t('closeAccount') : t('requestDeletion')}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
