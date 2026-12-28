<?php

namespace App\Domain\Support;

use App\Domain\Support\Data\LookupResult;
use App\Domain\Support\Data\SupportContext;
use App\Domain\Support\Data\ToolCall;
use App\Enums\TradeResult;

/**
 * Everything the model may ask for. Each one only reads: the model cannot
 * reach the database, nor anything that is not on this list.
 */
class SupportTools
{
    public function __construct(
        private AccountLookups $account,
        private PlatformLookups $platform,
    ) {}

    public function run(ToolCall $call, SupportContext $context): LookupResult
    {
        return match ($call->name) {
            'search_help' => $this->platform->help($call),
            'get_trades' => $this->account->trades($call, $context),
            'get_balance' => $this->account->balance($context),
            'get_deposits' => $this->account->deposits($call, $context),
            'get_withdrawals' => $this->account->withdrawals($call, $context),
            'get_bonuses' => $this->account->bonuses($context),
            'get_asset' => $this->platform->asset($call),
            'get_tournaments' => $this->platform->tournaments($context),
            default => new LookupResult(['error' => 'Unknown lookup.']),
        };
    }

    /**
     * The same list, in the format of the provider.
     *
     * @return list<array<string, mixed>>
     */
    public function definitions(): array
    {
        // Models often fill an optional argument with null, and the provider refuses the whole call if the schema does not allow it.
        $account = ['type' => ['string', 'null'], 'description' => 'current (default, the account on screen), demo or real.'];
        $days = ['type' => ['integer', 'null'], 'description' => 'Only the last N days. Leave out unless the customer gives a period.'];
        $limit = ['type' => ['integer', 'null'], 'description' => 'How many rows, 1 to '.AccountLookups::MAX_ROWS.'.'];

        return [
            $this->tool('search_help', 'Search FastBroker\'s help center when the topics already given do not answer the question.', ['query' => ['type' => 'string', 'description' => 'A few words about the subject, in the interface language.']], ['query']),
            $this->tool('get_trades', 'The customer\'s own trades, newest first, with totals.', [
                'asset' => ['type' => ['string', 'null'], 'description' => 'Asset name or symbol, such as Bitcoin, BTC or EUR/USD.'],
                'days' => $days,
                'result' => ['type' => ['string', 'null'], 'description' => 'any (default), '.implode(', ', ['open', ...array_column(TradeResult::cases(), 'value')]).'. Leave out unless the customer asks for only one of them.'],
                'account' => $account,
                'limit' => $limit,
            ]),
            $this->tool('get_balance', 'The customer\'s balances in the demo and real accounts, and what can be withdrawn.'),
            $this->tool('get_deposits', 'The customer\'s PIX deposits and their status.', ['days' => $days, 'limit' => $limit]),
            $this->tool('get_withdrawals', 'The customer\'s PIX withdrawals and their status.', ['days' => $days, 'limit' => $limit]),
            $this->tool('get_bonuses', 'The customer\'s deposit bonuses in progress and the volume still missing.'),
            $this->tool('get_asset', 'Payout, trading hours and availability of an asset. No prices.', ['asset' => ['type' => 'string']], ['asset']),
            $this->tool('get_tournaments', 'Tournaments running or coming up: dates, fee, minimum balance and prizes.'),
        ];
    }

    /**
     * @param  array<string, array<string, mixed>>  $properties
     * @param  list<string>  $required
     * @return array<string, mixed>
     */
    private function tool(string $name, string $description, array $properties = [], array $required = []): array
    {
        return ['type' => 'function', 'function' => [
            'name' => $name,
            'description' => $description,
            'parameters' => ['type' => 'object', 'properties' => (object) $properties, 'required' => $required],
        ]];
    }
}
