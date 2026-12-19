<?php

namespace App\Domain\Support;

use App\Domain\Promotions\BonusService;
use App\Domain\Support\Data\LookupResult;
use App\Domain\Support\Data\SupportContext;
use App\Domain\Support\Data\ToolCall;
use App\Enums\DepositStatus;
use App\Enums\Environment;
use App\Enums\TradeResult;
use App\Enums\WithdrawalStatus;
use App\Models\BonusGrant;
use App\Models\Deposit;
use App\Models\TradingPosition;
use App\Models\User;
use App\Models\Withdrawal;
use App\Support\Money;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * The client's own records, read-only. The client always comes from the
 * session (SupportContext): no argument of the model can name one. Nothing
 * here returns a name, document, e-mail, phone or PIX key.
 */
class AccountLookups
{
    public const MAX_ROWS = 10;

    private const DEFAULT_ROWS = 5;

    private const MAX_DAYS = 365;

    /** What each status means, so the model explains it instead of guessing. */
    private const DEPOSIT_STATUS = [
        'pending' => 'waiting for the PIX payment',
        'completed' => 'confirmed and credited',
        'review' => 'paid, held for review before any credit',
        'failed' => 'not completed',
        'expired' => 'the QR code expired without payment',
        'refunded' => 'refunded',
        'charged_back' => 'disputed',
    ];

    private const DEPOSIT_REVIEW = [
        'payer_mismatch' => 'paid from a CPF different from the account holder',
        'amount_mismatch' => 'amount paid differs from the amount charged',
        'currency_mismatch' => 'currency differs from the one charged',
    ];

    private const WITHDRAWAL_STATUS = [
        'requested' => 'under review, the client can still cancel it',
        'sending' => 'approved, being sent',
        'processing' => 'in transfer, waiting for the bank',
        'completed' => 'completed',
        'failed' => 'failed, amount returned to the balance',
        'rejected' => 'declined, amount returned to the balance',
        'canceled' => 'canceled, amount returned to the balance',
    ];

    public function __construct(
        private BonusService $bonuses,
        private PlatformLookups $platform,
    ) {}

    public function trades(ToolCall $call, SupportContext $context): LookupResult
    {
        $environment = match ($call->text('account')) {
            'demo' => Environment::Demo,
            'real' => Environment::Real,
            default => $context->environment,
        };
        $wallet = $context->user->findWallet($environment);

        if ($wallet === null) {
            return new LookupResult(['account' => $environment->value, 'error' => 'The customer does not have this account.']);
        }

        $assetTerm = $call->text('asset');
        $assets = $assetTerm === null ? null : $this->platform->findAssets($assetTerm);

        if ($assets !== null && $assets->isEmpty()) {
            return new LookupResult(['error' => 'No asset with this name.']);
        }

        $days = $call->positive('days', self::MAX_DAYS);
        $outcome = $call->text('result');
        $result = TradeResult::tryFrom((string) $outcome);

        $query = TradingPosition::query()
            ->where('user_id', $context->user->id)
            ->inWallet($wallet)
            ->when($assets !== null, fn (Builder $query) => $query->whereIn('asset_id', $assets->pluck('id')))
            ->when($days !== null, fn (Builder $query) => $query->where('opened_at', '>=', now()->subDays($days)))
            ->when($outcome === 'open', fn (Builder $query) => $query->whereNull('result'))
            ->when($result !== null, fn (Builder $query) => $query->where('result', $result));

        $totals = (clone $query)->toBase()
            ->selectRaw('COUNT(*) as trades, SUM(CASE WHEN result = ? THEN 1 ELSE 0 END) as won, SUM(CASE WHEN result = ? THEN 1 ELSE 0 END) as lost', [TradeResult::Won->value, TradeResult::Lost->value])
            ->selectRaw('SUM(CASE WHEN returned_cents IS NOT NULL THEN returned_cents - stake_cents ELSE 0 END) as net_cents')
            ->first();

        $positions = $query->with(['asset', 'order'])->orderByDesc('opened_at')->orderByDesc('id')->limit($call->positive('limit', self::MAX_ROWS) ?? self::DEFAULT_ROWS)->get();

        return new LookupResult(
            forModel: [
                'account' => $environment->value,
                'period' => $days === null ? 'all time' : "last {$days} days",
                'only_with_result' => $result?->value ?? ($outcome === 'open' ? 'open' : 'any'),
                'total_trades' => (int) $totals->trades,
                'won' => (int) $totals->won,
                'lost' => (int) $totals->lost,
                'net_result' => self::signed((int) $totals->net_cents),
                'trades' => $positions->map(fn (TradingPosition $position): array => [
                    'asset' => trim("{$position->asset?->symbol} {$position->asset?->name}"),
                    'direction' => strtoupper($position->direction->value),
                    'amount' => Money::format($position->stake_cents),
                    'opened_at' => $context->localTime($position->opened_at),
                    'expires_at' => $context->localTime($position->expires_at),
                    'duration' => KnowledgeBase::duration($position->order->duration_seconds),
                    'entry_price' => self::price($position->entry_price),
                    'closing_price' => self::price($position->close_price),
                    'result' => $position->result?->value ?? 'open',
                    'profit_or_loss' => $position->resultCents() === null ? null : self::signed($position->resultCents()),
                ])->all(),
            ],
            card: $positions->isEmpty() ? null : [
                'type' => 'trades',
                'account' => $environment->value,
                'total' => (int) $totals->trades,
                'items' => $positions->map(fn (TradingPosition $position): array => [
                    'id' => $position->id,
                    'symbol' => $position->asset?->symbol,
                    'direction' => $position->direction->value,
                    'stake_cents' => $position->stake_cents,
                    'result' => $position->result?->value,
                    'result_cents' => $position->resultCents(),
                    'opened_at' => $position->opened_at->toIso8601ZuluString(),
                ])->all(),
            ],
        );
    }

