<?php

return [
    /*
    | Master switch for real money. Off: no new deposits and no new real trades.
    | Settlements, confirmations of PIX already paid and withdrawals keep
    | working, so balances are never stranded.
    */
    'real_money_enabled' => (bool) env('REAL_MONEY_ENABLED', false),

    /*
    | Real-money trades on forex pairs from the Forex Lab API. Off: those pairs
    | take demo trades only; open real trades still settle.
    */
    'real_forex_enabled' => (bool) env('REAL_FOREX_ENABLED', true),

    'demo' => [
        'currency' => 'BRL',
        'initial_balance_cents' => (int) env('DEMO_INITIAL_BALANCE_CENTS', 1_000_000),
        // A reset sets the balance to any amount between the smallest and the largest of these.
        'reset_options_cents' => [100_000, 250_000, 500_000, 1_000_000],
        // The demo balance (free plus in open trades) never goes above this: winnings stop at it.
        'max_balance_cents' => (int) env('DEMO_MAX_BALANCE_CENTS', 10_000_000),
    ],

    'real' => [
        'currency' => 'BRL',
        'minimum_age' => 18,
        'min_deposit_cents' => (int) env('REAL_MIN_DEPOSIT_CENTS', 5_000),
        'max_deposit_cents' => (int) env('REAL_MAX_DEPOSIT_CENTS', 5_000_000),
        'max_pending_deposits' => 3,
        'deposit_expiry_minutes' => 30,
        'min_withdrawal_cents' => (int) env('REAL_MIN_WITHDRAWAL_CENTS', 2_000),
        'max_withdrawal_cents' => (int) env('REAL_MAX_WITHDRAWAL_CENTS', 5_000_000),
        'daily_withdrawal_limit_cents' => (int) env('REAL_DAILY_WITHDRAWAL_LIMIT_CENTS', 10_000_000),
        /*
        | Withdrawals up to this amount are sent without an operator. 0 means every
        | withdrawal waits for `php artisan payments:withdrawals approve`.
        */
        'auto_approve_withdrawal_max_cents' => (int) env('REAL_AUTO_APPROVE_WITHDRAWAL_MAX_CENTS', 0),
        /*
        | Hold deposits paid from a CPF other than the account holder's for review
        | instead of crediting them.
        */
        'require_payer_match' => (bool) env('REAL_REQUIRE_PAYER_MATCH', true),
        // Withdrawal fee charged by the gateway: true deducts it from what the user receives.
        'withdrawal_fee_paid_by_user' => (bool) env('REAL_WITHDRAWAL_FEE_PAID_BY_USER', true),
    ],

    'trading' => [
        'rules_version' => 1,
        'min_stake_cents' => 100,
        'max_stake_cents' => 100_000,
        'max_open_positions' => 20,
        'durations_seconds' => [60, 300, 900, 1800, 3600],
        'default_payout_bps' => (int) env('DEMO_DEFAULT_PAYOUT_BPS', 8500),
        'max_entry_quote_age_seconds' => 5,
        'settlement_grace_seconds' => 120,
    ],

    /*
    | Deposit bonuses. Every coupon asks for a trading volume of
    | rollover_multiplier times the deposit plus its bonus before the bonus
    | money becomes withdrawable, and converts at most the bonus amount.
    |
    | Personal coupons come from the loyalty levels: the welcome coupon on sign
    | up, valid for coupon_days counted from the sign-up, and one coupon per
    | higher level once the client's credited deposits and real trading volume
    | reach it, valid for coupon_days counted from when it was earned.
    |
    | These are defaults: the admin Promotions page edits them, and what it
    | saves (platform_settings) goes over them.
    */
    'bonus' => [
        'rollover_multiplier' => 10,
        'coupon_days' => 30,
        'levels' => [
            'welcome' => ['name' => 'Boas-vindas', 'prefix' => 'BEMVINDO50', 'bonus_bps' => 5_000, 'max_bonus_cents' => 50_000, 'min_deposit_cents' => 5_000, 'deposited_cents' => 0, 'volume_cents' => 0, 'enabled' => true],
            'silver' => ['name' => 'Prata', 'prefix' => 'PRATA100', 'bonus_bps' => 10_000, 'max_bonus_cents' => 100_000, 'min_deposit_cents' => 5_000, 'deposited_cents' => 2_000, 'volume_cents' => 100_000, 'enabled' => true],
            'gold' => ['name' => 'Ouro', 'prefix' => 'OURO200', 'bonus_bps' => 20_000, 'max_bonus_cents' => 200_000, 'min_deposit_cents' => 10_000, 'deposited_cents' => 100_000, 'volume_cents' => 1_000_000, 'enabled' => true],
            'diamond' => ['name' => 'Diamante', 'prefix' => 'DIAMANTE300', 'bonus_bps' => 30_000, 'max_bonus_cents' => 300_000, 'min_deposit_cents' => 20_000, 'deposited_cents' => 500_000, 'volume_cents' => 5_000_000, 'enabled' => true],
        ],
    ],

    /*
    | Who runs the platform, as shown in the terms, privacy and cookie policies.
    | Editable in the admin panel; empty fields are simply left out of the pages.
    */
    'legal' => [
        'company_name' => env('LEGAL_COMPANY_NAME'),
        'company_document' => env('LEGAL_COMPANY_DOCUMENT'),
        'address' => env('LEGAL_ADDRESS'),
        'contact_email' => env('LEGAL_CONTACT_EMAIL'),
        'privacy_email' => env('LEGAL_PRIVACY_EMAIL'),
    ],
];
