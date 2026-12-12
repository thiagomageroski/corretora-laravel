<?php

namespace App\Domain\Market;

use App\Models\Asset;
use Illuminate\Support\Collection;

/**
 * Biggest 24-hour moves among active assets with a recent real quote.
 */
class MarketMovers
{
    private const MAX_QUOTE_AGE_MINUTES = 10;

    /**
     * @return array{gainers: Collection<int, Asset>, losers: Collection<int, Asset>}
     */
    public function top(int $perSide): array
    {
        $ranked = Asset::query()
            ->active()
            ->with(['quote', 'category'])
            ->whereHas('quote', fn ($query) => $query->where('received_at', '>=', now('UTC')->subMinutes(self::MAX_QUOTE_AGE_MINUTES)))
            ->get()
            ->filter(fn (Asset $asset): bool => (float) $asset->quote->open_24h > 0)
            ->sortByDesc(fn (Asset $asset): float => ((float) $asset->quote->price - (float) $asset->quote->open_24h) / (float) $asset->quote->open_24h)
            ->values();

        return [
            'gainers' => $ranked->take($perSide)->values(),
            'losers' => $ranked->reverse()->take($perSide)->values(),
        ];
    }
}
