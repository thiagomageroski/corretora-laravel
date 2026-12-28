<?php

namespace App\Domain\Market;

use App\Domain\Market\Contracts\MarketDataProvider;
use App\Domain\Market\Providers\BinanceProvider;
use App\Domain\Market\Providers\ForexLabProvider;
use App\Domain\Market\Providers\ReaforexProvider;
use App\Domain\Market\Providers\TwelveDataProvider;
use App\Models\Asset;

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
     * Providers whose assets can be traded: a live feed plus the price at the second of expiry.
     *
     * @return list<string>
     */
    public function tradableCodes(): array
    {
        return Asset::query()->active()->whereNotNull('provider_code')->distinct()->pluck('provider_code')
            ->filter(function (string $code): bool {
                $provider = $this->find($code);

                return $provider !== null && $provider->isConfigured() && $provider->supportsSimulatedTrading();
            })
            ->values()
            ->all();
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
