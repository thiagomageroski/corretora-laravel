<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Gives assets a place in their category's list and orders forex the way
 * traders look for it: the most traded pairs first, each market pair followed
 * by its OTC version, then the OTC pairs without one. OTC symbols now carry
 * the mark in parentheses, as in "EUR/USD (OTC)".
 */
return new class extends Migration
{
    private const FIRST = ['EUR/USD', 'GBP/USD', 'AUD/USD', 'USD/JPY', 'USD/BRL', 'EUR/GBP', 'EUR/BRL'];

    public function up(): void
    {
        Schema::table('assets', function (Blueprint $table) {
            $table->unsignedInteger('sort')->default(0)->after('session');
        });

        $otc = DB::table('assets')->where('provider_code', 'reaforex')->orderBy('id')->get(['id', 'symbol']);

        foreach ($otc as $asset) {
            $asset->symbol = preg_replace('/ OTC$/', ' (OTC)', $asset->symbol);
            DB::table('assets')->where('id', $asset->id)->update(['symbol' => $asset->symbol, 'updated_at' => now()]);
        }

        $rank = fn (string $symbol): int => ($position = array_search($symbol, self::FIRST, true)) === false ? count(self::FIRST) : $position;
        $market = DB::table('assets')
            ->where('provider_code', 'forexlab')
            ->orderBy('id')
            ->get(['id', 'symbol'])
            ->sortBy(fn (object $asset): int => $rank($asset->symbol))
            ->values();
        $otcBySymbol = $otc->keyBy('symbol');
        $sort = 0;

        foreach ($market as $asset) {
            DB::table('assets')->where('id', $asset->id)->update(['sort' => ++$sort]);

            if ($otcBySymbol->has("{$asset->symbol} (OTC)")) {
                DB::table('assets')->where('id', $otcBySymbol->pull("{$asset->symbol} (OTC)")->id)->update(['sort' => ++$sort]);
            }
        }

        foreach ($otcBySymbol as $asset) {
            DB::table('assets')->where('id', $asset->id)->update(['sort' => ++$sort]);
        }
    }

    public function down(): void
    {
        DB::table('assets')->where('provider_code', 'reaforex')->get(['id', 'symbol'])->each(
            fn (object $asset) => DB::table('assets')->where('id', $asset->id)->update(['symbol' => preg_replace('/ \(OTC\)$/', ' OTC', $asset->symbol)]),
        );

        Schema::table('assets', function (Blueprint $table) {
            $table->dropColumn('sort');
        });
    }
};
