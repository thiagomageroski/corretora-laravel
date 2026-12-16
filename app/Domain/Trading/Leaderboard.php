<?php

namespace App\Domain\Trading;

use App\Enums\Environment;
use App\Enums\TradeResult;
use App\Models\User;
use App\Models\UserPreference;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * The traders with the highest net result in a period, from settled positions
 * of one kind of account (real or demo; tournaments have their own ranking).
 * People appear as first name and last initial, or anonymously if they chose so.
 */
class Leaderboard
{
    public const PERIODS = ['day', 'week', 'month'];

    public const SIZE = 50;

    private const TIMEZONE = 'America/Sao_Paulo';

    private const CACHE_SECONDS = 60;

    /**
     * @return array{period: array{from: string, to: string}, leaders: list<array{rank: int, name: string, initials: string, profit_cents: int, trades: int, is_me: bool}>, me: array{rank: int|null, profit_cents: int, trades: int, name: string, initials: string}|null}
     */
    public function for(Environment $environment, string $period, ?User $viewer = null): array
    {
        [$from, $to] = $this->window($period);

        $leaders = Cache::remember(
            "leaderboard:{$environment->value}:{$period}:{$from->getTimestamp()}",
            self::CACHE_SECONDS,
            fn (): array => $this->leaders($environment, $from, $to),
        );

        return [
            'period' => ['from' => $from->toIso8601String(), 'to' => $to->toIso8601String()],
            'leaders' => array_map(fn (array $row): array => [
                'rank' => $row['rank'],
                'name' => $row['name'],
                'initials' => $row['initials'],
                'profit_cents' => $row['profit_cents'],
                'trades' => $row['trades'],
                'is_me' => $viewer !== null && $row['user_id'] === $viewer->id,
            ], $leaders),
            'me' => $viewer === null ? null : $this->standingOf($viewer, $environment, $from, $to),
        ];
    }

    /**
     * Start and end of the current day, week (from Monday) or month in Brasília time.
     *
     * @return array{CarbonImmutable, CarbonImmutable}
     */
    public function window(string $period): array
    {
        $now = CarbonImmutable::now(self::TIMEZONE);

        $from = match ($period) {
            'day' => $now->startOfDay(),
            'month' => $now->startOfMonth(),
            default => $now->startOfWeek(CarbonImmutable::MONDAY),
        };

        $to = match ($period) {
            'day' => $from->addDay(),
            'month' => $from->addMonth(),
            default => $from->addWeek(),
        };

        return [$from->utc(), $to->utc()];
    }

    /**
     * @return list<array{rank: int, user_id: int, name: string, initials: string, profit_cents: int, trades: int}>
     */
    private function leaders(Environment $environment, CarbonImmutable $from, CarbonImmutable $to): array
    {
        $rows = $this->results($environment, $from, $to)
            ->havingRaw('SUM(trading_positions.returned_cents - trading_positions.stake_cents) > 0')
            ->orderByDesc('profit_cents')
            ->orderBy('trading_positions.user_id')
            ->limit(self::SIZE)
            ->get();

        $users = User::query()->with('preference')->whereIn('id', $rows->pluck('user_id'))->get()->keyBy('id');

        return $rows->values()->map(function (object $row, int $index) use ($users): array {
            $user = $users[$row->user_id];

            return [
                'rank' => $index + 1,
                'user_id' => (int) $row->user_id,
                ...$this->displayName($user),
                'profit_cents' => (int) $row->profit_cents,
                'trades' => (int) $row->trades,
            ];
        })->all();
    }

    /**
     * @return array{rank: int|null, profit_cents: int, trades: int, name: string, initials: string}
     */
    private function standingOf(User $viewer, Environment $environment, CarbonImmutable $from, CarbonImmutable $to): array
    {
        $mine = $this->results($environment, $from, $to)->where('trading_positions.user_id', $viewer->id)->first();
        $profit = (int) ($mine->profit_cents ?? 0);
        $rank = null;

        if ($profit > 0) {
            $ahead = DB::query()
                ->fromSub($this->results($environment, $from, $to), 'totals')
                ->where(fn ($query) => $query->where('profit_cents', '>', $profit)->orWhere(fn ($tie) => $tie->where('profit_cents', $profit)->where('user_id', '<', $viewer->id)))
                ->count();
            $rank = $ahead + 1;
        }

        return ['rank' => $rank, 'profit_cents' => $profit, 'trades' => (int) ($mine->trades ?? 0), ...$this->displayName($viewer)];
    }

    private function results(Environment $environment, CarbonImmutable $from, CarbonImmutable $to): Builder
    {
        return DB::table('trading_positions')
            ->join('wallets', 'wallets.id', '=', 'trading_positions.wallet_id')
            ->join('accounts', 'accounts.id', '=', 'wallets.account_id')
            ->where('accounts.environment', $environment->value)
            ->where('accounts.scope', '')
            ->whereIn('trading_positions.result', [TradeResult::Won->value, TradeResult::Lost->value, TradeResult::Neutral->value])
            ->where('trading_positions.settled_at', '>=', $from)
            ->where('trading_positions.settled_at', '<', $to)
            ->groupBy('trading_positions.user_id')
            ->select('trading_positions.user_id')
            ->selectRaw('SUM(trading_positions.returned_cents - trading_positions.stake_cents) as profit_cents')
            ->selectRaw('COUNT(*) as trades');
    }

    /**
     * @return array{name: string, initials: string}
     */
    public function displayName(User $user): array
    {
        $visible = $user->preference?->show_on_leaderboard ?? UserPreference::DEFAULTS['show_on_leaderboard'];

        if (! $visible) {
            return ['name' => __('Trader anônimo'), 'initials' => '?'];
        }

        $first = trim((string) $user->first_name);
        $lastInitial = mb_strtoupper(mb_substr(trim((string) $user->last_name), 0, 1));

        return [
            'name' => trim($first.($lastInitial !== '' ? " {$lastInitial}." : '')),
            'initials' => mb_strtoupper(mb_substr($first, 0, 1)).$lastInitial,
        ];
    }
}
