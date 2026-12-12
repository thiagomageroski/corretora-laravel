<?php

namespace App\Domain\Market;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * This week's economic calendar from the free Forex Factory export.
 *
 * The feed is unofficial: it may change or go away without notice, so it is
 * read once every few minutes (market.calendar.refresh_seconds) for the whole
 * site and the last good copy is kept to answer while it is unavailable. It
 * has no actual results, only forecasts and previous values. Nothing is
 * invented: without a copy the calendar says it is unavailable.
 */
class EconomicCalendar
{
    private const FRESH_KEY = 'economic-calendar:fresh';

    private const LAST_GOOD_KEY = 'economic-calendar:last-good';

    private const IMPACTS = ['Low' => 1, 'Medium' => 2, 'High' => 3, 'Holiday' => 0];

    /**
     * @return array{status: 'ok'|'stale'|'unavailable', source: string, fetched_at: string|null, events: list<array{title: string, currency: string, at: string, impact: int, forecast: string|null, previous: string|null}>}
     */
    public function thisWeek(): array
    {
        $fresh = Cache::get(self::FRESH_KEY);

        if (is_array($fresh)) {
            return $this->answer('ok', $fresh);
        }

        $fetched = $this->fetch();

        if ($fetched !== null) {
            $copy = ['fetched_at' => CarbonImmutable::now('UTC')->toIso8601ZuluString(), 'events' => $fetched];
            Cache::put(self::FRESH_KEY, $copy, now()->addSeconds((int) config('market.calendar.refresh_seconds')));
            Cache::forever(self::LAST_GOOD_KEY, $copy);

            return $this->answer('ok', $copy);
        }

        // Do not knock on the feed again for a few minutes after a failure.
        $lastGood = Cache::get(self::LAST_GOOD_KEY);
        Cache::put(self::FRESH_KEY, $lastGood ?? ['fetched_at' => null, 'events' => []], now()->addMinutes(5));

        return is_array($lastGood) ? $this->answer('stale', $lastGood) : $this->answer('unavailable', ['fetched_at' => null, 'events' => []]);
    }

    /**
     * @return list<array{title: string, currency: string, at: string, impact: int, forecast: string|null, previous: string|null}>|null
     */
    private function fetch(): ?array
    {
        try {
            $response = Http::timeout(8)->acceptJson()->withUserAgent('Mozilla/5.0 (compatible; calendar reader)')->get((string) config('market.calendar.url'));

            if (! $response->successful() || ! is_array($response->json())) {
                Log::warning('Economic calendar unavailable', ['status' => $response->status()]);

                return null;
            }

            $events = [];

            foreach ($response->json() as $row) {
                if (! is_array($row) || ! isset($row['title'], $row['country'], $row['date'])) {
                    continue;
                }

                $events[] = [
                    'title' => mb_substr((string) $row['title'], 0, 120),
                    'currency' => mb_strtoupper(mb_substr((string) $row['country'], 0, 3)),
                    'at' => CarbonImmutable::parse((string) $row['date'])->utc()->toIso8601ZuluString(),
                    'impact' => self::IMPACTS[$row['impact'] ?? ''] ?? 0,
                    'forecast' => filled($row['forecast'] ?? null) ? mb_substr((string) $row['forecast'], 0, 20) : null,
                    'previous' => filled($row['previous'] ?? null) ? mb_substr((string) $row['previous'], 0, 20) : null,
                ];
            }

            usort($events, fn (array $a, array $b): int => strcmp($a['at'], $b['at']));

            return $events;
        } catch (Throwable $exception) {
            Log::warning('Economic calendar unavailable', ['error' => $exception->getMessage()]);

            return null;
        }
    }

    /**
     * @param  array{fetched_at: string|null, events: list<array<string, mixed>>}  $copy
     * @return array{status: 'ok'|'stale'|'unavailable', source: string, fetched_at: string|null, events: list<array{title: string, currency: string, at: string, impact: int, forecast: string|null, previous: string|null}>}
     */
    private function answer(string $status, array $copy): array
    {
        if ($status === 'ok' && $copy['fetched_at'] === null) {
            $status = 'unavailable';
        }

        return ['status' => $status, 'source' => 'Forex Factory', 'fetched_at' => $copy['fetched_at'], 'events' => $copy['events']];
    }
}
