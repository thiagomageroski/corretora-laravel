/**
 * Portuguese names and short explanations for the economic calendar's events.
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

/** The event's name in Portuguese, or null when the title is not recognised. */
export function translatedEventTitle(title: string): string | null {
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

const COUNTRIES: Record<string, string> = {
    USD: 'dos Estados Unidos',
    EUR: 'da Zona do Euro',
    GBP: 'do Reino Unido',
    JPY: 'do Japão',
    AUD: 'da Austrália',
    NZD: 'da Nova Zelândia',
    CAD: 'do Canadá',
    CHF: 'da Suíça',
    CNY: 'da China',
};

/** A short explanation of what kind of release this is and why it moves the currency. */
export function describeEvent(title: string, currency: string): string {
    const text = title.toLowerCase();
    const country = COUNTRIES[currency];
    const where = country ? ` ${country}` : '';
    const currencyName = `o ${currency}`;

    if (currency === 'ALL') {
        return text.includes('holiday') ? 'Feriado em vários mercados. A liquidez fica menor e os movimentos podem ser mais lentos ou irregulares.' : 'Evento que afeta vários mercados ao mesmo tempo. Quando o resultado foge do esperado, as moedas costumam se mover.';
    }

    if (text.includes('holiday')) {
        return `Feriado${where}. Os mercados locais ficam fechados ou com pouca liquidez, e os movimentos podem ser mais lentos ou irregulares.`;
    }

    if (/(funds rate|refinancing rate|cash rate|overnight rate|policy rate|bank rate)$/.test(text) || text.endsWith('rate votes')) {
        return `Decisão do banco central${where} sobre a taxa básica de juros. Juros acima do esperado costumam fortalecer ${currencyName}; abaixo do esperado, enfraquecê-lo. Está entre os eventos de maior volatilidade.`;
    }

    if (/speaks|press conference|statement|minutes|projections|monetary policy|accounts|report|assessment|summary/.test(text)) {
        return `Comunicação de autoridades econômicas${where}. Não traz um número, mas sinais sobre os próximos passos dos juros e da economia podem mover ${currencyName} com força enquanto acontece.`;
    }

    if (/cpi|ppi|pce|inflation|price index|hpi/.test(text)) {
        return `Mede a variação de preços${where}. Inflação acima da previsão aumenta a chance de juros mais altos, o que costuma fortalecer ${currencyName}; abaixo da previsão, o efeito tende a ser o contrário.`;
    }

    if (/unemployment|claimant|claims/.test(text)) {
        return `Mostra quantas pessoas estão sem emprego${where}. Um número acima da previsão indica economia mais fraca e costuma pesar sobre ${currencyName}; abaixo da previsão, tende a ajudar.`;
    }

    if (/employment|payroll|earnings|job|wage|labor/.test(text)) {
        return `Mostra a saúde do mercado de trabalho${where}. Mais empregos e salários acima da previsão costumam fortalecer ${currencyName}; números fracos tendem a enfraquecê-lo.`;
    }

    if (/gdp/.test(text)) {
        return `Mede o crescimento da economia${where}, a visão mais ampla da atividade. Crescimento acima da previsão costuma fortalecer ${currencyName}; abaixo, enfraquecê-lo.`;
    }

    if (/pmi|manufacturing|tankan|ism|ivey/.test(text)) {
        return `Pesquisa com empresas${where} sobre produção, encomendas e emprego. Nos PMIs, acima de 50 indica expansão e abaixo de 50, contração. Resultado melhor que a previsão costuma favorecer ${currencyName}.`;
    }

    if (/sentiment|confidence|climate|zew|ifo|sentix/.test(text)) {
        return `Pesquisa de confiança${where}: como consumidores ou empresas veem a economia. Confiança acima da previsão costuma antecipar mais gastos e investimento, o que favorece ${currencyName}.`;
    }

    if (/retail|spending|income|sales/.test(text)) {
        return `Mostra o consumo${where}, um dos motores da economia. Vendas e gastos acima da previsão costumam fortalecer ${currencyName}; abaixo, enfraquecê-lo.`;
    }

    if (/home|housing|building|construction/.test(text)) {
        return `Indicador do setor imobiliário${where}, sensível aos juros e à confiança das famílias. Números acima da previsão costumam favorecer ${currencyName}.`;
    }

    if (/trade balance|current account|budget/.test(text)) {
        return `Mostra o saldo entre o que entra e o que sai${where}. Um saldo melhor que a previsão costuma aumentar a procura pela moeda e favorecer ${currencyName}.`;
    }

    if (/crude|oil|natural gas/.test(text)) {
        return 'Mostra a variação dos estoques de energia nos Estados Unidos. Estoques acima da previsão costumam pressionar o preço do petróleo para baixo; abaixo, para cima. Afeta também moedas ligadas a commodities, como o CAD.';
    }

    if (/auction/.test(text)) {
        return `Venda de títulos do governo${where}. A procura e os juros pagos no leilão indicam a confiança dos investidores e podem mover ${currencyName}.`;
    }

    return `Indicador econômico${where}. Quando o resultado sai diferente da previsão, ${currencyName} costuma se mover, e quanto maior a importância do evento, maior tende a ser o movimento.`;
}

export const IMPACT_LABELS: Record<number, string> = {
    0: 'Feriado',
    1: 'Importância baixa',
    2: 'Importância média',
    3: 'Importância elevada',
};
