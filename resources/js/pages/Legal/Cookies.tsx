import { usePage } from '@inertiajs/react';
import { Bullets, Callout, CompanyCard, DocLink, LegalDocument, LegalTable, type LegalSection } from '@/components/legal/LegalDocument';
import { useLocalized } from '@/lib/i18n';
import type { LegalEntity } from '@/lib/legal';
import type { SharedProps } from '@/lib/types';

type CookieFacts = { session_name: string; session_minutes: number; remember_name: string; remember_days: number };

type Localize = ReturnType<typeof useLocalized>;

function minutesLabel(minutes: number, l: Localize): string {
    if (minutes % 60 === 0) {
        const hours = minutes / 60;

        return hours === 1 ? l('1 hora', '1 hour', '1 hora') : l(`${hours} horas`, `${hours} hours`, `${hours} horas`);
    }

    return l(`${minutes} minutos`, `${minutes} minutes`, `${minutes} minutos`);
}

function Code({ children }: { children: string }) {
    return <code className="rounded bg-ink-800 px-1.5 py-0.5 font-mono text-[12px] break-all text-text-1">{children}</code>;
}

export default function Cookies({ cookies, company }: { cookies: CookieFacts; company: LegalEntity }) {
    const { appName } = usePage<SharedProps>().props;
    const l = useLocalized();
    const idle = minutesLabel(cookies.session_minutes, l);
    const expiresIdle = l(`Expira após ${idle} sem uso.`, `Expires after ${idle} of inactivity.`, `Caduca tras ${idle} sin uso.`);
    const essential = l('Essencial, próprio', 'Essential, first-party', 'Esencial, propia');

    const sections: LegalSection[] = [
        {
            id: 'o-que-sao',
            title: l('O que são cookies', 'What cookies are', 'Qué son las cookies'),
            body: (
                <p>
                    {l(
                        'Cookies são pequenos arquivos que um site guarda no seu navegador para lembrar informações entre uma página e outra, como o fato de você estar conectado. Tecnologias parecidas, como o armazenamento local do navegador (local storage), guardam dados no seu próprio dispositivo.',
                        'Cookies are small files a website stores in your browser to remember information from one page to the next, such as the fact that you are signed in. Similar technologies, like the browser’s local storage, keep data on your own device.',
                        'Las cookies son pequeños archivos que un sitio guarda en tu navegador para recordar información entre una página y otra, como el hecho de que has iniciado sesión. Tecnologías parecidas, como el almacenamiento local del navegador (local storage), guardan datos en tu propio dispositivo.',
                    )}
                </p>
            ),
        },
        {
            id: 'quais-usamos',
            title: l('Cookies que usamos', 'Cookies we use', 'Cookies que usamos'),
            body: (
                <>
                    <p>
                        {l(
                            `A ${appName} usa apenas cookies essenciais, sem os quais não é possível entrar na conta nem operar com segurança. Por isso eles não dependem de consentimento, como permite a LGPD para o funcionamento do serviço pedido por você.`,
                            `${appName} only uses essential cookies, without which you cannot sign in or trade securely. That is why they do not require consent, as the LGPD (Brazil’s data protection law) allows for running the service you asked for.`,
                            `${appName} usa solo cookies esenciales, sin las cuales no es posible iniciar sesión ni operar con seguridad. Por eso no dependen de consentimiento, como permite la LGPD (ley brasileña de protección de datos) para el funcionamiento del servicio que pediste.`,
                        )}
                    </p>
                    <LegalTable
                        head={l(['Cookie', 'Para que serve', 'Duração', 'Tipo'], ['Cookie', 'What it is for', 'Duration', 'Type'], ['Cookie', 'Para qué sirve', 'Duración', 'Tipo'])}
                        rows={[
                            [
                                <Code key="session">{cookies.session_name}</Code>,
                                l(
                                    'Mantém a sua sessão: identifica que é você navegando depois de entrar na conta.',
                                    'Keeps your session: identifies that it is you browsing after you sign in.',
                                    'Mantiene tu sesión: identifica que eres tú quien navega después de iniciar sesión.',
                                ),
                                expiresIdle,
                                essential,
                            ],
                            [
                                <Code key="xsrf">XSRF-TOKEN</Code>,
                                l(
                                    'Protege formulários e ações contra falsificação de requisições entre sites (CSRF).',
                                    'Protects forms and actions against cross-site request forgery (CSRF).',
                                    'Protege formularios y acciones contra la falsificación de solicitudes entre sitios (CSRF).',
                                ),
                                expiresIdle,
                                essential,
                            ],
                            [
                                <Code key="remember">{cookies.remember_name}</Code>,
                                l(
                                    'Mantém você conectado entre visitas. Só é criado se você marcar "Manter conectado neste dispositivo" ao entrar, e é apagado ao sair da conta.',
                                    'Keeps you signed in between visits. It is only created if you tick "Keep me signed in on this device" when signing in, and it is deleted when you sign out.',
                                    'Te mantiene conectado entre visitas. Solo se crea si marcas "Mantener la sesión iniciada en este dispositivo" al iniciar sesión, y se borra al cerrar sesión.',
                                ),
                                l(`Até ${cookies.remember_days} dias.`, `Up to ${cookies.remember_days} days.`, `Hasta ${cookies.remember_days} días.`),
                                essential,
                            ],
                            [
                                <Code key="locale">locale</Code>,
                                l(
                                    'Lembra o idioma que você escolheu no topo do site. Só é criado se você trocar o idioma.',
                                    'Remembers the language you chose at the top of the site. It is only created if you change the language.',
                                    'Recuerda el idioma que elegiste en la parte superior del sitio. Solo se crea si cambias el idioma.',
                                ),
                                l('Até 1 ano.', 'Up to 1 year.', 'Hasta 1 año.'),
                                essential,
                            ],
                        ]}
                    />
                    <p>
                        {l(
                            'Todos trafegam apenas pela conexão segura do site (HTTPS) e não são enviados a outros sites. Os cookies de sessão e de manter conectado também não podem ser lidos por scripts da página.',
                            'All of them travel only over the site’s secure connection (HTTPS) and are not sent to other sites. The session and keep-me-signed-in cookies also cannot be read by scripts on the page.',
                            'Todas viajan solo por la conexión segura del sitio (HTTPS) y no se envían a otros sitios. Las cookies de sesión y de mantener la sesión tampoco pueden ser leídas por scripts de la página.',
                        )}
                    </p>
                </>
            ),
        },
        {
            id: 'armazenamento-local',
            title: l('Armazenamento local do navegador', 'Browser local storage', 'Almacenamiento local del navegador'),
            body: (
                <>
                    <p>
                        {l(
                            'Para deixar a plataforma do seu jeito, algumas escolhas ficam guardadas apenas no seu navegador e nunca são enviadas a terceiros:',
                            'To make the platform work your way, some choices are stored only in your browser and are never sent to third parties:',
                            'Para dejar la plataforma a tu gusto, algunas elecciones se guardan solo en tu navegador y nunca se envían a terceros:',
                        )}
                    </p>
                    <Bullets
                        items={l(
                            ['painéis abertos ou recolhidos na tela de negociação;', 'desenhos feitos no gráfico de cada ativo;', 'avisos que você já dispensou, como o cartão de primeiros passos e o aviso de cookies.'],
                            ['panels opened or collapsed on the trading screen;', 'drawings made on each asset’s chart;', 'notices you have already dismissed, such as the getting-started card and the cookie notice.'],
                            ['paneles abiertos o contraídos en la pantalla de negociación;', 'dibujos hechos en el gráfico de cada activo;', 'avisos que ya descartaste, como la tarjeta de primeros pasos y el aviso de cookies.'],
                        )}
                    />
                    <p>
                        {l(
                            'Limpar os dados do site no navegador apaga essas escolhas, sem afetar sua conta, seu saldo ou suas operações.',
                            'Clearing the site’s data in your browser erases these choices, without affecting your account, balance or trades.',
                            'Borrar los datos del sitio en el navegador elimina esas elecciones, sin afectar tu cuenta, tu saldo ni tus operaciones.',
                        )}
                    </p>
                </>
            ),
        },
        {
            id: 'terceiros',
            title: l('O que não usamos', 'What we do not use', 'Lo que no usamos'),
            body: (
                <>
                    <Bullets
                        items={l(
                            ['cookies de publicidade ou de redes sociais;', 'ferramentas de análise ou rastreamento de terceiros;', 'pixels, fingerprinting ou qualquer forma de acompanhar você em outros sites.'],
                            ['advertising or social media cookies;', 'third-party analytics or tracking tools;', 'pixels, fingerprinting or any way of following you across other sites.'],
                            ['cookies de publicidad o de redes sociales;', 'herramientas de análisis o rastreo de terceros;', 'píxeles, fingerprinting o cualquier forma de seguirte en otros sitios.'],
                        )}
                    />
                    <p>
                        {l(
                            'As fontes e os recursos visuais são servidos pelo próprio site, sem chamadas a serviços externos no seu navegador.',
                            'Fonts and visual assets are served by the site itself, with no calls to external services from your browser.',
                            'Las fuentes y los recursos visuales los sirve el propio sitio, sin llamadas a servicios externos desde tu navegador.',
                        )}
                    </p>
                    <Callout>
                        {l(
                            'Se algum dia passarmos a usar cookies que não sejam essenciais, eles só serão ativados com o seu consentimento, e esta política será atualizada antes.',
                            'If we ever start using non-essential cookies, they will only be turned on with your consent, and this policy will be updated first.',
                            'Si algún día empezamos a usar cookies que no sean esenciales, solo se activarán con tu consentimiento, y esta política se actualizará antes.',
                        )}
                    </Callout>
                </>
            ),
        },
        {
            id: 'gerenciar',
            title: l('Como gerenciar', 'How to manage them', 'Cómo gestionarlas'),
            body: (
                <>
                    <p>
                        {l(
                            'Você pode ver, bloquear e apagar cookies nas configurações do seu navegador. Os caminhos mais comuns são:',
                            'You can view, block and delete cookies in your browser settings. The most common paths are:',
                            'Puedes ver, bloquear y borrar cookies en la configuración de tu navegador. Las rutas más comunes son:',
                        )}
                    </p>
                    <Bullets
                        items={l(
                            [
                                'Chrome: Configurações › Privacidade e segurança › Cookies e outros dados do site;',
                                'Safari: Ajustes › Safari › Avançado › Dados dos Sites (iPhone) ou Ajustes › Privacidade (Mac);',
                                'Firefox: Configurações › Privacidade e Segurança › Cookies e dados de sites;',
                                'Edge: Configurações › Cookies e permissões de site.',
                            ],
                            [
                                'Chrome: Settings › Privacy and security › Third-party cookies / Site data;',
                                'Safari: Settings › Safari › Advanced › Website Data (iPhone) or Settings › Privacy (Mac);',
                                'Firefox: Settings › Privacy & Security › Cookies and Site Data;',
                                'Edge: Settings › Cookies and site permissions.',
                            ],
                            [
                                'Chrome: Configuración › Privacidad y seguridad › Cookies y otros datos de sitios;',
                                'Safari: Ajustes › Safari › Avanzado › Datos de sitios web (iPhone) o Ajustes › Privacidad (Mac);',
                                'Firefox: Ajustes › Privacidad & Seguridad › Cookies y datos del sitio;',
                                'Edge: Configuración › Cookies y permisos del sitio.',
                            ],
                        )}
                    />
                    <p>
                        {l(
                            `Como todos os cookies da ${appName} são essenciais, bloqueá-los impede entrar na conta e operar.`,
                            `Since all of ${appName}’s cookies are essential, blocking them prevents you from signing in and trading.`,
                            `Como todas las cookies de ${appName} son esenciales, bloquearlas impide iniciar sesión y operar.`,
                        )}
                    </p>
                </>
            ),
        },
        {
            id: 'mais-informacoes',
            title: l('Mais informações', 'More information', 'Más información'),
            body: (
                <>
                    {l(
                        <p>
                            O uso dos seus dados pessoais em geral está descrito na <DocLink href="/privacidade">política de privacidade</DocLink>. Dúvidas sobre cookies podem ser enviadas pelos canais abaixo.
                        </p>,
                        <p>
                            How your personal data is used in general is described in the <DocLink href="/privacidade">privacy policy</DocLink>. Questions about cookies can be sent through the channels below.
                        </p>,
                        <p>
                            El uso de tus datos personales en general se describe en la <DocLink href="/privacidade">política de privacidad</DocLink>. Las dudas sobre cookies se pueden enviar por los canales de abajo.
                        </p>,
                    )}
                    <CompanyCard company={company} />
                </>
            ),
        },
    ];

    return (
        <LegalDocument
            title={l('Política de cookies', 'Cookie policy', 'Política de cookies')}
            summary={
                <p>
                    {l(
                        `Quais cookies a ${appName} usa, para quê, por quanto tempo e como você pode controlá-los.`,
                        `Which cookies ${appName} uses, what for, for how long and how you can control them.`,
                        `Qué cookies usa ${appName}, para qué, durante cuánto tiempo y cómo puedes controlarlas.`,
                    )}
                </p>
            }
            sections={sections}
        />
    );
}
