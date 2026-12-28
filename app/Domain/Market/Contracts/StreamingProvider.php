<?php

namespace App\Domain\Market\Contracts;

use App\Domain\Market\Data\QuoteData;
use App\Domain\Market\Data\TradeData;
use App\Domain\Market\ProviderUnavailable;

/**
 * A provider that also pushes its prices over a WebSocket, consumed by market:stream.
 */
interface StreamingProvider extends MarketDataProvider
{
    /**
     * @param  list<string>  $providerSymbols
     */
    public function streamUrl(array $providerSymbols): string;

    /**
     * @return array<string, string> Headers sent when the connection opens.
     */
    public function streamHeaders(): array;

    /**
     * One message as a quote or a trade, or null when it carries neither.
     */
    public function parseStreamMessage(string $message): QuoteData|TradeData|null;

    /**
     * Local clock minus provider clock.
     *
     * @throws ProviderUnavailable
     */
    public function clockSkewMilliseconds(): int;
}
