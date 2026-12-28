<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Hands the forex pairs the Forex Lab API covers over from Twelve Data. Stocks,
 * ETFs and the remaining forex pairs stay where they are.
 */
return new class extends Migration
{
    private const SESSIONS = [
        'always' => [
            'EUR/USD', 'GBP/USD', 'USD/CHF', 'AUD/USD', 'USD/CAD', 'EUR/GBP', 'EUR/CHF', 'EUR/AUD', 'GBP/AUD', 'EUR/CAD',
            'GBP/CAD', 'AUD/CAD', 'USD/BRL', 'EUR/BRL', 'GBP/BRL', 'GBP/CHF', 'AUD/CHF', 'CAD/CHF', 'USD/TRY', 'EUR/TRY',
            'USD/THB',
        ],
        'fx' => [
            'USD/JPY', 'NZD/USD', 'EUR/JPY', 'GBP/JPY', 'AUD/JPY', 'CAD/JPY', 'CHF/JPY', 'NZD/JPY', 'AUD/NZD', 'GBP/NZD',
            'EUR/NZD', 'NZD/CHF', 'NZD/CAD', 'USD/MXN', 'EUR/MXN', 'USD/ZAR', 'EUR/ZAR', 'GBP/ZAR', 'USD/SEK', 'EUR/SEK',
            'USD/NOK', 'EUR/NOK',
        ],
    ];

    public function up(): void
    {
        foreach (self::SESSIONS as $session => $pairs) {
            DB::table('assets')
                ->where('provider_code', 'twelvedata')
                ->whereIn('provider_symbol', $pairs)
                ->update(['provider_code' => 'forexlab', 'session' => $session, 'updated_at' => now()]);
        }
    }

    public function down(): void
    {
        DB::table('assets')
            ->where('provider_code', 'forexlab')
            ->update(['provider_code' => 'twelvedata', 'session' => 'fx', 'updated_at' => now()]);
    }
};
