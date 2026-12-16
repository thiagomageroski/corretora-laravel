import { defineMessages, getActiveLocale, pick } from '@/lib/i18n';

/**
 * Portuguese names for the economic calendar's events, and short explanations
 * of them in every language.
 * The feed (Forex Factory) titles events in English with a fairly fixed
 * vocabulary, so known titles are translated piece by piece; anything not
 * recognised keeps its original title. Explanations describe what kind of
 * release it is; they never carry numbers.
 */

const NAMES: Record<string, string> = {
    CPI: 'Índice de Preços ao Consumidor (IPC)',
    'Core CPI': 'Núcleo do IPC',
    'Trimmed Mean CPI': 'IPC média aparada',
    'Median CPI': 'IPC mediano',
    PPI: 'Índice de Preços ao Produtor (IPP)',
    'Core PPI': 'Núcleo do IPP',
    'PPI Input': 'IPP de insumos',
    'PPI Output': 'IPP de produção',
    'PCE Price Index': 'Índice de preços PCE',
    'Core PCE Price Index': 'Núcleo do índice de preços PCE',
    GDP: 'PIB',
    'GDP Price Index': 'Índice de preços do PIB',
    'Non-Farm Employment Change': 'Payroll: criação de empregos (exceto agrícola)',
    'ADP Non-Farm Employment Change': 'ADP: criação de empregos privados',
    'Unemployment Rate': 'Taxa de desemprego',
    'Unemployment Claims': 'Pedidos de seguro-desemprego',
    'Unemployment Change': 'Variação do desemprego',
    'Average Hourly Earnings': 'Ganho médio por hora',
    'Average Earnings Index 3m/y': 'Índice de ganhos médios (3 meses/ano)',
    'Employment Change': 'Variação do emprego',
    'Claimant Count Change': 'Pedidos de auxílio-desemprego',
    'JOLTS Job Openings': 'JOLTS: vagas de emprego abertas',
    'Employment Cost Index': 'Índice de custo do emprego',
    'Wage Price Index': 'Índice de preços dos salários',
    'Labor Productivity': 'Produtividade do trabalho',
    'Retail Sales': 'Vendas no varejo',
    'Core Retail Sales': 'Núcleo das vendas no varejo',
    'Personal Spending': 'Gastos pessoais',
    'Personal Income': 'Renda pessoal',
    'Household Spending': 'Gastos das famílias',
    'ISM Manufacturing PMI': 'PMI industrial ISM',
    'ISM Services PMI': 'PMI de serviços ISM',
    'Manufacturing PMI': 'PMI industrial',
    'Services PMI': 'PMI de serviços',
    'Composite PMI': 'PMI composto',
    'Construction PMI': 'PMI da construção',
    'Caixin Manufacturing PMI': 'PMI industrial Caixin',
    'Caixin Services PMI': 'PMI de serviços Caixin',
    'Ivey PMI': 'PMI Ivey',
    'Federal Funds Rate': 'Decisão do Fed sobre a taxa de juros',
    'FOMC Statement': 'Comunicado do FOMC',
    'FOMC Press Conference': 'Coletiva de imprensa do FOMC',
    'FOMC Meeting Minutes': 'Ata da reunião do FOMC',
    'FOMC Economic Projections': 'Projeções econômicas do FOMC',
    'Main Refinancing Rate': 'Decisão do BCE sobre a taxa de juros',
    'ECB Press Conference': 'Coletiva de imprensa do BCE',
    'Monetary Policy Statement': 'Comunicado de política monetária',
    'Monetary Policy Meeting Accounts': 'Ata da reunião de política monetária',
    'Official Bank Rate': 'Decisão do Banco da Inglaterra sobre a taxa de juros',
    'MPC Official Bank Rate Votes': 'Votos do MPC sobre a taxa de juros',
    'Monetary Policy Summary': 'Resumo de política monetária',
    'Cash Rate': 'Decisão do RBA sobre a taxa de juros',
    'RBA Rate Statement': 'Comunicado de juros do RBA',
    'RBA Press Conference': 'Coletiva de imprensa do RBA',
    'RBA Monetary Policy Statement': 'Relatório de política monetária do RBA',
    'Official Cash Rate': 'Decisão do RBNZ sobre a taxa de juros',
    'RBNZ Rate Statement': 'Comunicado de juros do RBNZ',
    'RBNZ Monetary Policy Statement': 'Relatório de política monetária do RBNZ',
    'RBNZ Press Conference': 'Coletiva de imprensa do RBNZ',
    'Overnight Rate': 'Decisão do Banco do Canadá sobre a taxa de juros',
    'BOC Rate Statement': 'Comunicado de juros do Banco do Canadá',
    'BOC Press Conference': 'Coletiva de imprensa do Banco do Canadá',
    'BOC Monetary Policy Report': 'Relatório de política monetária do Banco do Canadá',
    'BOJ Policy Rate': 'Decisão do Banco do Japão sobre a taxa de juros',
    'BOJ Policy Statement': 'Comunicado de política monetária do Banco do Japão',
    'BOJ Press Conference': 'Coletiva de imprensa do Banco do Japão',
    'BOJ Outlook Report': 'Relatório de perspectivas do Banco do Japão',
    'SNB Policy Rate': 'Decisão do SNB sobre a taxa de juros',
    'SNB Monetary Policy Assessment': 'Avaliação de política monetária do SNB',
    'SNB Press Conference': 'Coletiva de imprensa do SNB',
    'Trade Balance': 'Balança comercial',
    'Current Account': 'Conta corrente',
    'Industrial Production': 'Produção industrial',
    'Manufacturing Production': 'Produção manufatureira',
    'Manufacturing Sales': 'Vendas da indústria',
    'Factory Orders': 'Encomendas à indústria',
    'Durable Goods Orders': 'Encomendas de bens duráveis',
    'Core Durable Goods Orders': 'Núcleo das encomendas de bens duráveis',
    'Empire State Manufacturing Index': 'Índice industrial Empire State',
    'Philly Fed Manufacturing Index': 'Índice industrial do Fed da Filadélfia',
    'Richmond Manufacturing Index': 'Índice industrial do Fed de Richmond',
    'Tankan Manufacturing Index': 'Índice Tankan da indústria',
    'Tankan Non-Manufacturing Index': 'Índice Tankan de não manufaturados',
    'Building Permits': 'Licenças de construção',
    'Building Approvals': 'Aprovações de construção',
    'Housing Starts': 'Início de construções de casas',
    'Existing Home Sales': 'Vendas de casas existentes',
    'New Home Sales': 'Vendas de casas novas',
    'Pending Home Sales': 'Vendas pendentes de casas',
    'HPI': 'Índice de preços de imóveis',
    'House Price Index': 'Índice de preços de imóveis',
    'Prelim UoM Consumer Sentiment': 'Sentimento do consumidor da Univ. de Michigan (preliminar)',
    'Revised UoM Consumer Sentiment': 'Sentimento do consumidor da Univ. de Michigan (revisado)',
    'Prelim UoM Inflation Expectations': 'Expectativa de inflação da Univ. de Michigan (preliminar)',
    'Revised UoM Inflation Expectations': 'Expectativa de inflação da Univ. de Michigan (revisado)',
    'CB Consumer Confidence': 'Confiança do consumidor (Conference Board)',
    'Consumer Confidence': 'Confiança do consumidor',
    'GfK Consumer Climate': 'Clima do consumidor GfK',
    'ZEW Economic Sentiment': 'Sentimento econômico ZEW',
    'ifo Business Climate': 'Clima de negócios Ifo',
    'Sentix Investor Confidence': 'Confiança do investidor Sentix',
    'Crude Oil Inventories': 'Estoques de petróleo bruto',
    'Natural Gas Storage': 'Estoques de gás natural',
    'Bank Holiday': 'Feriado bancário',
    'Federal Budget Balance': 'Saldo do orçamento federal',
    'Inflation Expectations': 'Expectativa de inflação',
    'Unemployment Claims 4-Week Average': 'Média de 4 semanas dos pedidos de seguro-desemprego',
};

