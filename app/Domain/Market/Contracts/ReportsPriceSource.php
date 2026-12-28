<?php

namespace App\Domain\Market\Contracts;

use App\Domain\Market\ProviderUnavailable;
use Carbon\CarbonImmutable;

/**
 * A provider that prices a symbol from more than one source, switching between
 * them over time. Prices from two sources can differ a little, so a contract
 * whose source changed between entry and expiry is not decided by them.
 */
interface ReportsPriceSource
{
    /**
     * The source behind the last price before the given instant, for example
     * "gmo", or null when the provider cannot tell.
     *
     * @throws ProviderUnavailable
     */
    public function sourceBefore(string $providerSymbol, CarbonImmutable $instant): ?string;
}
