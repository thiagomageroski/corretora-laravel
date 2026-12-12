import { describe, expect, it } from 'vitest';
import { describeEvent, translatedEventTitle } from './economicEvents';

describe('translatedEventTitle', () => {
    it('translates known titles with their period, stage and country', () => {
        expect(translatedEventTitle('Core CPI m/m')).toBe('Núcleo do IPC (mensal)');
        expect(translatedEventTitle('Prelim GDP q/q')).toBe('PIB (trimestral, preliminar)');
        expect(translatedEventTitle('German Flash Manufacturing PMI')).toBe('Alemanha: PMI industrial (preliminar)');
        expect(translatedEventTitle('Existing Home Sales')).toBe('Vendas de casas existentes');
        expect(translatedEventTitle('Overnight Rate')).toBe('Decisão do Banco do Canadá sobre a taxa de juros');
        expect(translatedEventTitle('Prelim UoM Consumer Sentiment')).toBe('Sentimento do consumidor da Univ. de Michigan (preliminar)');
        expect(translatedEventTitle('10-y Bond Auction')).toBe('Leilão de títulos de 10 anos');
    });

    it('names who is speaking', () => {
        expect(translatedEventTitle('BOE Gov Bailey Speaks')).toBe('Discurso: Presidente do Banco da Inglaterra, Bailey');
        expect(translatedEventTitle('ECB President-Designate Hernandez de Cos Speaks')).toBe('Discurso: Presidente designado do BCE, Hernandez de Cos');
        expect(translatedEventTitle('Someone New Speaks')).toBe('Discurso: Someone New');
    });

    it('leaves unknown titles alone', () => {
        expect(translatedEventTitle('Some Brand New Indicator')).toBeNull();
    });
});

describe('describeEvent', () => {
    it('explains the kind of release without numbers', () => {
        expect(describeEvent('Federal Funds Rate', 'USD')).toContain('banco central dos Estados Unidos');
        expect(describeEvent('CPI y/y', 'GBP')).toContain('variação de preços do Reino Unido');
        expect(describeEvent('Bank Holiday', 'JPY')).toMatch(/^Feriado do Japão\./);
        expect(describeEvent('Unemployment Claims', 'USD')).toContain('sem emprego');
        expect(describeEvent('Something', 'XYZ')).toMatch(/^Indicador econômico\./);
        expect(describeEvent('Bank Holiday', 'ALL')).toMatch(/^Feriado em vários mercados/);
    });
});