/** Who is speaking, for "X Speaks" titles. */
const SPEAKERS: [RegExp, string][] = [
    [/^Fed Chair /, 'Presidente do Fed, '],
    [/^Fed Vice Chair /, 'Vice-presidente do Fed, '],
    [/^FOMC Member /, 'Membro do FOMC, '],
    [/^ECB President-Designate /, 'Presidente designado do BCE, '],
    [/^ECB President /, 'Presidente do BCE, '],
    [/^ECB Vice President /, 'Vice-presidente do BCE, '],
    [/^ECB Chief Economist /, 'Economista-chefe do BCE, '],
    [/^BOE Gov /, 'Presidente do Banco da Inglaterra, '],
    [/^MPC Member /, 'Membro do MPC, '],
    [/^BOJ Gov /, 'Presidente do Banco do Japão, '],
    [/^RBA Gov /, 'Presidente do RBA, '],
    [/^RBA Deputy Gov /, 'Vice-presidente do RBA, '],
    [/^RBNZ Gov /, 'Presidente do RBNZ, '],
    [/^BOC Gov /, 'Presidente do Banco do Canadá, '],
    [/^SNB Chairman /, 'Presidente do SNB, '],
    [/^Treasury Sec /, 'Secretário do Tesouro, '],
    [/^President /, 'Presidente '],
];

