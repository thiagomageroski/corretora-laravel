<?php

namespace Database\Seeders;

/**
 * Instrument metadata only: names and symbols, never prices. Provider mappings
 * marked null have no confirmed data source yet, so those assets show as
 * unavailable until an administrator configures one.
 */
final class AssetCatalog
{
    private const CURRENCY_NAMES = [
        'EUR' => 'Euro', 'USD' => 'Dólar americano', 'GBP' => 'Libra esterlina', 'JPY' => 'Iene japonês',
        'CHF' => 'Franco suíço', 'AUD' => 'Dólar australiano', 'CAD' => 'Dólar canadense', 'NZD' => 'Dólar neozelandês',
        'BRL' => 'Real brasileiro', 'MXN' => 'Peso mexicano', 'ZAR' => 'Rand sul-africano', 'TRY' => 'Lira turca',
        'SEK' => 'Coroa sueca', 'NOK' => 'Coroa norueguesa', 'DKK' => 'Coroa dinamarquesa', 'PLN' => 'Zlóti polonês',
        'SGD' => 'Dólar de Singapura', 'HKD' => 'Dólar de Hong Kong', 'CZK' => 'Coroa tcheca', 'HUF' => 'Florim húngaro',
        'INR' => 'Rupia indiana', 'CNH' => 'Yuan offshore', 'KRW' => 'Won sul-coreano',
    ];

    /**
     * Pairs shown at the top of the forex list, in this order.
     */
    public const FOREX_FIRST = ['EUR/USD', 'GBP/USD', 'AUD/USD', 'USD/JPY', 'USD/BRL', 'EUR/GBP', 'EUR/BRL'];

    private const OTC_PAIRS = [
        'EUR/USD', 'GBP/USD', 'USD/JPY', 'USD/CHF', 'USD/CAD', 'AUD/USD', 'NZD/USD', 'EUR/GBP', 'EUR/JPY', 'EUR/CHF',
        'EUR/CAD', 'EUR/AUD', 'EUR/NZD', 'GBP/JPY', 'GBP/CHF', 'GBP/CAD', 'GBP/AUD', 'GBP/NZD', 'AUD/JPY', 'AUD/CHF',
        'AUD/CAD', 'AUD/NZD', 'NZD/JPY', 'NZD/CHF', 'NZD/CAD', 'CAD/JPY', 'CAD/CHF', 'CHF/JPY', 'USD/SGD',
        'USD/MXN', 'USD/ZAR', 'USD/BRL', 'EUR/PLN', 'EUR/SEK', 'EUR/NOK', 'GBP/SGD', 'AUD/SGD',
        'NZD/SGD', 'SGD/JPY', 'EUR/TRY', 'GBP/TRY', 'USD/CNH', 'EUR/CNH', 'AUD/CNH', 'USD/INR', 'USD/KRW',
        'EUR/BRL', 'GBP/BRL', 'EUR/MXN', 'EUR/ZAR', 'GBP/ZAR', 'USD/SEK', 'USD/NOK', 'USD/DKK', 'USD/PLN', 'GBP/PLN',
        'EUR/SGD', 'EUR/HKD', 'USD/CZK', 'EUR/CZK', 'USD/HUF', 'EUR/HUF',
    ];

    /**
     * Pairs priced by the Forex Lab API, with the session its sources follow: some
     * quote around the clock, others close for the weekend.
     */
    private const FOREX_LAB_SESSIONS = [
        'always' => [
            'EUR/USD', 'GBP/USD', 'USD/CHF', 'AUD/USD', 'USD/CAD', 'EUR/GBP', 'EUR/CHF', 'EUR/AUD', 'GBP/AUD', 'EUR/CAD',
            'GBP/CAD', 'AUD/CAD', 'EUR/BRL', 'GBP/BRL', 'GBP/CHF', 'AUD/CHF', 'CAD/CHF', 'EUR/TRY',
        ],
        'fx' => [
            'USD/JPY', 'NZD/USD', 'EUR/JPY', 'GBP/JPY', 'AUD/JPY', 'CAD/JPY', 'CHF/JPY', 'NZD/JPY', 'AUD/NZD', 'GBP/NZD',
            'EUR/NZD', 'NZD/CHF', 'NZD/CAD', 'USD/MXN', 'EUR/MXN', 'USD/ZAR', 'EUR/ZAR', 'GBP/ZAR', 'USD/SEK', 'EUR/SEK',
            'USD/NOK', 'EUR/NOK',
        ],
    ];

    /**
     * @return array<string, string>
     */
    public static function categories(): array
    {
        return [
            'forex' => 'Forex',
            'crypto' => 'Criptomoedas',
            'stocks' => 'Ações',
            'indices' => 'Índices',
            'commodities' => 'Commodities',
            'etfs' => 'ETFs',
        ];
    }

