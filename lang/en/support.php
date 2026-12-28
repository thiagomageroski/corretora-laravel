<?php

return [
    'withdrawal_fee_user' => 'The PIX fee is deducted from the amount received.',
    'withdrawal_fee_platform' => 'The PIX fee is paid by FastBroker.',

    'topics' => [
        'what_is' => [
            'question' => 'What is binary options trading?',
            'keywords' => 'call put predict price up down above below works fastbroker fast broker platform',
            'answer' => 'It means predicting whether an asset’s price will end above (CALL) or below (PUT) the entry price at the end of the chosen duration. If you are right, you get back the trade amount plus the payout shown before confirming. If you are wrong, you lose the trade amount. If the price ends exactly at the entry price, the amount comes back to you. You do not buy the asset.',
        ],
        'risk' => [
            'question' => 'Is binary options trading risky?',
            'keywords' => 'lose risk loss guaranteed profit earn money safe trust addiction',
            'answer' => 'Yes, the risk is high: you can lose the full amount of each trade, and most people who trade this kind of product lose money. With a :payout payout, you need to win more than :break_even of your trades just to break even. Past results do not guarantee future results. Practice on the demo account and only trade with money you can afford to lose. Details are on the Risk disclosure page.',
        ],
        'demo' => [
            'question' => 'What is the demo account?',
            'keywords' => 'virtual practice train reset refill balance switch change real account',
            'answer' => 'It is an account with a virtual balance for practice, with no cash value. You can reset it whenever you like, but it cannot be withdrawn or moved to the real account. Switch between the two with the DEMO ACCOUNT and REAL ACCOUNT buttons at the top of the screen. The two balances never mix.',
        ],
        'balance' => [
            'question' => 'Where do I see my balance?',
            'keywords' => 'balance money available reserved account hide statement transactions',
            'answer' => 'The balance of the account in use is at the top of the screen. Switch between DEMO ACCOUNT and REAL ACCOUNT to see each one. The amount in open trades and pending withdrawals is reserved and is not part of the available balance. Deposits, withdrawals, bonuses and adjustments are in Transaction history, in the account menu; trades are in History.',
        ],
        'how_to_trade' => [
            'question' => 'How do I place a trade?',
            'keywords' => 'open trade buy call put entry button chart',
            'answer' => '1. Pick the asset on the chart, under Trade. 2. In the trade panel, set the amount and the duration. 3. Check the payout shown for the asset. 4. Click CALL if you think the price will go up, or PUT if you think it will go down.',
        ],
        'trade_limits' => [
            'question' => 'What are the amounts and durations of a trade?',
            'keywords' => 'minimum maximum limit amount stake duration time expiry minutes simultaneous open',
            'answer' => 'Each trade ranges from :min_stake to :max_stake. The available durations are :durations. You can keep up to :max_open trades open at the same time.',
        ],
        'payout' => [
            'question' => 'How much does a trade pay?',
            'keywords' => 'payout return percentage percent profit gain pays',
            'answer' => 'The standard payout is :payout of the trade amount, and each asset shows its own payout before you confirm. The payout is locked in when the trade opens; later changes do not affect open trades.',
        ],
        'result' => [
            'question' => 'How is the result of a trade calculated?',
            'keywords' => 'entry price closing close expiry candle quote wrong different manipulation tie neutral binance',
            'answer' => 'The entry price is the latest quote received from the data provider. Expiry is the next whole second after that quote plus the chosen duration. The closing price is the close of the 1-second candle immediately before expiry, as reported by the provider. A price equal to the entry returns the amount. Entry, expiry and result are set by the server, and both prices appear in the trade details, under History.',
        ],
        'otc' => [
            'question' => 'What are OTC currency pairs?',
            'keywords' => 'otc forex currency simulated simulation real market price manipulation reaforex pair weekend',
            'answer' => 'Pairs with OTC in their name have the platform’s own quote, formed by a model. It may differ from the foreign exchange market quote. The model starts from the European Central Bank reference rate and uses public random draws; it receives no information about trades or customers. They run 24 hours a day, every day.',
        ],
        'voided' => [
            'question' => 'Why was my trade voided?',
            'keywords' => 'voided canceled returned refunded trade no price error',
            'answer' => 'A trade is voided when there is no reference price within :grace seconds after expiry, or when there is an obvious price error. In these cases, the trade amount goes back to the balance.',
        ],
        'cancel_trade' => [
            'question' => 'Can I cancel a trade after opening it?',
            'keywords' => 'cancel undo void close early before open trade',
            'answer' => 'No. An open trade runs until expiry and cannot be canceled or closed early.',
        ],
        'follow_trades' => [
            'question' => 'Where do I see my trades?',
            'keywords' => 'history open result last latest trades statement statistics',
            'answer' => 'Open trades and the latest closed ones are in the trades bar below the chart (Show trades) and in the History panel, in the side menu. The full history, with filters by instrument, account, result and period, is in Trade history, in the account menu.',
        ],
        'assets' => [
            'question' => 'Which assets can I trade?',
            'keywords' => 'currencies crypto cryptocurrencies bitcoin forex stocks unavailable closed market hours pair pairs',
            'answer' => 'The full list, with each asset’s payout, is in the chart’s asset picker. Today, the assets open for trading are the cryptocurrencies, which run 24 hours a day, every day, and the forex pairs. On the real account, the main pairs such as EUR/USD, GBP/USD and USD/JPY are open; the other forex pairs, such as USD/BRL, trade on the demo account only. Pairs with the yen or the New Zealand dollar close at the weekend. The other assets show as unavailable. An asset also becomes unavailable when there is no recent quote.',
        ],
        'deposit_how' => [
            'question' => 'How do I deposit into my account?',
            'keywords' => 'pix qr code deposit add money fund balance pay card crypto',
            'answer' => 'Click Deposit at the top of the screen, enter the amount and the CPF, and generate the PIX QR Code. Then just pay in your banking app, from an account under your own CPF. On the first deposit, the CPF and phone you enter become linked to your account. PIX is the only deposit method.',
        ],
        'deposit_limits' => [
            'question' => 'What is the minimum deposit? Is there a fee?',
            'keywords' => 'deposit minimum maximum limit fee charge cost',
            'answer' => 'Deposits range from :min_deposit to :max_deposit and have no fee.',
        ],
        'deposit_time' => [
            'question' => 'How long does a deposit take to show up?',
            'keywords' => 'deposit delay missing confirm credit pending review pix paid expired qr code',
            'answer' => 'Usually seconds: the balance arrives as soon as the bank confirms the payment. Each QR Code is valid for :deposit_minutes minutes. Payments made from another CPF, for a different amount than charged, or after expiry are reviewed before any credit. You can follow the status in Transaction history, in the account menu.',
        ],
        'withdraw_how' => [
            'question' => 'How do I withdraw?',
            'keywords' => 'withdraw withdrawal cash out pix key take money transfer bank',
            'answer' => 'In your account menu, choose Withdraw funds, enter the amount and a PIX key registered under your CPF. Only real money can be withdrawn: the demo balance and locked bonus cannot. You can follow the request in Transaction history.',
        ],
        'withdraw_limits' => [
            'question' => 'Is there a minimum withdrawal? Is there a fee?',
            'keywords' => 'withdraw withdrawal minimum maximum daily limit fee charge cost',
            'answer' => 'The minimum withdrawal is :min_withdrawal, and the maximum is :max_withdrawal per withdrawal and :daily_withdrawal in 24 hours. :withdrawal_fee',
        ],
        'withdraw_time' => [
            'question' => 'How long does a withdrawal take?',
            'keywords' => 'withdraw withdrawal delay time review pending missing cancel rejected failed reserved',
            'answer' => 'The amount leaves your available balance right away and is reserved. For security, the request is reviewed before sending and is only completed once the transfer is confirmed; there is no fixed time. While it is under review, you can cancel and the amount comes back right away. Declined or failed withdrawals have their amount returned to the balance.',
        ],
        'bonus' => [
            'question' => 'How does the bonus work? Can I withdraw it?',
            'keywords' => 'bonus rollover volume release unlock locked withdraw promotion cancel',
            'answer' => 'The bonus stays locked until you reach the required trading volume (rollover): :rollover times the sum of the deposit and the bonus. Only real-account trades closed with a win or a loss count. Once the volume is reached, the bonus balance becomes real money, up to the amount of the bonus received. Trades use real money first and the bonus afterwards. Your real money can be withdrawn at any time, and a bonus in progress can be canceled under Promotions.',
        ],
        'coupons' => [
            'question' => 'How do I use a coupon?',
            'keywords' => 'coupon code promotion welcome discount offer silver gold diamond level',
            'answer' => 'Your coupons are in the Promotions panel, in the side menu, with the percentage, maximum amount, minimum deposit and expiry of each one. Apply the coupon when creating the deposit. Each coupon can be used once per customer, and only one per deposit. The welcome coupon is valid for :coupon_days days from registration. The bonus arrives when the deposit is confirmed.',
        ],
        'tournaments' => [
            'question' => 'How do tournaments work?',
            'keywords' => 'tournament competition ranking leaderboard prize registration fee join',
            'answer' => 'Tournaments are played on the real account, with your own balance. Trades with real money opened after you join and before the end count. The ranking is by the net profit of those trades. The entry fee, when there is one, comes out of real money and is only returned if the tournament is canceled. Prizes are paid in real money to the real account. Dates, fee, minimum balance and prizes are in the Tournaments panel.',
        ],
        'cpf' => [
            'question' => 'Why do I need to provide my CPF?',
            'keywords' => 'cpf document holder identity verification third party someone else bank account',
            'answer' => 'The real account is tied to one person: deposits must come from an account under your CPF and withdrawals only go to PIX keys registered under it. This protects your money. A CPF can only be linked to one account.',
        ],
        'eligibility' => [
            'question' => 'Who can have a FastBroker account?',
            'keywords' => 'age minor years register registration two accounts family another account eligible',
            'answer' => 'Registration is free and personal, with a single account per person. The real account is only for people over :minimum_age and requires a valid CPF. The account cannot be transferred, sold or used by third parties.',
        ],
        'change_data' => [
            'question' => 'How do I change my details or password?',
            'keywords' => 'password email phone profile details change forgot name photo settings language',
            'answer' => 'Open your account menu in the top right corner and choose Personal data or All settings. If you forgot your password, use password recovery on the sign-in screen.',
        ],
        'security' => [
            'question' => 'How do I make my account safer?',
            'keywords' => 'security hacked two-step verification 2fa devices sessions unauthorized access scam',
            'answer' => 'Use a unique password and turn on two-step verification in My account. There you can also see connected devices and sign out sessions. If you suspect unauthorized access, change your password right away and write to support. FastBroker never asks for your password by e-mail, phone or message.',
        ],
        'chart_tools' => [
            'question' => 'Which indicators and tools does the chart have?',
            'keywords' => 'indicator indicators rsi macd bollinger moving average stochastic volume fibonacci trend support resistance draw line candles bars timeframe period scale zoom technical analysis',
            'answer' => 'On the Trade screen, the chart tools offer: chart type (candles, bars, line and area); candle period from 1 second to 1 day; normal, percentage and logarithmic scale; the indicators Volume (when the provider reports it), Moving average 20, Exponential average 50, Bollinger Bands, RSI 14, MACD and Stochastic; and drawings for support or resistance, trend line and Fibonacci retracement.',
        ],
        'calendar' => [
            'question' => 'What is the economic calendar?',
            'keywords' => 'economic calendar analysis news events schedule impact rates inflation payroll',
            'answer' => 'The Analysis panel, in the side menu, shows the economic events of the week, with the time in your time zone, importance, forecast, previous value and affected assets. You can filter by impact.',
        ],
        'leaderboard' => [
            'question' => 'How does the leaderboard work?',
            'keywords' => 'leaders leaderboard ranking best traders anonymous appear name profit',
            'answer' => 'The Leaders panel shows the clients with the highest net result on the real account today, this week and this month. You appear with your first name and last-name initial, or as “Anonymous trader” if you turn off Appear on the leaderboard in My account.',
        ],
        'preferences' => [
            'question' => 'How do I customize the platform?',
            'keywords' => 'customize settings preferences keyboard shortcuts confirmation default amount default duration hide balance scale size appearance restore animations slow time zone',
            'answer' => 'In My account, under Trading and appearance, you set the period, type and indicators the chart opens with, the default amount and duration, the confirmation before trading, the keyboard shortcuts, the interface scale and whether the balance is hidden. If the screen is slow, turn off the real-time animations there. The time zone is under Personal data.',
        ],
        'notifications' => [
            'question' => 'How do I turn notifications and sounds on or off?',
            'keywords' => 'notification notifications notice alert sound email receipt offers turn off',
            'answer' => 'In My account, under Notifications. There are emails about deposits and withdrawals, news and offers and, on the platform, the notice and the sound when a trade closes. Security notices by email are always sent.',
        ],
        'pix_keys' => [
            'question' => 'How do I add or remove a PIX key?',
            'keywords' => 'pix key add save remove change payment methods bank',
            'answer' => 'In My account, under Payment methods, you save up to 5 keys registered under your CPF and pick one of them when withdrawing.',
        ],
        'statement' => [
            'question' => 'How do I download my account statement?',
            'keywords' => 'statement download spreadsheet csv monthly receipt tax report export',
            'answer' => 'In My account, you download the monthly statement as a spreadsheet (CSV), for the real or the demo account, with date, type, amounts and the balance after each entry.',
        ],
        'app' => [
            'question' => 'Is there a mobile app?',
            'keywords' => 'app mobile phone download install android iphone ios play store computer program browser',
            'answer' => 'There is no app to download. FastBroker runs right in the browser, on computers and phones, with the same account.',
        ],
        'close_account' => [
            'question' => 'How do I close my account or delete my data?',
            'keywords' => 'close delete remove erase account data privacy stop break',
            'answer' => 'In My account, you can close the account or ask for your data to be deleted. Before that, you must wait for open trades and pending withdrawals to finish and withdraw the real account balance. A closed account only works again if you ask support to reopen it.',
        ],
    ],
];