const PREFIXES: [string, string][] = [
    ['German ', 'Alemanha'],
    ['French ', 'França'],
    ['Italian ', 'Itália'],
    ['Spanish ', 'Espanha'],
];

const STAGES: [string, string][] = [
    ['Flash ', 'preliminar'],
    ['Prelim ', 'preliminar'],
    ['Advance ', 'antecipado'],
    ['Final ', 'final'],
    ['Revised ', 'revisado'],
];

const PERIODS: [string, string][] = [
    [' m/m', 'mensal'],
    [' q/q', 'trimestral'],
    [' y/y', 'anual'],
    [' 3m/3m', 'trimestral'],
];

/**
 * The event's name in Portuguese, or null when the title is not recognised.
 * Other languages keep the feed's English title, the name traders know.
 */
export function translatedEventTitle(title: string): string | null {
    if (getActiveLocale() !== 'pt_BR') return null;

    const trimmed = title.trim();
    const speaks = trimmed.match(/^(.+) Speaks$/);

    if (speaks) {
        const who = speaks[1];

        for (const [pattern, role] of SPEAKERS) {
            if (pattern.test(who)) return `Discurso: ${role}${who.replace(pattern, '')}`;
        }

        return `Discurso: ${who}`;
    }

    const auction = trimmed.match(/^(\d+)-y Bond Auction$/);
    if (auction) return `Leilão de títulos de ${auction[1]} anos`;

    let rest = trimmed;
    let place: string | null = null;
    let stage: string | null = null;
    let period: string | null = null;

    for (const [prefix, name] of PREFIXES) {
        if (rest.startsWith(prefix)) {
            place = name;
            rest = rest.slice(prefix.length);
        }
    }

    if (!NAMES[rest]) {
        for (const [prefix, name] of STAGES) {
            if (rest.startsWith(prefix)) {
                stage = name;
                rest = rest.slice(prefix.length);
            }
        }
    }

    for (const [suffix, name] of PERIODS) {
        if (rest.endsWith(suffix)) {
            period = name;
            rest = rest.slice(0, -suffix.length);
        }
    }

    const name = NAMES[rest];
    if (!name) return null;

    const details = [period, stage].filter(Boolean).join(', ');

    return `${place ? `${place}: ` : ''}${name}${details ? ` (${details})` : ''}`;
}