    /**
     * @return list<array{category: string, symbol: string, name: string, provider_code: ?string, provider_symbol: ?string, price_basis: ?string, session: string, sort: int}>
     */
    public static function assets(): array
    {
        $rows = [
            ...self::forexWithOtc(),
            ...self::crypto(),
            ...self::stocks(),
            ...self::indices(),
            ...self::commodities(),
            ...self::etfs(),
        ];
        $positions = [];

        return array_map(function (array $row) use (&$positions): array {
            $positions[$row['category']] = ($positions[$row['category']] ?? 0) + 1;

            return [...$row, 'sort' => $positions[$row['category']]];
        }, $rows);
    }

    /**
     * The symbol of a pair's OTC version.
     */
    public static function otcSymbol(string $pair): string
    {
        return "{$pair} (OTC)";
    }

    /**
     * The forex list as traders see it: the pairs of FOREX_FIRST on top, then the
     * other market pairs, then the OTC pairs without one. A pair's OTC version
     * sits right below it, or in its place when the pair has no market version.
     *
     * @return list<array<string, ?string>>
     */
    private static function forexWithOtc(): array
    {
        $market = array_column(self::forex(), null, 'symbol');
        $otc = array_column(self::otcForex(), null, 'symbol');
        $pairs = array_unique([...self::FOREX_FIRST, ...array_keys($market), ...self::OTC_PAIRS]);
        $rows = [];

        foreach ($pairs as $pair) {
            array_push($rows, ...array_filter([$market[$pair] ?? null, $otc[self::otcSymbol($pair)] ?? null]));
        }

        return $rows;
    }

    /**
     * @return list<array<string, ?string>>
     */
    private static function forex(): array
    {
        $pairs = [
            'EUR/USD', 'GBP/USD', 'USD/JPY', 'USD/CHF', 'AUD/USD', 'USD/CAD', 'NZD/USD', 'EUR/GBP', 'EUR/JPY', 'GBP/JPY',
            'EUR/CHF', 'AUD/JPY', 'CAD/JPY', 'CHF/JPY', 'NZD/JPY', 'EUR/AUD', 'GBP/AUD', 'EUR/CAD', 'GBP/CAD', 'AUD/CAD',
            'AUD/NZD', 'GBP/NZD', 'EUR/BRL', 'GBP/BRL', 'EUR/NZD', 'GBP/CHF', 'AUD/CHF', 'CAD/CHF', 'NZD/CHF',
            'NZD/CAD', 'USD/MXN', 'EUR/MXN', 'USD/ZAR', 'EUR/ZAR', 'GBP/ZAR', 'EUR/TRY', 'USD/SEK', 'EUR/SEK',
            'USD/NOK', 'EUR/NOK',
        ];

        return array_map(function (string $pair): array {
            $session = array_find_key(self::FOREX_LAB_SESSIONS, fn (array $covered): bool => in_array($pair, $covered, true));

            return self::row('forex', $pair, self::pairName($pair), 'forexlab', $pair, null, $session);
        }, $pairs);
    }

    /**
     * Currency pairs priced by the platform's own OTC model, marked (OTC) in the symbol.
     *
     * @return list<array<string, ?string>>
     */
    private static function otcForex(): array
    {
        return array_map(fn (string $pair): array => self::row(
            'forex', self::otcSymbol($pair), self::pairName($pair), 'reaforex', str_replace('/', '', $pair).'-OTC', substr($pair, 4), 'always',
        ), self::OTC_PAIRS);
    }

    private static function pairName(string $pair): string
    {
        [$base, $quote] = explode('/', $pair);

        return self::CURRENCY_NAMES[$base].' / '.self::CURRENCY_NAMES[$quote];
    }

