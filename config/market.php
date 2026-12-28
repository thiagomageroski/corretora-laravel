<?php

return [
    /*
    | This week's economic calendar, read from the free Forex Factory export.
    | Unofficial feed: it may change or stop without notice.
    */
    'calendar' => [
        'url' => env('ECONOMIC_CALENDAR_URL', 'https://nfs.faireconomy.media/ff_calendar_thisweek.json'),
        // The feed sits behind a CDN that caches it for a minute; one read every
        // five minutes serves the whole site.
        'refresh_seconds' => 300,
    ],

    /*
    | DNS server for the asynchronous stream client. Set explicitly because its
    | automatic discovery relies on wmic, which no longer ships with Windows 11.
    */
    'stream_dns_server' => env('MARKET_STREAM_DNS_SERVER', '1.1.1.1'),

    'providers' => [
        'binance' => [
            'name' => 'Binance (dados públicos)',
            'rest_url' => env('BINANCE_REST_URL', 'https://data-api.binance.vision'),
            'stream_url' => env('BINANCE_STREAM_URL', 'wss://data-stream.binance.vision'),
            'license_note' => 'Dados públicos. Uso comercial pode exigir consentimento escrito da Binance.',
        ],
        'twelvedata' => [
            'name' => 'Twelve Data',
            'rest_url' => env('TWELVEDATA_REST_URL', 'https://api.twelvedata.com'),
            'api_key' => env('TWELVEDATA_API_KEY'),
            'credits_per_minute' => (int) env('TWELVEDATA_CREDITS_PER_MINUTE', 8),
            'license_note' => 'O plano gratuito não permite exibição a terceiros. Exibição pública exige plano Venture ou superior.',
        ],
        'forexlab' => [
            'name' => 'Forex Lab (Kraken, GMO e Binance)',
            // Use an IP address, not "localhost": the stream client asks stream_dns_server for names.
            'rest_url' => env('FOREXLAB_URL', 'http://127.0.0.1:8090'),
            'api_key' => env('FOREXLAB_API_KEY'),
            /*
            | Pairs with a direct quote whenever they are open also take real-money
            | trades: GMO on weekdays, and for the first three Kraken at the weekend.
            | The others are combined from two quotes (some only at the weekend) or
            | priced through the USDT of Binance, and stay on the demo account, unless
            | FOREXLAB_REAL_MONEY_ALL_PAIRS opens every pair (null means all).
            */
            'real_money_symbols' => (bool) env('FOREXLAB_REAL_MONEY_ALL_PAIRS', false) ? null : [
                'EUR/USD', 'GBP/USD', 'AUD/USD',
                'NZD/USD', 'USD/JPY', 'EUR/JPY', 'GBP/JPY', 'AUD/JPY', 'NZD/JPY', 'CAD/JPY', 'CHF/JPY', 'AUD/NZD', 'NZD/CAD',
            ],
            // Admin setting (under config('platform')) that turns real-money trades on these pairs off at once.
            'real_money_switch' => 'real_forex_enabled',
            'license_note' => 'Preços públicos de terceiros. Exibição ou uso comercial exige autorização da Kraken, da GMO e da Binance.',
        ],
        'reaforex' => [
            'name' => 'Reaforex OTC',
            'rest_url' => env('REAFOREX_REST_URL', 'http://127.0.0.1:8787'),
            'stream_url' => env('REAFOREX_STREAM_URL', 'ws://127.0.0.1:8787'),
            'api_key' => env('REAFOREX_API_KEY'),
            'simulated' => true,
            // Keep off until the legal review approves real money on simulated prices.
            'allow_real_money' => (bool) env('REAFOREX_ALLOW_REAL_MONEY', false),
            'license_note' => 'Preços OTC gerados por modelo próprio e auditável. Não são cotações do mercado interbancário.',
        ],
    ],

    /*
    | Regular trading sessions. Exchange holidays are not modelled yet, and the
    | interface says so.
    */
    'sessions' => [
        'always' => ['label' => '24 horas, 7 dias', 'timezone' => 'UTC', 'always_open' => true],
        'fx' => ['label' => 'Dom 17h a sex 17h (Nova York)', 'timezone' => 'America/New_York', 'week_open' => [0, '17:00'], 'week_close' => [5, '17:00']],
        'us_equities' => ['label' => 'Seg a sex, 09:30 às 16:00 (Nova York)', 'timezone' => 'America/New_York', 'days' => [1, 2, 3, 4, 5], 'open' => '09:30', 'close' => '16:00'],
        'eu_equities' => ['label' => 'Seg a sex, 09:00 às 17:30 (Frankfurt)', 'timezone' => 'Europe/Berlin', 'days' => [1, 2, 3, 4, 5], 'open' => '09:00', 'close' => '17:30'],
        'uk_equities' => ['label' => 'Seg a sex, 08:00 às 16:30 (Londres)', 'timezone' => 'Europe/London', 'days' => [1, 2, 3, 4, 5], 'open' => '08:00', 'close' => '16:30'],
        'jp_equities' => ['label' => 'Seg a sex, 09:00 às 15:30 (Tóquio)', 'timezone' => 'Asia/Tokyo', 'days' => [1, 2, 3, 4, 5], 'open' => '09:00', 'close' => '15:30'],
        'br_equities' => ['label' => 'Seg a sex, 10:00 às 17:00 (São Paulo)', 'timezone' => 'America/Sao_Paulo', 'days' => [1, 2, 3, 4, 5], 'open' => '10:00', 'close' => '17:00'],
        'commodities' => ['label' => 'Dom 18h a sex 17h (Nova York), com pausas diárias não modeladas', 'timezone' => 'America/New_York', 'week_open' => [0, '18:00'], 'week_close' => [5, '17:00']],
    ],
];
