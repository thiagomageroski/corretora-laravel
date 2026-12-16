<?php

namespace App\Domain\Account;

use App\Domain\Market\AssetViews;
use App\Enums\DepositStatus;
use App\Models\User;

/**
 * The "first steps" checklist, computed from what the user actually did.
 * A later step proves the ones it depends on: whoever traded chose an asset.
 */
class Onboarding
{
    /**
     * @return array{progress: int, done: int, total: int, steps: list<array{key: string, title: string, done: bool}>}
     */
    public function for(User $user): array
    {
        $traded = $user->positions()->exists();
        $deposited = $user->deposits()->where('status', DepositStatus::Completed)->exists();

        $steps = [
            ['key' => 'account', 'title' => __('Crie sua conta'), 'done' => true],
            ['key' => 'asset', 'title' => __('Escolha um ativo'), 'done' => $traded || AssetViews::any($user)],
            ['key' => 'trade', 'title' => __('Faça sua primeira operação'), 'done' => $traded],
            ['key' => 'deposit', 'title' => __('Faça seu primeiro depósito'), 'done' => $deposited],
        ];

        $done = count(array_filter($steps, fn (array $step): bool => $step['done']));
        $total = count($steps);

        return ['progress' => intdiv($done * 100, $total), 'done' => $done, 'total' => $total, 'steps' => $steps];
    }
}
