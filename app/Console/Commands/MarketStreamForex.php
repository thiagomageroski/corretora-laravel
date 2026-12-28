<?php

namespace App\Console\Commands;

use App\Domain\Market\Data\QuoteData;
use App\Domain\Market\LiveQuoteAggregator;
use App\Domain\Market\MarketHours;
use App\Domain\Market\Providers\ForexLabProvider;
use App\Domain\Market\ProviderUnavailable;
use App\Domain\Market\QuoteStore;
use App\Models\Asset;
use Carbon\CarbonImmutable;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Ratchet\Client\Connector;
use Ratchet\Client\WebSocket;
use React\EventLoop\Loop;
use React\Socket\Connector as TransportConnector;
use Throwable;

#[Signature('market:stream-forex {--seconds= : Stop after this many seconds}')]
#[Description('Consume the Forex Lab WebSocket feed, reconnecting automatically')]
class MarketStreamForex extends Command
{
    private const MAX_BACKOFF_SECONDS = 60;

    private const HEARTBEAT_EVERY_SECONDS = 10;

    private const SILENCE_LIMIT_SECONDS = 30;

    private const BROADCAST_EVERY_SECONDS = 0.25;

    private const STORE_EVERY_SECONDS = 0.5;

    private ?WebSocket $connection = null;

    private float $lastMessageAt = 0;

    private int $backoffSeconds = 1;

    public function handle(ForexLabProvider $provider, QuoteStore $store, LiveQuoteAggregator $aggregator, MarketHours $hours): int
    {
        // An idle loop instead of an exit: under "concurrently -k" or a supervisor, exiting would stop or restart everything.
        if (! $provider->isConfigured()) {
            $this->warn('FOREXLAB_API_KEY is not configured; forex quotes are off.');
        } else {
            $sessions = Asset::query()->active()->where('provider_code', $provider->code())->pluck('session', 'provider_symbol')->all();

            if ($sessions === []) {
                $this->warn('No active Forex Lab assets to stream. Run the migrations and seeders first.');
            } else {
                $this->seedClosedPairs($provider, $store, $hours, $sessions);
                $this->connect($provider, $aggregator, array_keys($sessions));

                Loop::addPeriodicTimer(self::BROADCAST_EVERY_SECONDS, fn () => $this->broadcast($provider, $store, $aggregator));
                Loop::addPeriodicTimer(self::STORE_EVERY_SECONDS, fn () => $this->store($provider, $store, $aggregator));
                Loop::addPeriodicTimer(self::HEARTBEAT_EVERY_SECONDS, fn () => $this->checkConnection());
            }
        }

        // Keeps the loop alive when there is nothing to stream.
        Loop::addPeriodicTimer(60, fn (): null => null);

        if ($this->option('seconds') !== null) {
            Loop::addTimer((float) $this->option('seconds'), function (): void {
                $this->connection?->close();
                Loop::stop();
            });
        }

        Loop::run();

        return self::SUCCESS;
    }

    /**
     * Shows the last price of a pair while its market is closed. Only pairs whose
     * session is closed here too are stored, because an order is accepted on any
     * quote received seconds ago.
     *
     * @param  array<string, string>  $sessions
     */
    private function seedClosedPairs(ForexLabProvider $provider, QuoteStore $store, MarketHours $hours, array $sessions): void
    {
        $now = CarbonImmutable::now('UTC');
        $closed = array_keys(array_filter($sessions, fn (string $session): bool => ! $hours->isOpen($session, $now)));

        try {
            $store->store($provider->code(), $provider->fetchClosedQuotes($closed));
        } catch (ProviderUnavailable $exception) {
            $this->warn("Could not load the last prices of closed pairs: {$exception->getMessage()}");
        }
    }

    /**
     * @param  list<string>  $symbols
     */
    private function connect(ForexLabProvider $provider, LiveQuoteAggregator $aggregator, array $symbols): void
    {
        $this->line('Connecting to Forex Lab stream...');

        $transport = new TransportConnector(['dns' => (string) config('market.stream_dns_server'), 'timeout' => 10]);

        (new Connector(Loop::get(), $transport))($provider->streamUrl(), [], $provider->streamHeaders())->then(function (WebSocket $connection) use ($provider, $aggregator, $symbols): void {
            $this->info('Connected.');
            $this->connection = $connection;
            $this->lastMessageAt = microtime(true);
            $this->backoffSeconds = 1;

            $connection->on('message', function ($message) use ($provider, $aggregator): void {
                $this->lastMessageAt = microtime(true);
                $quote = $provider->parseStreamMessage((string) $message);

                if ($quote instanceof QuoteData) {
                    $aggregator->applyQuote($quote);
                }
            });

            $connection->on('close', function ($code = null) use ($provider, $aggregator, $symbols): void {
                $this->connection = null;
                $this->warn("Connection closed ({$code}). Reconnecting.");
                $this->scheduleReconnect($provider, $aggregator, $symbols);
            });

            $connection->send($provider->streamSubscription($symbols));
        }, function (Throwable $exception) use ($provider, $aggregator, $symbols): void {
            $this->error("Connection failed: {$exception->getMessage()}");
            $this->scheduleReconnect($provider, $aggregator, $symbols);
        });
    }

    /**
     * @param  list<string>  $symbols
     */
    private function scheduleReconnect(ForexLabProvider $provider, LiveQuoteAggregator $aggregator, array $symbols): void
    {
        $delay = $this->backoffSeconds;
        $this->backoffSeconds = min($this->backoffSeconds * 2, self::MAX_BACKOFF_SECONDS);

        Loop::addTimer($delay, fn () => $this->connect($provider, $aggregator, $symbols));
    }

    private function broadcast(ForexLabProvider $provider, QuoteStore $store, LiveQuoteAggregator $aggregator): void
    {
        $changes = $aggregator->drainForBroadcast();

        if ($changes !== []) {
            $store->broadcast($provider->code(), $changes);
        }
    }

    private function store(ForexLabProvider $provider, QuoteStore $store, LiveQuoteAggregator $aggregator): void
    {
        try {
            $store->store($provider->code(), $aggregator->drainForStorage(), announce: false);
        } catch (Throwable $exception) {
            report($exception);
            $this->error("Could not store quotes: {$exception->getMessage()}");
        }
    }

    /**
     * Prices stop while every market is closed, so the heartbeat reply is what
     * tells a quiet connection from a dead one.
     */
    private function checkConnection(): void
    {
        if ($this->connection === null) {
            return;
        }

        if (microtime(true) - $this->lastMessageAt > self::SILENCE_LIMIT_SECONDS) {
            $this->connection->close();

            return;
        }

        $this->connection->send('{"action":"heartbeat"}');
    }
}
