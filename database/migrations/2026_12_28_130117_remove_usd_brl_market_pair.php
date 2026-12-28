<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Takes the market USD/BRL out of the catalog; USD/BRL (OTC) stays, in the same
 * place in the list. Deleted if nobody traded it, switched off otherwise so its
 * history stays and any trade still open settles normally.
 */
return new class extends Migration
{
    public function up(): void
    {
        $assetId = DB::table('assets')->where('provider_code', 'forexlab')->where('symbol', 'USD/BRL')->value('id');

        if ($assetId === null) {
            return;
        }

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
    }

    public function down(): void
    {
        // The pair is not recreated: the catalog no longer lists it.
    }
};
