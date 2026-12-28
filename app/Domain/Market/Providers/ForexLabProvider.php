<?php

namespace App\Domain\Market\Providers;

use App\Domain\Market\Contracts\MarketDataProvider;
use App\Domain\Market\Contracts\ReportsPriceSource;
use App\Domain\Market\Data\CandleData;
use App\Domain\Market\Data\PricePoint;
use App\Domain\Market\Data\QuoteData;
use App\Domain\Market\ProviderUnavailable;
use App\Enums\CandleInterval;
use App\Enums\QuoteDelivery;
use Carbon\CarbonImmutable;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

/**
 * Forex quotes, candles and expiry prices from the self-hosted Forex Lab API.
 */
class ForexLabProvider implements MarketDataProvider, ReportsPriceSource
{
    private const INTERVALS = [
        '1s' => '1s',
        '1m' => '1min',
        '5m' => '5min',
        '15m' => '15min',
        '30m' => '30min',
        '1h' => '1h',
        '4h' => '4h',
        '1d' => '1day',
    ];

    /**
     * Prices that have not moved are repeated this often, so a quiet pair is not
     * mistaken for a stale one.
     */
    private const REFRESH_SECONDS = 2;

    public function code(): string
    {
        return 'forexlab';
    }

    public function isConfigured(): bool
    {
        return filled(config('market.providers.forexlab.api_key'));
    }

    public function supportsSimulatedTrading(): bool
    {
        return true;
    }

    /**
     * Pairs whose market is closed or whose source is down are left out: storing
     * them would make an old price look like one received just now.
     */
    public function fetchQuotes(array $providerSymbols): array
    {
        return $this->mapQuotes($providerSymbols, tradable: true);
    }

    /**
     * Last known prices of pairs that cannot be traded at the moment.
     *
     * @param  list<string>  $providerSymbols
     * @return list<QuoteData>
     */
    public function fetchClosedQuotes(array $providerSymbols): array
    {
        return $this->mapQuotes($providerSymbols, tradable: false);
    }

    public function fetchCandles(string $providerSymbol, CandleInterval $interval, int $limit, ?CarbonImmutable $before = null): array
    {
        $body = $this->get('/time_series', array_filter([
            'symbol' => $providerSymbol,
            'interval' => self::INTERVALS[$interval->value]
                ?? throw new ProviderUnavailable("Forex Lab does not offer {$interval->value} candles."),
            'outputsize' => $limit,
            'timezone' => 'UTC',
            'order' => 'asc',
            // end_date is inclusive: one second earlier keeps the candle at $before out.
            'end_date' => $before?->subSecond()->format('Y-m-d H:i:s'),
        ], fn (mixed $value): bool => $value !== null));

        return array_map(fn (array $row): CandleData => new CandleData(
            openTime: CarbonImmutable::parse($row['datetime'], 'UTC'),
            open: $row['open'],
            high: $row['high'],
            low: $row['low'],
            close: $row['close'],
            volume: null,
        ), $body['values'] ?? []);
    }

    /**
     * The API answers without a price while the instant is not confirmed yet, and
     * also when there was none: market closed, source down or no liquidity.
     */
    public function priceBefore(string $providerSymbol, CarbonImmutable $instant): ?PricePoint
    {
        $body = $this->get('/price_at', ['symbol' => $providerSymbol, 'at' => $instant->getTimestampMs()]);

        if (! isset($body['price'], $body['price_at'])) {
            return null;
        }

        return new PricePoint(
            price: $body['price'],
            at: CarbonImmutable::createFromTimestampMsUTC($body['price_at']),
            source: $this->code(),
        );
    }

    /**
     * The API prices some pairs from GMO on weekdays and from Kraken while GMO is
     * closed; it says which one stood behind each second.
     */
    public function sourceBefore(string $providerSymbol, CarbonImmutable $instant): ?string
    {
        $body = $this->get('/price_at', ['symbol' => $providerSymbol, 'at' => $instant->getTimestampMs()]);

        return isset($body['price'], $body['source']) ? (string) $body['source'] : null;
    }

    public function streamUrl(): string
    {
        return preg_replace('/^http/', 'ws', rtrim((string) config('market.providers.forexlab.rest_url'), '/')).'/v1/quotes/price';
    }

    /**
     * @return array<string, string>
     */
    public function streamHeaders(): array
    {
        return ['X-API-Key' => (string) config('market.providers.forexlab.api_key')];
    }

    /**
     * @param  list<string>  $providerSymbols
     */
    public function streamSubscription(array $providerSymbols): string
    {
        return (string) json_encode([
            'action' => 'subscribe',
            'params' => ['symbols' => implode(',', $providerSymbols), 'refresh_seconds' => self::REFRESH_SECONDS],
        ]);
    }

    public function parseStreamMessage(string $message): ?QuoteData
    {
        $event = json_decode($message, true);

        if (! is_array($event) || ($event['event'] ?? null) !== 'price' || ($event['tradable'] ?? false) !== true) {
            return null;
        }

        $price = fn (string $field): ?string => isset($event[$field]) ? number_format((float) $event[$field], (int) $event['digits'], '.', '') : null;

        return new QuoteData(
            providerSymbol: $event['symbol'],
            price: (string) $price('price'),
            open: $price('open'),
            high: $price('high'),
            low: $price('low'),
            volume: null,
            sourceAt: CarbonImmutable::createFromTimestampMsUTC($event['timestamp_ms']),
            delivery: QuoteDelivery::Stream,
        );
    }

    /**
     * @param  list<string>  $symbols
     * @return list<QuoteData>
     */
    private function mapQuotes(array $symbols, bool $tradable): array
    {
        if ($symbols === []) {
            return [];
        }

        $body = $this->get('/quote', ['symbol' => implode(',', $symbols)]);
        $rows = count($symbols) === 1 ? [$symbols[0] => $body] : $body;
        $quotes = [];

        foreach ($symbols as $symbol) {
            $row = $rows[$symbol] ?? null;

            if (! isset($row['close']) || ($row['tradable'] ?? false) !== $tradable) {
                continue;
            }

            $quotes[] = new QuoteData(
                providerSymbol: $symbol,
                price: $row['close'],
                open: $row['open'] ?? null,
                high: $row['high'] ?? null,
                low: $row['low'] ?? null,
                volume: null,
                sourceAt: CarbonImmutable::createFromTimestampMsUTC($row['timestamp_ms']),
                delivery: QuoteDelivery::Polling,
            );
        }

        return $quotes;
    }

    /**
     * @param  array<string, mixed>  $query
     * @return array<string, mixed>
     */
    private function get(string $path, array $query): array
    {
        if (! $this->isConfigured()) {
            throw new ProviderUnavailable('FOREXLAB_API_KEY is not configured.');
        }

        try {
            $response = Http::baseUrl((string) config('market.providers.forexlab.rest_url'))
                ->withToken((string) config('market.providers.forexlab.api_key'), 'apikey')
                ->acceptJson()
                ->connectTimeout(3)
                ->timeout(8)
                ->get($path, $query);
        } catch (ConnectionException) {
            throw new ProviderUnavailable('Forex Lab is unreachable.');
        }

        $body = $response->json();

        if ($response->failed() || ! is_array($body) || ($body['status'] ?? 'ok') === 'error') {
            $message = is_array($body) ? ($body['message'] ?? 'unknown error') : 'invalid response';

            throw new ProviderUnavailable("Forex Lab error (HTTP {$response->status()}): {$message}");
        }

        return $body;
    }
}
