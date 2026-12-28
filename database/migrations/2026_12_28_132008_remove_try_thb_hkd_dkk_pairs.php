<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Takes USD/TRY, USD/THB and their OTC versions, USD/HKD (OTC) and EUR/DKK (OTC)
 * out of the catalog. Pairs nobody traded are deleted; traded ones are switched
 * off instead, so their history stays and any trade still open settles.
 *
 * Each pair is locked first: the quote streams keep writing while this runs,
 * and a quote written between deleting its quotes and the pair would block it.
 */
return new class extends Migration
{
    private const SYMBOLS = ['USD/TRY', 'USD/TRY (OTC)', 'USD/THB', 'USD/THB (OTC)', 'USD/HKD (OTC)', 'EUR/DKK (OTC)'];

    public function up(): void
    {
        foreach (DB::table('assets')->whereIn('symbol', self::SYMBOLS)->pluck('id') as $assetId) {
            DB::transaction(function () use ($assetId): void {
                DB::table('assets')->where('id', $assetId)->lockForUpdate()->first();

                $traded = DB::table('trading_orders')->where('asset_id', $assetId)->exists()
                    || DB::table('trading_positions')->where('asset_id', $assetId)->exists();

                if ($traded) {
                    DB::table('assets')->where('id', $assetId)->update(['is_active' => false, 'delisted_at' => null, 'updated_at' => now()]);

                    return;
                }

                // Favorites and views go with the asset (cascade); quotes and candles must go first.
                DB::table('market_quotes')->where('asset_id', $assetId)->delete();
                DB::table('market_candles')->where('asset_id', $assetId)->delete();
                DB::table('assets')->where('id', $assetId)->delete();
            });
        }
    }

    public function down(): void
    {
        // Deleted pairs are not recreated: the catalog no longer lists them.
    }
};
