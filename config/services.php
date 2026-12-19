<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    /*
    | PIX deposits and payouts. Keys are read from the environment only and are
    | never sent to the browser or written to logs.
    */
    'amplopay' => [
        'base_url' => env('AMPLOPAY_BASE_URL', 'https://app.amplopay.com/api/v1'),
        'public_key' => env('AMPLOPAY_PUBLIC_KEY'),
        'secret_key' => env('AMPLOPAY_SECRET_KEY'),
        // Optional account-wide token. Each charge and transfer also returns its own.
        'webhook_token' => env('AMPLOPAY_WEBHOOK_TOKEN'),
        'timeout_seconds' => (int) env('AMPLOPAY_TIMEOUT_SECONDS', 15),
        // AmploPay blocks status lookups ("polling") and reports changes only by webhook. Enable only if your account allows lookups.
        'status_lookups' => (bool) env('AMPLOPAY_STATUS_LOOKUPS', false),
    ],

    /*
    | Language model of the support chat. Without a key, or while the free
    | limit is used up, the chat answers from the help center instead. The key
    | is read from the environment only and never reaches the browser.
    */
    'groq' => [
        'base_url' => env('GROQ_BASE_URL', 'https://api.groq.com/openai/v1'),
        'key' => env('GROQ_API_KEY'),
        // Tried in order: each model has free limits of its own. The smaller gpt-oss-20b made up platform rules in tests, so it stays out.
        'models' => array_values(array_filter(array_map('trim', explode(',', (string) env('GROQ_MODELS', 'openai/gpt-oss-120b,qwen/qwen3.8-27b'))))),
        'timeout_seconds' => (int) env('GROQ_TIMEOUT_SECONDS', 10),
        // Answers written by the model for each client in 24 hours; past that, the help center answers.
        'daily_answers_per_user' => (int) env('GROQ_DAILY_ANSWERS_PER_USER', 30),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