const COUNTRIES = defineMessages({
    USD: [' dos Estados Unidos', ' in the United States', ' de Estados Unidos'],
    EUR: [' da Zona do Euro', ' in the Eurozone', ' de la zona del euro'],
    GBP: [' do Reino Unido', ' in the United Kingdom', ' del Reino Unido'],
    JPY: [' do Japão', ' in Japan', ' de Japón'],
    AUD: [' da Austrália', ' in Australia', ' de Australia'],
    NZD: [' da Nova Zelândia', ' in New Zealand', ' de Nueva Zelanda'],
    CAD: [' do Canadá', ' in Canada', ' de Canadá'],
    CHF: [' da Suíça', ' in Switzerland', ' de Suiza'],
    CNY: [' da China', ' in China', ' de China'],
});

const DESCRIPTIONS = defineMessages({
    currency: ['o {code}', 'the {code}', 'el {code}'],
    holidayAll: [
        'Feriado em vários mercados. A liquidez fica menor e os movimentos podem ser mais lentos ou irregulares.',
        'Holiday in several markets. Liquidity is thinner and moves can be slower or choppier.',
        'Feriado en varios mercados. La liquidez es menor y los movimientos pueden ser más lentos o irregulares.',
    ],
    eventAll: [
        'Evento que afeta vários mercados ao mesmo tempo. Quando o resultado foge do esperado, as moedas costumam se mover.',
        'Event that affects several markets at once. When the outcome differs from expectations, currencies tend to move.',
        'Evento que afecta a varios mercados a la vez. Cuando el resultado se aleja de lo esperado, las monedas suelen moverse.',
    ],
    holiday: [
        'Feriado{where}. Os mercados locais ficam fechados ou com pouca liquidez, e os movimentos podem ser mais lentos ou irregulares.',
        'Holiday{where}. Local markets are closed or thin, and moves can be slower or choppier.',
        'Feriado{where}. Los mercados locales cierran o tienen poca liquidez, y los movimientos pueden ser más lentos o irregulares.',
    ],
    rate: [
        'Decisão do banco central{where} sobre a taxa básica de juros. Juros acima do esperado costumam fortalecer {currency}; abaixo do esperado, enfraquecê-lo. Está entre os eventos de maior volatilidade.',
        'Central bank decision{where} on the policy interest rate. Rates above expectations tend to strengthen {currency}; below expectations, to weaken it. It is among the most volatile events.',
        'Decisión del banco central{where} sobre la tasa de interés de referencia. Tasas por encima de lo esperado suelen fortalecer {currency}; por debajo, debilitarlo. Está entre los eventos de mayor volatilidad.',
    ],
    talk: [
        'Comunicação de autoridades econômicas{where}. Não traz um número, mas sinais sobre os próximos passos dos juros e da economia podem mover {currency} com força enquanto acontece.',
        'Communication from economic authorities{where}. It brings no figure, but hints about the next steps for rates and the economy can move {currency} strongly while it happens.',
        'Comunicación de autoridades económicas{where}. No trae un número, pero las señales sobre los próximos pasos de las tasas y la economía pueden mover {currency} con fuerza mientras ocurre.',
    ],
    inflation: [
        'Mede a variação de preços{where}. Inflação acima da previsão aumenta a chance de juros mais altos, o que costuma fortalecer {currency}; abaixo da previsão, o efeito tende a ser o contrário.',
        'Measures the change in prices{where}. Inflation above the forecast raises the chance of higher rates, which tends to strengthen {currency}; below the forecast, the effect tends to be the opposite.',
        'Mide la variación de precios{where}. Una inflación por encima de la previsión aumenta la probabilidad de tasas más altas, lo que suele fortalecer {currency}; por debajo, el efecto tiende a ser el contrario.',
    ],
    unemployment: [
        'Mostra quantas pessoas estão sem emprego{where}. Um número acima da previsão indica economia mais fraca e costuma pesar sobre {currency}; abaixo da previsão, tende a ajudar.',
        'Shows how many people are out of work{where}. A figure above the forecast signals a weaker economy and tends to weigh on {currency}; below the forecast, it tends to help.',
        'Muestra cuántas personas están sin empleo{where}. Un número por encima de la previsión indica una economía más débil y suele pesar sobre {currency}; por debajo, tiende a ayudar.',
    ],
    employment: [
        'Mostra a saúde do mercado de trabalho{where}. Mais empregos e salários acima da previsão costumam fortalecer {currency}; números fracos tendem a enfraquecê-lo.',
        'Shows the health of the labor market{where}. More jobs and wages above the forecast tend to strengthen {currency}; weak numbers tend to weaken it.',
        'Muestra la salud del mercado laboral{where}. Más empleos y salarios por encima de la previsión suelen fortalecer {currency}; números débiles tienden a debilitarlo.',
    ],
    gdp: [
        'Mede o crescimento da economia{where}, a visão mais ampla da atividade. Crescimento acima da previsão costuma fortalecer {currency}; abaixo, enfraquecê-lo.',
        'Measures economic growth{where}, the broadest view of activity. Growth above the forecast tends to strengthen {currency}; below, to weaken it.',
        'Mide el crecimiento de la economía{where}, la visión más amplia de la actividad. Un crecimiento por encima de la previsión suele fortalecer {currency}; por debajo, debilitarlo.',
    ],
    pmi: [
        'Pesquisa com empresas{where} sobre produção, encomendas e emprego. Nos PMIs, acima de 50 indica expansão e abaixo de 50, contração. Resultado melhor que a previsão costuma favorecer {currency}.',
        'Survey of businesses{where} on output, orders and employment. In PMIs, above 50 means expansion and below 50, contraction. A result better than the forecast tends to favor {currency}.',
        'Encuesta a empresas{where} sobre producción, pedidos y empleo. En los PMI, por encima de 50 indica expansión y por debajo de 50, contracción. Un resultado mejor que la previsión suele favorecer {currency}.',
    ],
    sentiment: [
        'Pesquisa de confiança{where}: como consumidores ou empresas veem a economia. Confiança acima da previsão costuma antecipar mais gastos e investimento, o que favorece {currency}.',
        'Confidence survey{where}: how consumers or businesses see the economy. Confidence above the forecast tends to signal more spending and investment, which favors {currency}.',
        'Encuesta de confianza{where}: cómo ven la economía los consumidores o las empresas. Una confianza por encima de la previsión suele anticipar más gasto e inversión, lo que favorece {currency}.',
    ],
    retail: [
        'Mostra o consumo{where}, um dos motores da economia. Vendas e gastos acima da previsão costumam fortalecer {currency}; abaixo, enfraquecê-lo.',
        'Shows consumption{where}, one of the engines of the economy. Sales and spending above the forecast tend to strengthen {currency}; below, to weaken it.',
        'Muestra el consumo{where}, uno de los motores de la economía. Ventas y gastos por encima de la previsión suelen fortalecer {currency}; por debajo, debilitarlo.',
    ],
    housing: [
        'Indicador do setor imobiliário{where}, sensível aos juros e à confiança das famílias. Números acima da previsão costumam favorecer {currency}.',
        'Housing sector indicator{where}, sensitive to rates and household confidence. Figures above the forecast tend to favor {currency}.',
        'Indicador del sector inmobiliario{where}, sensible a las tasas y a la confianza de los hogares. Números por encima de la previsión suelen favorecer {currency}.',
    ],
    balance: [
        'Mostra o saldo entre o que entra e o que sai{where}. Um saldo melhor que a previsão costuma aumentar a procura pela moeda e favorecer {currency}.',
        'Shows the balance between what comes in and what goes out{where}. A balance better than the forecast tends to raise demand for the currency and favor {currency}.',
        'Muestra el saldo entre lo que entra y lo que sale{where}. Un saldo mejor que la previsión suele aumentar la demanda de la moneda y favorecer {currency}.',
    ],
    energy: [
        'Mostra a variação dos estoques de energia nos Estados Unidos. Estoques acima da previsão costumam pressionar o preço do petróleo para baixo; abaixo, para cima. Afeta também moedas ligadas a commodities, como o CAD.',
        'Shows the change in U.S. energy inventories. Inventories above the forecast tend to push oil prices down; below, up. It also affects commodity-linked currencies such as the CAD.',
        'Muestra la variación de las existencias de energía en Estados Unidos. Existencias por encima de la previsión suelen presionar el precio del petróleo a la baja; por debajo, al alza. También afecta a monedas ligadas a materias primas, como el CAD.',
    ],
    auction: [
        'Venda de títulos do governo{where}. A procura e os juros pagos no leilão indicam a confiança dos investidores e podem mover {currency}.',
        'Sale of government bonds{where}. Demand and the yields paid at the auction show investor confidence and can move {currency}.',
        'Venta de bonos del gobierno{where}. La demanda y los rendimientos pagados en la subasta indican la confianza de los inversores y pueden mover {currency}.',
    ],
    generic: [
        'Indicador econômico{where}. Quando o resultado sai diferente da previsão, {currency} costuma se mover, e quanto maior a importância do evento, maior tende a ser o movimento.',
        'Economic indicator{where}. When the result differs from the forecast, {currency} tends to move, and the more important the event, the bigger the move tends to be.',
        'Indicador económico{where}. Cuando el resultado difiere de la previsión, {currency} suele moverse, y cuanto mayor es la importancia del evento, mayor tiende a ser el movimiento.',
    ],
});

