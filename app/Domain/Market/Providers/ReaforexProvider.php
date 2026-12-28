<?php

namespace App\Domain\Market\Providers;

use App\Domain\Market\Contracts\StreamingProvider;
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
 * The platform's own OTC currency prices. They are simulated by an auditable
 * model that never sees trades or customers, and are not interbank quotes.
 */
class ReaforexProvider implements StreamingProvider
{
    private const LIVE = 'live';

    public function code(): string
    {
        return 'reaforex';
    }

    public function isConfigured(): bool
    {
        return filled(config('market.providers.reaforex.api_key'));
    }

    public function supportsSimulatedTrading(): bool
    {
        return true;
    }

    public function fetchQuotes(array $providerSymbols): array
    {
        if ($providerSymbols === []) {
            return [];
        }

        $body = $this->get('quotes', ['instruments' => implode(',', $providerSymbols)]);

        return array_values(array_filter(array_map(
            fn (array $row): ?QuoteData => $this->quote($row, QuoteDelivery::Polling),
            $body['quotes'] ?? [],
        )));
    }

    public function fetchCandles(string $providerSymbol, CandleInterval $interval, int $limit, ?CarbonImmutable $before = null): array
    {
        $body = $this->get("candles/{$providerSymbol}", array_filter([
            'tf' => $interval->value,
            'limit' => $limit,
            'before' => $before?->getTimestampMs(),
        ], fn (mixed $value): bool => $value !== null));

        return array_map(fn (array $row): CandleData => new CandleData(
            openTime: CarbonImmutable::createFromTimestampMsUTC($row['time']),
            open: $row['open'],
            high: $row['high'],
            low: $row['low'],
            close: $row['close'],
            volume: $row['volume'],
        ), $body['candles'] ?? []);
    }

    public function priceBefore(string $providerSymbol, CarbonImmutable $instant): ?PricePoint
    {
        $body = $this->get("price-before/{$providerSymbol}", ['at' => $instant->getTimestampMs()]);

        if (($body['status'] ?? null) !== 'ok') {
            return null;
        }

        return new PricePoint(
            price: $body['price'],
            at: CarbonImmutable::createFromTimestampMsUTC($body['timestamp']),
            source: $this->code(),
        );
    }

    public function clockSkewMilliseconds(): int
    {
        $sentAt = (int) round(microtime(true) * 1000);
        $serverTime = (int) ($this->get('time', [])['server_time'] ?? throw new ProviderUnavailable('Reaforex did not send its time.'));
        $receivedAt = (int) round(microtime(true) * 1000);

        return intdiv($sentAt + $receivedAt, 2) - $serverTime;
    }

    public function streamUrl(array $providerSymbols): string
    {
        return rtrim((string) config('market.providers.reaforex.stream_url'), '/').'/ws/v1/forex?instruments='.implode(',', $providerSymbols);
    }

    public function streamHeaders(): array
    {
        return ['X-API-Key' => (string) config('market.providers.reaforex.api_key')];
    }

    public function parseStreamMessage(string $message): ?QuoteData
    {
        $data = json_decode($message, true);

        return is_array($data) && ($data['type'] ?? null) === 'quote' ? $this->quote($data, QuoteDelivery::Stream) : null;
    }

    /**
     * A paused price is left out: stored again, it would look freshly received.
     *
     * @param  array<string, mixed>  $row
     */
    private function quote(array $row, QuoteDelivery $delivery): ?QuoteData
    {
        if (($row['status'] ?? null) !== self::LIVE) {
            return null;
        }

        return new QuoteData(
            providerSymbol: $row['instrument'],
            price: $row['price'],
            open: $row['open_24h'],
            high: $row['high_24h'],
            low: $row['low_24h'],
            volume: null,
            sourceAt: CarbonImmutable::createFromTimestampMsUTC($row['timestamp']),
            delivery: $delivery,
        );
    }

    /**
     * @param  array<string, mixed>  $query
     * @return array<string, mixed>
     *
     * @throws ProviderUnavailable
     */
    private function get(string $path, array $query): array
    {
        if (! $this->isConfigured()) {
            throw new ProviderUnavailable('REAFOREX_API_KEY is not configured.');
        }

        try {
            $response = Http::baseUrl(rtrim((string) config('market.providers.reaforex.rest_url'), '/').'/api/v1/forex')
                ->withHeaders($this->streamHeaders())
                ->acceptJson()
                ->connectTimeout(3)
                ->timeout(8)
                ->retry(2, 200, throw: false)
                ->get($path, $query);
        } catch (ConnectionException $exception) {
            throw new ProviderUnavailable("Reaforex is unreachable: {$exception->getMessage()}", previous: $exception);
        }

        if ($response->failed()) {
            throw new ProviderUnavailable("Reaforex responded with HTTP {$response->status()}.");
        }

        return $response->json() ?? [];
    }
}
