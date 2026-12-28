<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Takes out of the catalog the forex pairs still on Twelve Data, which had no
 * prices and could never be traded. Their OTC versions stay. Pairs nobody
 * traded are deleted. Pairs with trades are switched off instead, so their
 * history stays and any trade still open settles normally.
 */
return new class extends Migration
{
    private const SYMBOLS = [
        'USD/DKK', 'EUR/DKK', 'USD/PLN', 'EUR/PLN', 'GBP/PLN', 'USD/SGD', 'EUR/SGD', 'GBP/SGD', 'AUD/SGD', 'USD/HKD',
        'EUR/HKD', 'USD/CZK', 'EUR/CZK', 'USD/HUF', 'EUR/HUF', 'USD/INR', 'USD/CNH', 'EUR/CNH', 'SGD/JPY',
    ];

    public function up(): void
    {
        $assets = DB::table('assets')
            ->where('provider_code', 'twelvedata')
            ->whereIn('symbol', self::SYMBOLS)
            ->pluck('id');

        foreach ($assets as $assetId) {
            $traded = DB::table('trading_orders')->where('asset_id', $assetId)->exists()
                || DB::table('trading_positions')->where('asset_id', $assetId)->exists();

            if ($traded) {
                DB::table('assets')->where('id', $assetId)->update(['is_active' => false, 'delisted_at' => null, 'updated_at' => now()]);

                continue;
            }

            // Favorites and views go with the asset (cascade); quotes and candles must go first.
            DB::table('market_quotes')->where('asset_id', $assetId)->delete();
            DB::table('market_candles')->where('asset_id', $assetId)->delete();
            DB::table('assets')->where('id', $assetId)->delete();
        }
    }

    public function down(): void
    {
        // Deleted pairs are not recreated: the catalog no longer lists them.
    }
};