/** Which explanation fits a title, by the words the feed uses. */
const KINDS: [RegExp, keyof typeof DESCRIPTIONS][] = [
    [/(funds rate|refinancing rate|cash rate|overnight rate|policy rate|bank rate)$|rate votes$/, 'rate'],
    [/speaks|press conference|statement|minutes|projections|monetary policy|accounts|report|assessment|summary/, 'talk'],
    [/cpi|ppi|pce|inflation|price index|hpi/, 'inflation'],
    [/unemployment|claimant|claims/, 'unemployment'],
    [/employment|payroll|earnings|job|wage|labor/, 'employment'],
    [/gdp/, 'gdp'],
    [/pmi|manufacturing|tankan|ism|ivey/, 'pmi'],
    [/sentiment|confidence|climate|zew|ifo|sentix/, 'sentiment'],
    [/retail|spending|income|sales/, 'retail'],
    [/home|housing|building|construction/, 'housing'],
    [/trade balance|current account|budget/, 'balance'],
    [/crude|oil|natural gas/, 'energy'],
    [/auction/, 'auction'],
];

/** A short explanation of what kind of release this is and why it moves the currency. */
export function describeEvent(title: string, currency: string): string {
    const text = title.toLowerCase();

    if (currency === 'ALL') {
        return pick(text.includes('holiday') ? DESCRIPTIONS.holidayAll : DESCRIPTIONS.eventAll);
    }

    const values = {
        where: currency in COUNTRIES ? pick(COUNTRIES[currency as keyof typeof COUNTRIES]) : '',
        currency: pick(DESCRIPTIONS.currency, { code: currency }),
    };
    const kind = text.includes('holiday') ? 'holiday' : (KINDS.find(([pattern]) => pattern.test(text))?.[1] ?? 'generic');

    return pick(DESCRIPTIONS[kind], values);
}

const IMPACTS = defineMessages({
    holiday: ['Feriado', 'Holiday', 'Feriado'],
    low: ['Importância baixa', 'Low importance', 'Importancia baja'],
    medium: ['Importância média', 'Medium importance', 'Importancia media'],
    high: ['Importância elevada', 'High importance', 'Importancia alta'],
});

export const IMPACT_LABELS: Record<number, string> = {
    get 0() {
        return pick(IMPACTS.holiday);
    },
    get 1() {
        return pick(IMPACTS.low);
    },
    get 2() {
        return pick(IMPACTS.medium);
    },
    get 3() {
        return pick(IMPACTS.high);
    },
};
