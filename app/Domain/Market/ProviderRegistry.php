<?php

namespace App\Domain\Market;

use App\Domain\Market\Contracts\MarketDataProvider;
use App\Domain\Market\Providers\BinanceProvider;
use App\Domain\Market\Providers\ForexLabProvider;
use App\Domain\Market\Providers\ReaforexProvider;
use App\Domain\Market\Providers\TwelveDataProvider;

class ProviderRegistry
{
    public function __construct(
        private BinanceProvider $binance,
        private TwelveDataProvider $twelveData,
        private ForexLabProvider $forexLab,
        private ReaforexProvider $reaforex,
    ) {}

    public function find(?string $code): ?MarketDataProvider
    {
        return match ($code) {
            'binance' => $this->binance,
            'twelvedata' => $this->twelveData,
            'forexlab' => $this->forexLab,
            'reaforex' => $this->reaforex,
            default => null,
        };
    }

    /**
     * Whether the provider's prices come from a model instead of a market.
     */
    public function isSimulated(?string $code): bool
    {
        return (bool) config("market.providers.{$code}.simulated", false);
    }

    /**
     * Simulated prices stay on the demo account unless real money is explicitly allowed.
     */
    public function allowsRealMoney(?string $code): bool
    {
        return ! $this->isSimulated($code) || (bool) config("market.providers.{$code}.allow_real_money", false);
    }
}
