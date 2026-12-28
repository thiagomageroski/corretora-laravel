<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Adds the platform's own OTC currency pairs to a running catalog. Their prices
 * are simulated by the Reaforex service, so symbol and name say it.
 */
return new class extends Migration
{
    private const CURRENCY_NAMES = [
        'EUR' => 'Euro',
        'USD' => 'Dólar americano',
        'GBP' => 'Libra esterlina',
        'JPY' => 'Iene japonês',
        'CHF' => 'Franco suíço',
        'AUD' => 'Dólar australiano',
        'CAD' => 'Dólar canadense',
        'NZD' => 'Dólar neozelandês',
        'BRL' => 'Real brasileiro',
        'MXN' => 'Peso mexicano',
        'ZAR' => 'Rand sul-africano',
        'TRY' => 'Lira turca',
        'SEK' => 'Coroa sueca',
        'NOK' => 'Coroa norueguesa',
        'DKK' => 'Coroa dinamarquesa',
        'PLN' => 'Zlóti polonês',
        'SGD' => 'Dólar de Singapura',
        'HKD' => 'Dólar de Hong Kong',
        'CZK' => 'Coroa tcheca',
        'HUF' => 'Florim húngaro',
        'INR' => 'Rupia indiana',
        'CNH' => 'Yuan offshore',
        'THB' => 'Baht tailandês',
        'KRW' => 'Won sul-coreano',
    ];

    private const PAIRS = [
        'EUR/USD', 'GBP/USD', 'USD/JPY', 'USD/CHF', 'USD/CAD', 'AUD/USD', 'NZD/USD', 'EUR/GBP', 'EUR/JPY', 'EUR/CHF',
        'EUR/CAD', 'EUR/AUD', 'EUR/NZD', 'GBP/JPY', 'GBP/CHF', 'GBP/CAD', 'GBP/AUD', 'GBP/NZD', 'AUD/JPY', 'AUD/CHF',
        'AUD/CAD', 'AUD/NZD', 'NZD/JPY', 'NZD/CHF', 'NZD/CAD', 'CAD/JPY', 'CAD/CHF', 'CHF/JPY', 'USD/SGD', 'USD/HKD',
        'USD/MXN', 'USD/ZAR', 'USD/TRY', 'USD/BRL', 'EUR/PLN', 'EUR/SEK', 'EUR/NOK', 'EUR/DKK', 'GBP/SGD', 'AUD/SGD',
        'NZD/SGD', 'SGD/JPY', 'EUR/TRY', 'GBP/TRY', 'USD/CNH', 'EUR/CNH', 'AUD/CNH', 'USD/INR', 'USD/KRW', 'USD/THB',
        'EUR/BRL', 'GBP/BRL', 'EUR/MXN', 'EUR/ZAR', 'GBP/ZAR', 'USD/SEK', 'USD/NOK', 'USD/DKK', 'USD/PLN', 'GBP/PLN',
        'EUR/SGD', 'EUR/HKD', 'USD/CZK', 'EUR/CZK', 'USD/HUF', 'EUR/HUF',
    ];

    public function up(): void
    {
        $categoryId = DB::table('asset_categories')->where('code', 'forex')->value('id');

        // A database without the catalog (tests, a fresh install before seeding) has nothing to extend.
        if ($categoryId === null) {
            return;
        }

        foreach (self::PAIRS as $pair) {
            if (DB::table('assets')->where('symbol', "{$pair} OTC")->exists()) {
                continue;
            }

            [$base, $quote] = explode('/', $pair);

            DB::table('assets')->insert([
                'asset_category_id' => $categoryId,
                'symbol' => "{$pair} OTC",
                'name' => self::CURRENCY_NAMES[$base].' / '.self::CURRENCY_NAMES[$quote].' (simulado)',
                'provider_code' => 'reaforex',
                'provider_symbol' => "{$base}{$quote}-OTC",
                'price_basis' => $quote,
                'session' => 'always',
                'payout_rate_bps' => (int) config('platform.trading.default_payout_bps'),
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        $unused = DB::table('assets')
            ->where('provider_code', 'reaforex')
            ->whereNotExists(fn ($query) => $query->select(DB::raw(1))->from('trading_orders')->whereColumn('trading_orders.asset_id', 'assets.id'))
            ->whereNotExists(fn ($query) => $query->select(DB::raw(1))->from('trading_positions')->whereColumn('trading_positions.asset_id', 'assets.id'))
            ->pluck('id');

        // Assets that were traded stay: their orders, positions and statements point at them.
        DB::table('market_quotes')->whereIn('asset_id', $unused)->delete();
        DB::table('market_candles')->whereIn('asset_id', $unused)->delete();
        DB::table('assets')->whereIn('id', $unused)->delete();
    }
};