    /**
     * Binance lists these against USDT, not USD; price_basis makes that visible.
     * Availability was checked against the exchange listing on 2026-11-06 and is
     * kept current by market:sync-catalog.
     *
     * @return list<array<string, ?string>>
     */
    private static function crypto(): array
    {
        $coins = [
            'BTC' => 'Bitcoin', 'ETH' => 'Ethereum', 'BNB' => 'BNB', 'SOL' => 'Solana', 'XRP' => 'XRP', 'ADA' => 'Cardano',
            'DOGE' => 'Dogecoin', 'TRX' => 'TRON', 'AVAX' => 'Avalanche', 'DOT' => 'Polkadot', 'LINK' => 'Chainlink',
            'LTC' => 'Litecoin', 'BCH' => 'Bitcoin Cash', 'NEAR' => 'NEAR Protocol', 'UNI' => 'Uniswap', 'ATOM' => 'Cosmos',
            'ETC' => 'Ethereum Classic', 'APT' => 'Aptos', 'ARB' => 'Arbitrum', 'OP' => 'Optimism', 'POL' => 'Polygon',
            'SHIB' => 'Shiba Inu', 'PEPE' => 'Pepe', 'FIL' => 'Filecoin', 'ICP' => 'Internet Computer', 'HBAR' => 'Hedera',
            'VET' => 'VeChain', 'ALGO' => 'Algorand', 'XLM' => 'Stellar', 'AAVE' => 'Aave', 'SUI' => 'Sui',
            'INJ' => 'Injective', 'TIA' => 'Celestia', 'SEI' => 'Sei', 'RUNE' => 'THORChain', 'SAND' => 'The Sandbox',
            'MANA' => 'Decentraland', 'AXS' => 'Axie Infinity', 'GRT' => 'The Graph', 'CRV' => 'Curve DAO', 'SNX' => 'Synthetix',
            'COMP' => 'Compound', 'LDO' => 'Lido DAO', 'EGLD' => 'MultiversX', 'THETA' => 'Theta Network', 'XTZ' => 'Tezos',
            'KAVA' => 'Kava', 'FET' => 'Artificial Superintelligence Alliance', 'RENDER' => 'Render', 'IMX' => 'Immutable',
            'STX' => 'Stacks', 'WLD' => 'Worldcoin', 'JUP' => 'Jupiter', 'ENA' => 'Ethena', 'GALA' => 'Gala',
            'CHZ' => 'Chiliz', 'ZEC' => 'Zcash', 'DASH' => 'Dash', 'NEO' => 'NEO', 'QTUM' => 'Qtum',
        ];

        $rows = [];
        foreach ($coins as $code => $name) {
            $rows[] = self::row('crypto', "{$code}/USD", $name, 'binance', "{$code}USDT", 'USDT', 'always');
        }

        return $rows;
    }

    /**
     * @return list<array<string, ?string>>
     */
    private static function stocks(): array
    {
        $companies = [
            'AAPL' => 'Apple', 'MSFT' => 'Microsoft', 'NVDA' => 'NVIDIA', 'AMZN' => 'Amazon', 'GOOGL' => 'Alphabet (Google)',
            'META' => 'Meta Platforms', 'TSLA' => 'Tesla', 'NFLX' => 'Netflix', 'AMD' => 'Advanced Micro Devices', 'INTC' => 'Intel',
            'COIN' => 'Coinbase', 'PYPL' => 'PayPal', 'UBER' => 'Uber', 'DIS' => 'Walt Disney', 'WMT' => 'Walmart',
            'KO' => 'Coca-Cola', 'MCD' => "McDonald's", 'V' => 'Visa', 'MA' => 'Mastercard', 'BRK.B' => 'Berkshire Hathaway',
            'JPM' => 'JPMorgan Chase', 'BAC' => 'Bank of America', 'WFC' => 'Wells Fargo', 'C' => 'Citigroup', 'GS' => 'Goldman Sachs',
            'MS' => 'Morgan Stanley', 'AXP' => 'American Express', 'BLK' => 'BlackRock', 'SCHW' => 'Charles Schwab', 'USB' => 'U.S. Bancorp',
            'JNJ' => 'Johnson & Johnson', 'PFE' => 'Pfizer', 'MRK' => 'Merck', 'ABBV' => 'AbbVie', 'LLY' => 'Eli Lilly',
            'UNH' => 'UnitedHealth', 'TMO' => 'Thermo Fisher', 'ABT' => 'Abbott', 'BMY' => 'Bristol-Myers Squibb', 'AMGN' => 'Amgen',
            'GILD' => 'Gilead Sciences', 'CVS' => 'CVS Health', 'MDT' => 'Medtronic', 'ORCL' => 'Oracle', 'CRM' => 'Salesforce',
            'ADBE' => 'Adobe', 'CSCO' => 'Cisco', 'IBM' => 'IBM', 'QCOM' => 'Qualcomm', 'TXN' => 'Texas Instruments',
            'AVGO' => 'Broadcom', 'MU' => 'Micron', 'AMAT' => 'Applied Materials', 'LRCX' => 'Lam Research', 'NOW' => 'ServiceNow',
            'INTU' => 'Intuit', 'SHOP' => 'Shopify', 'SQ' => 'Block', 'SNOW' => 'Snowflake', 'PLTR' => 'Palantir',
            'ABNB' => 'Airbnb', 'LYFT' => 'Lyft', 'SNAP' => 'Snap', 'PINS' => 'Pinterest', 'SPOT' => 'Spotify',
            'RBLX' => 'Roblox', 'EA' => 'Electronic Arts', 'TTWO' => 'Take-Two Interactive', 'SONY' => 'Sony', 'BABA' => 'Alibaba',
            'JD' => 'JD.com', 'PDD' => 'PDD Holdings', 'NIO' => 'NIO', 'TSM' => 'Taiwan Semiconductor', 'ASML' => 'ASML',
            'SAP' => 'SAP', 'TM' => 'Toyota', 'HMC' => 'Honda', 'F' => 'Ford', 'GM' => 'General Motors',
            'RIVN' => 'Rivian', 'LCID' => 'Lucid', 'BA' => 'Boeing', 'LMT' => 'Lockheed Martin', 'RTX' => 'RTX',
            'GE' => 'GE Aerospace', 'CAT' => 'Caterpillar', 'DE' => 'Deere', 'HON' => 'Honeywell', 'MMM' => '3M',
            'UPS' => 'UPS', 'FDX' => 'FedEx', 'XOM' => 'Exxon Mobil', 'CVX' => 'Chevron', 'COP' => 'ConocoPhillips',
            'SLB' => 'Schlumberger', 'PG' => 'Procter & Gamble', 'PEP' => 'PepsiCo', 'COST' => 'Costco', 'TGT' => 'Target',
            'HD' => 'Home Depot', 'LOW' => "Lowe's", 'NKE' => 'Nike', 'SBUX' => 'Starbucks', 'T' => 'AT&T',
            'VZ' => 'Verizon', 'TMUS' => 'T-Mobile US', 'CMCSA' => 'Comcast', 'PBR' => 'Petrobras (ADR)', 'VALE' => 'Vale (ADR)',
            'ITUB' => 'Itaú Unibanco (ADR)', 'BBD' => 'Bradesco (ADR)', 'NU' => 'Nu Holdings', 'MELI' => 'MercadoLibre',
        ];

        $rows = [];
        foreach ($companies as $ticker => $name) {
            $rows[] = self::row('stocks', $ticker, $name, 'twelvedata', $ticker, 'USD', 'us_equities');
        }

        return $rows;
    }

