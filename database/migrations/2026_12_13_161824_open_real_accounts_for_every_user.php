<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * The real account no longer needs to be opened: every user has one from
 * registration. Users who never opened it get an empty one here.
 */
return new class extends Migration
{
    public function up(): void
    {
        $currency = (string) config('platform.real.currency', 'BRL');

        DB::table('users')
            ->whereNotExists(fn ($query) => $query->select(DB::raw(1))->from('accounts')->whereColumn('accounts.user_id', 'users.id')->where('accounts.environment', 'real'))
            ->orderBy('id')
            ->pluck('id')
            ->each(function (int $userId) use ($currency): void {
                DB::transaction(function () use ($userId, $currency): void {
                    $now = now();
                    $accountId = DB::table('accounts')->insertGetId([
                        'user_id' => $userId,
                        'environment' => 'real',
                        'status' => 'active',
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);

                    DB::table('wallets')->insert([
                        'account_id' => $accountId,
                        'currency' => $currency,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                });
            });
    }

    /**
     * The accounts stay: by then they may already hold ledger entries.
     */
    public function down(): void {}
};
