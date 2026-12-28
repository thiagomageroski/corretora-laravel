<?php

namespace App\Domain\Trading;

use App\Domain\Audit\AuditLogger;
use App\Domain\Market\Contracts\ReportsPriceSource;
use App\Domain\Market\Data\PricePoint;
use App\Domain\Market\ProviderRegistry;
use App\Domain\Market\ProviderUnavailable;
use App\Domain\Promotions\BonusService;
use App\Domain\Wallet\LedgerService;
use App\Enums\Environment;
use App\Enums\LedgerEntryType;
use App\Enums\TradeDirection;
use App\Enums\TradeResult;
use App\Events\PositionChanged;
use App\Models\TradingExecution;
use App\Models\TradingPosition;
use App\Models\Wallet;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Settles an expired contract once, following rules_version 1:
 * the close is the last price before expiry, and a position with no reference
 * price after the grace period is voided and refunded. So is one whose price
 * came from a different source at entry and at expiry: the small gap between
 * two sources must not decide a contract.
 */
class SettlePosition
{
    private const PRICE_SCALE = 10;

    public function __construct(
        private ProviderRegistry $providers,
        private LedgerService $ledger,
        private AuditLogger $audit,
        private BonusService $bonuses,
    ) {}

    /**
     * @return bool Whether the position is settled after this call.
     */
    public function handle(TradingPosition $position, ?CarbonImmutable $now = null): bool
    {
        $now ??= CarbonImmutable::now('UTC');

        if ($position->result !== null) {
            return true;
        }

        if ($position->expires_at->isAfter($now)) {
            return false;
        }

        $close = $this->fetchClose($position);
        $sourceChanged = $close === null ? false : $this->sourceChanged($position);

        // Without knowing the sources, the close is not trusted yet: retry, and void after the grace period.
        if ($sourceChanged === null) {
            $close = null;
        }

        if ($close === null && $now->lessThan($position->expires_at->addSeconds((int) config('platform.trading.settlement_grace_seconds')))) {
            return false;
        }

        $voidReason = $sourceChanged === true ? 'source_changed' : 'no_reference_price';

        $settled = DB::transaction(function () use ($position, $close, $now, $sourceChanged, $voidReason): ?TradingPosition {
            $locked = TradingPosition::query()->whereKey($position->id)->lockForUpdate()->firstOrFail();

            return $locked->result === null ? $this->settle($locked, $sourceChanged === true ? null : $close, $now, $voidReason) : null;
        });

        if ($settled !== null) {
            $this->announce($settled);
        }

        return true;
    }

    private function settle(TradingPosition $position, ?PricePoint $close, CarbonImmutable $now, string $voidReason): TradingPosition
    {
        $result = $close === null ? TradeResult::Voided : $this->resultFor($position, $close->price);
        $returnedCents = $this->returnedCents($position, $result);
        $fullReturnCents = $returnedCents;

        if ($result === TradeResult::Won && $position->wallet->account->environment === Environment::Demo) {
            $returnedCents = $this->withinDemoLimit($position, $returnedCents);
        }

        $position->update([
            'close_price' => $close?->price,
            'close_source' => $close?->source,
            'close_source_at' => $close?->at,
            'result' => $result,
            'returned_cents' => $returnedCents,
            'void_reason' => $close === null ? $voidReason : null,
            'settled_at' => $now,
        ]);

        $this->ledger->post(
            wallet: $position->wallet,
            type: LedgerEntryType::PositionSettlement,
            availableDeltaCents: $returnedCents,
            reservedDeltaCents: -$position->stake_cents,
            idempotencyKey: "position:{$position->id}:settlement",
            reference: $position,
        );

        $this->bonuses->settle($position);

        TradingExecution::query()->create([
            'position_id' => $position->id,
            'event' => 'settled',
            'payload' => [
                'result' => $result->value,
                'entry_price' => $position->entry_price,
                'close_price' => $close?->price,
                'close_source' => $close?->source,
                'close_source_at' => $close?->at->toIso8601ZuluString('millisecond'),
                'returned_cents' => $returnedCents,
                ...($close === null ? ['void_reason' => $voidReason] : []),
                ...($returnedCents < $fullReturnCents ? ['demo_limit_cents' => (int) config('platform.demo.max_balance_cents'), 'uncapped_returned_cents' => $fullReturnCents] : []),
            ],
            'created_at' => $now,
        ]);

        $this->audit->record('trading.position_settled', $position, context: ['result' => $result->value]);

        return $position;
    }

    private function resultFor(TradingPosition $position, string $closePrice): TradeResult
    {
        $comparison = bccomp($closePrice, (string) $position->entry_price, self::PRICE_SCALE);

        return match (true) {
            $comparison === 0 => TradeResult::Neutral,
            $position->direction === TradeDirection::Call => $comparison > 0 ? TradeResult::Won : TradeResult::Lost,
            default => $comparison < 0 ? TradeResult::Won : TradeResult::Lost,
        };
    }

    /**
     * The demo balance stops at its ceiling: a win pays only up to it, and
     * never less than the stake back, so a winning trade cannot lose money.
     */
    private function withinDemoLimit(TradingPosition $position, int $returnedCents): int
    {
        Wallet::query()->whereKey($position->wallet_id)->lockForUpdate()->firstOrFail();
        $balance = $position->wallet->balance();
        $roomCents = (int) config('platform.demo.max_balance_cents') - ($balance->availableCents + $balance->reservedCents - $position->stake_cents);

        return max($position->stake_cents, min($returnedCents, $roomCents));
    }

    private function returnedCents(TradingPosition $position, TradeResult $result): int
    {
        return match ($result) {
            TradeResult::Won => $position->stake_cents + intdiv($position->stake_cents * $position->payout_rate_bps, 10_000),
            TradeResult::Lost => 0,
            TradeResult::Neutral, TradeResult::Voided => $position->stake_cents,
        };
    }

    private function fetchClose(TradingPosition $position): ?PricePoint
    {
        $asset = $position->asset;
        $provider = $this->providers->find($asset->provider_code);

        if ($provider === null) {
            return null;
        }

        try {
            return $provider->priceBefore((string) $asset->provider_symbol, $position->expires_at);
        } catch (ProviderUnavailable $exception) {
            Log::warning('Close price unavailable', ['position' => $position->id, 'error' => $exception->getMessage()]);

            return null;
        }
    }

    /**
     * Whether the price source switched between entry and expiry; null when the
     * provider could not tell.
     */
    private function sourceChanged(TradingPosition $position): ?bool
    {
        $asset = $position->asset;
        $provider = $this->providers->find($asset->provider_code);

        if (! $provider instanceof ReportsPriceSource) {
            return false;
        }

        try {
            // One second after the entry quote, so the second asked for is the one that holds it.
            $atEntry = $provider->sourceBefore((string) $asset->provider_symbol, $position->entry_source_at->addSecond());
            $atExpiry = $provider->sourceBefore((string) $asset->provider_symbol, $position->expires_at);
        } catch (ProviderUnavailable $exception) {
            Log::warning('Price source unavailable', ['position' => $position->id, 'error' => $exception->getMessage()]);

            return null;
        }

        if ($atEntry === null || $atExpiry === null) {
            return null;
        }

        return $atEntry !== $atExpiry;
    }

    private function announce(TradingPosition $position): void
    {
        try {
            PositionChanged::dispatch($position->user_id, $position->id);
        } catch (Throwable $exception) {
            Log::warning('Position broadcast failed', ['position' => $position->id, 'error' => $exception->getMessage()]);
        }
    }
}