    /**
     * @return list<array<string, ?string>>
     */
    private static function indices(): array
    {
        $indices = [
            ['SPX', 'S&P 500', 'us_equities'], ['NDX', 'NASDAQ 100', 'us_equities'], ['DJI', 'Dow Jones', 'us_equities'],
            ['DAX', 'DAX 40', 'eu_equities'], ['UKX', 'FTSE 100', 'uk_equities'], ['PX1', 'CAC 40', 'eu_equities'],
            ['N225', 'Nikkei 225', 'jp_equities'], ['IBOV', 'IBOVESPA', 'br_equities'], ['RUT', 'Russell 2000', 'us_equities'],
            ['SX5E', 'Euro Stoxx 50', 'eu_equities'],
        ];

        return array_map(fn (array $index): array => self::row('indices', $index[0], $index[1], null, null, null, $index[2]), $indices);
    }

    /**
     * @return list<array<string, ?string>>
     */
    private static function commodities(): array
    {
        $commodities = [
            'XAU/USD' => 'Ouro', 'XAG/USD' => 'Prata', 'WTI' => 'Petróleo WTI', 'BRENT' => 'Petróleo Brent', 'NATGAS' => 'Gás natural',
            'COPPER' => 'Cobre', 'XPT/USD' => 'Platina', 'XPD/USD' => 'Paládio', 'COFFEE' => 'Café', 'SUGAR' => 'Açúcar',
            'CORN' => 'Milho', 'SOYBEAN' => 'Soja', 'WHEAT' => 'Trigo',
        ];

        $rows = [];
        foreach ($commodities as $symbol => $name) {
            $rows[] = self::row('commodities', $symbol, $name, null, null, null, 'commodities');
        }

        return $rows;
    }

    /**
     * @return list<array<string, ?string>>
     */
    private static function etfs(): array
    {
        $etfs = [
            'SPY' => 'SPDR S&P 500', 'QQQ' => 'Invesco QQQ', 'DIA' => 'SPDR Dow Jones', 'IWM' => 'iShares Russell 2000',
            'VTI' => 'Vanguard Total Stock Market', 'VOO' => 'Vanguard S&P 500', 'GLD' => 'SPDR Gold Shares', 'SLV' => 'iShares Silver Trust',
            'ARKK' => 'ARK Innovation', 'XLF' => 'Financial Select Sector SPDR',
        ];

        $rows = [];
        foreach ($etfs as $ticker => $name) {
            $rows[] = self::row('etfs', $ticker, $name, 'twelvedata', $ticker, 'USD', 'us_equities');
        }

        return $rows;
    }

    /**
     * @return array<string, ?string>
     */
    private static function row(string $category, string $symbol, string $name, ?string $providerCode, ?string $providerSymbol, ?string $priceBasis, string $session): array
    {
        return [
            'category' => $category,
            'symbol' => $symbol,
            'name' => $name,
            'provider_code' => $providerCode,
            'provider_symbol' => $providerSymbol,
            'price_basis' => $priceBasis,
            'session' => $session,
        ];
    }
}