    public function balance(SupportContext $context): LookupResult
    {
        $accounts = [];

        foreach ([Environment::Real, Environment::Demo] as $environment) {
            $wallet = $context->user->findWallet($environment);

            if ($wallet === null) {
                continue;
            }

            $balance = $wallet->balance();
            $accounts[] = [
                'account' => $environment->value,
                'available_cents' => $balance->availableCents,
                'reserved_cents' => $balance->reservedCents,
                'withdrawable_cents' => $environment === Environment::Real ? $this->bonuses->realAvailableCents($wallet) : null,
            ];
        }

        return new LookupResult(
            forModel: [
                'account_on_screen' => $context->environment->value,
                'accounts' => array_map(fn (array $account): array => [
                    'account' => $account['account'],
                    'available' => Money::format($account['available_cents']),
                    'held_in_open_trades_or_withdrawals' => Money::format($account['reserved_cents']),
                    'can_be_withdrawn' => $account['withdrawable_cents'] === null ? 'never, it is virtual money' : Money::format($account['withdrawable_cents']),
                ], $accounts),
            ],
            card: $accounts === [] ? null : ['type' => 'balance', 'accounts' => $accounts],
        );
    }

    public function deposits(ToolCall $call, SupportContext $context): LookupResult
    {
        $deposits = $this->recent($context->user->deposits(), $call);

        return new LookupResult(
            forModel: ['deposits' => $deposits->map(fn (Deposit $deposit): array => array_filter([
                'amount' => Money::format($deposit->amount_cents),
                'created_at' => $context->localTime($deposit->created_at?->toImmutable()),
                'credited_at' => $context->localTime($deposit->credited_at),
                'status' => self::DEPOSIT_STATUS[$deposit->status->value],
                'review_reason' => $deposit->status === DepositStatus::Review ? (self::DEPOSIT_REVIEW[$deposit->review_reason] ?? 'awaiting verification') : null,
            ]))->all()],
            card: $this->paymentsCard('deposits', $deposits),
        );
    }

    public function withdrawals(ToolCall $call, SupportContext $context): LookupResult
    {
        $withdrawals = $this->recent($context->user->withdrawals(), $call);

        return new LookupResult(
            forModel: ['withdrawals' => $withdrawals->map(fn (Withdrawal $withdrawal): array => array_filter([
                'amount' => Money::format($withdrawal->amount_cents),
                'requested_at' => $context->localTime($withdrawal->created_at?->toImmutable()),
                'completed_at' => $context->localTime($withdrawal->completed_at),
                'status' => self::WITHDRAWAL_STATUS[$withdrawal->status->value],
                'received_after_fee' => $withdrawal->status === WithdrawalStatus::Completed && $withdrawal->received_cents !== null ? Money::format($withdrawal->received_cents) : null,
            ]))->all()],
            card: $this->paymentsCard('withdrawals', $withdrawals),
        );
    }

    public function bonuses(SupportContext $context): LookupResult
    {
        $grants = $this->bonuses->activeGrants($context->user);

        return new LookupResult(
            forModel: ['bonuses_in_progress' => $grants->map(fn (BonusGrant $grant): array => [
                'coupon' => $grant->promotion?->code,
                'bonus' => Money::format($grant->bonus_cents),
                'bonus_balance' => Money::format($grant->balance_cents),
                'volume_required' => Money::format($grant->required_turnover_cents),
                'volume_done' => Money::format($grant->turnover_cents),
                'volume_missing' => Money::format(max(0, $grant->required_turnover_cents - $grant->turnover_cents)),
            ])->all()],
            card: $grants->isEmpty() ? null : ['type' => 'bonuses', 'items' => $grants->map(fn (BonusGrant $grant): array => [
                'id' => $grant->id,
                'code' => $grant->promotion?->code,
                'bonus_cents' => $grant->bonus_cents,
                'turnover_cents' => $grant->turnover_cents,
                'required_turnover_cents' => $grant->required_turnover_cents,
            ])->all()],
        );
    }

    /**
     * @template TPayment of Deposit|Withdrawal
     *
     * @param  HasMany<TPayment, User>  $payments
     * @return Collection<int, TPayment>
     */
    private function recent(HasMany $payments, ToolCall $call): Collection
    {
        $days = $call->positive('days', self::MAX_DAYS);

        return $payments
            ->when($days !== null, fn (Builder $query) => $query->where('created_at', '>=', now()->subDays($days)))
            ->orderByDesc('id')
            ->limit($call->positive('limit', self::MAX_ROWS) ?? self::DEFAULT_ROWS)
            ->get();
    }

    /**
     * @param  Collection<int, Deposit>|Collection<int, Withdrawal>  $payments
     * @return array<string, mixed>|null
     */
    private function paymentsCard(string $type, Collection $payments): ?array
    {
        return $payments->isEmpty() ? null : ['type' => $type, 'items' => $payments->map(fn (Deposit|Withdrawal $payment): array => [
            'id' => $payment->public_id,
            'amount_cents' => $payment->amount_cents,
            'status' => $payment->status->value,
            'created_at' => $payment->created_at?->toIso8601ZuluString(),
        ])->all()];
    }

    private static function signed(int $cents): string
    {
        return ($cents > 0 ? '+' : ($cents < 0 ? '-' : '')).Money::format(abs($cents));
    }

    private static function price(?string $price): ?string
    {
        return $price === null || ! str_contains($price, '.') ? $price : rtrim(rtrim($price, '0'), '.');
    }
}
