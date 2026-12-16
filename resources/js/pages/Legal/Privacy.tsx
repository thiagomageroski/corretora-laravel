import { usePage } from '@inertiajs/react';
import { Bullets, Callout, CompanyCard, DocLink, LegalDocument, LegalTable, MailLink, type LegalSection } from '@/components/legal/LegalDocument';
import { useLocalized } from '@/lib/i18n';
import { privacyContact, type LegalEntity } from '@/lib/legal';
import type { SharedProps } from '@/lib/types';

type RealLimits = { minimum_age: number };

function Lead({ children }: { children: string }) {
    return <strong className="text-text-1">{children}</strong>;
}

export default function Privacy({ real, company }: { real: RealLimits; company: LegalEntity }) {
    const { appName } = usePage<SharedProps>().props;
    const l = useLocalized();
    const operator = company.name ?? appName;
    const contact = privacyContact(company);

    const sections: LegalSection[] = [
        {
            id: 'controlador',
            title: l('Quem trata os seus dados', 'Who processes your data', 'Quién trata tus datos'),
            body: (
                <>
                    <p>
                        {l(
                            `A ${operator} é a controladora dos dados pessoais tratados na plataforma ${appName}, nos termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018, a LGPD). Esta política explica quais dados usamos, por quê, com quem compartilhamos, por quanto tempo guardamos e como você exerce os seus direitos.`,
                            `${operator} is the controller of the personal data processed on the ${appName} platform, under Brazil’s General Data Protection Law (Law No. 13,709/2018, the LGPD). This policy explains which data we use, why, who we share it with, how long we keep it and how you exercise your rights.`,
                            `${operator} es la responsable de los datos personales tratados en la plataforma ${appName}, en los términos de la Ley General de Protección de Datos de Brasil (Ley n.º 13.709/2018, la LGPD). Esta política explica qué datos usamos, por qué, con quién los compartimos, cuánto tiempo los guardamos y cómo ejerces tus derechos.`,
                        )}
                    </p>
                    <CompanyCard company={company} />
                </>
            ),
        },
        {
            id: 'dados',
            title: l('Dados que coletamos', 'Data we collect', 'Datos que recopilamos'),
            body: (
                <LegalTable
                    head={l(['Categoria', 'Dados', 'Quando'], ['Category', 'Data', 'When'], ['Categoría', 'Datos', 'Cuándo'])}
                    rows={l(
                        [
                            ['Cadastro', 'Nome, sobrenome, e-mail, telefone, data de nascimento (opcional), fuso horário, senha (guardada apenas como hash) e foto de perfil (opcional).', 'Ao criar a conta e ao editar os dados pessoais.'],
                            ['Conta real', 'CPF e a data em que você aceitou os termos de depósito.', 'Nos dados pessoais ou no primeiro depósito.'],
                            ['Pagamentos', 'Depósitos e saques, valores, situação, chaves PIX cadastradas e dados do pagador informados pela instituição de pagamento.', 'A cada depósito ou saque.'],
                            ['Operações', 'Ativo, direção, valor, prazo, preços de entrada e de encerramento, resultado e extrato da conta.', 'A cada operação.'],
                            ['Acesso e segurança', 'Endereço IP, navegador e dispositivo, data e hora de acessos e tentativas de acesso, sessões ativas e configuração da verificação em duas etapas.', 'A cada acesso e ação sensível.'],
                            ['Preferências', 'Configurações do gráfico, valores padrão, fuso horário, escala da interface e preferências de e-mail.', 'Quando você ajusta a plataforma.'],
                        ],
                        [
                            ['Registration', 'First name, last name, e-mail, phone, date of birth (optional), time zone, password (stored only as a hash) and profile photo (optional).', 'When you create the account and edit your personal data.'],
                            ['Real account', 'CPF (Brazilian taxpayer ID) and the date you accepted the deposit terms.', 'In your personal data or on the first deposit.'],
                            ['Payments', 'Deposits and withdrawals, amounts, status, registered PIX keys and payer details reported by the payment institution.', 'On each deposit or withdrawal.'],
                            ['Trades', 'Asset, direction, amount, expiry, entry and closing prices, result and account statement.', 'On each trade.'],
                            ['Access and security', 'IP address, browser and device, date and time of sign-ins and sign-in attempts, active sessions and two-step verification settings.', 'On each sign-in and sensitive action.'],
                            ['Preferences', 'Chart settings, default amounts, time zone, interface scale and e-mail preferences.', 'When you adjust the platform.'],
                        ],
                        [
                            ['Registro', 'Nombre, apellido, correo electrónico, teléfono, fecha de nacimiento (opcional), zona horaria, contraseña (guardada solo como hash) y foto de perfil (opcional).', 'Al crear la cuenta y al editar los datos personales.'],
                            ['Cuenta real', 'CPF (número fiscal brasileño) y la fecha en que aceptaste los términos de depósito.', 'En los datos personales o en el primer depósito.'],
                            ['Pagos', 'Depósitos y retiros, importes, estado, claves PIX registradas y datos del pagador informados por la institución de pago.', 'En cada depósito o retiro.'],
                            ['Operaciones', 'Activo, dirección, importe, plazo, precios de entrada y de cierre, resultado y extracto de la cuenta.', 'En cada operación.'],
                            ['Acceso y seguridad', 'Dirección IP, navegador y dispositivo, fecha y hora de accesos e intentos de acceso, sesiones activas y configuración de la verificación en dos pasos.', 'En cada acceso y acción sensible.'],
                            ['Preferencias', 'Configuración del gráfico, importes predeterminados, zona horaria, escala de la interfaz y preferencias de correo.', 'Cuando ajustas la plataforma.'],
                        ],
                    )}
                />
            ),
        },
        {
            id: 'finalidades',
            title: l('Para que usamos e com qual base legal', 'What we use it for and on which legal basis', 'Para qué los usamos y con qué base legal'),
            body: (
                <LegalTable
                    head={l(['Finalidade', 'Base legal (LGPD, art. 7º)'], ['Purpose', 'Legal basis (LGPD, art. 7)'], ['Finalidad', 'Base legal (LGPD, art. 7)'])}
                    rows={l(
                        [
                            ['Criar e manter a conta, executar operações, depósitos e saques, mostrar o extrato.', 'Execução de contrato (inciso V).'],
                            ['Verificar identidade e idade, garantir uma conta por CPF, conferir que pagamentos e saques são do titular.', 'Cumprimento de obrigação legal (inciso II) e prevenção à fraude (art. 11, II, g).'],
                            ['Guardar registros de acesso e de transações pelos prazos legais.', 'Cumprimento de obrigação legal (inciso II).'],
                            ['Proteger a conta, detectar acessos suspeitos e abusos, manter a plataforma estável.', 'Legítimo interesse (inciso IX).'],
                            ['Enviar avisos da conta, de pagamentos e de segurança.', 'Execução de contrato (inciso V).'],
                            ['Responder às suas dúvidas no chat de suporte, com apoio de inteligência artificial.', 'Execução de contrato (inciso V).'],
                            ['Enviar novidades e ofertas.', 'Consentimento (inciso I), que você controla em Minha conta.'],
                            ['Defender direitos em processos judiciais, administrativos ou arbitrais.', 'Exercício regular de direitos (inciso VI).'],
                        ],
                        [
                            ['Create and maintain the account, execute trades, deposits and withdrawals, show the statement.', 'Performance of a contract (item V).'],
                            ['Verify identity and age, ensure one account per CPF, check that payments and withdrawals belong to the holder.', 'Compliance with a legal obligation (item II) and fraud prevention (art. 11, II, g).'],
                            ['Keep access and transaction records for the legal periods.', 'Compliance with a legal obligation (item II).'],
                            ['Protect the account, detect suspicious access and abuse, keep the platform stable.', 'Legitimate interest (item IX).'],
                            ['Send account, payment and security notices.', 'Performance of a contract (item V).'],
                            ['Answer your questions in the support chat, with the help of artificial intelligence.', 'Performance of a contract (item V).'],
                            ['Send news and offers.', 'Consent (item I), which you control in My account.'],
                            ['Defend rights in judicial, administrative or arbitration proceedings.', 'Regular exercise of rights (item VI).'],
                        ],
                        [
                            ['Crear y mantener la cuenta, ejecutar operaciones, depósitos y retiros, mostrar el extracto.', 'Ejecución de contrato (inciso V).'],
                            ['Verificar identidad y edad, garantizar una cuenta por CPF, comprobar que los pagos y retiros son del titular.', 'Cumplimiento de obligación legal (inciso II) y prevención del fraude (art. 11, II, g).'],
                            ['Guardar registros de acceso y de transacciones durante los plazos legales.', 'Cumplimiento de obligación legal (inciso II).'],
                            ['Proteger la cuenta, detectar accesos sospechosos y abusos, mantener la plataforma estable.', 'Interés legítimo (inciso IX).'],
                            ['Enviar avisos de la cuenta, de pagos y de seguridad.', 'Ejecución de contrato (inciso V).'],
                            ['Responder a tus dudas en el chat de soporte, con apoyo de inteligencia artificial.', 'Ejecución de contrato (inciso V).'],
                            ['Enviar novedades y ofertas.', 'Consentimiento (inciso I), que controlas en Mi cuenta.'],
                            ['Defender derechos en procesos judiciales, administrativos o arbitrales.', 'Ejercicio regular de derechos (inciso VI).'],
                        ],
                    )}
                />
            ),
        },
        {
            id: 'compartilhamento',
            title: l('Com quem compartilhamos', 'Who we share it with', 'Con quién los compartimos'),
            body: (
                <>
                    <p>
                        {l(
                            'Não vendemos nem alugamos seus dados. Eles são compartilhados apenas quando necessário:',
                            'We do not sell or rent your data. It is only shared when necessary:',
                            'No vendemos ni alquilamos tus datos. Solo se comparten cuando es necesario:',
                        )}
                    </p>
                    <Bullets
                        items={l(
                            [
                                <>
                                    <Lead>Provedor de pagamentos PIX (AmploPay) e instituições do arranjo PIX:</Lead> nome, e-mail, telefone, CPF e valor, para gerar cobranças, confirmar pagamentos e enviar saques.
                                </>,
                                <>
                                    <Lead>Provedores de infraestrutura:</Lead> hospedagem, banco de dados e envio de e-mails, que tratam os dados apenas em nosso nome e sob nossas instruções.
                                </>,
                                <>
                                    <Lead>Assistente de suporte por inteligência artificial (Groq, Inc., Estados Unidos):</Lead> quando você usa o chat de suporte, as mensagens que você escreve e, se a pergunta for sobre a sua conta, os dados consultados para respondê-la (operações, saldo, depósitos, saques e bônus). Não enviamos seu nome, CPF, e-mail, telefone, senha nem chaves PIX, e ocultamos automaticamente os que forem digitados na conversa quando reconhecidos. Não escreva dados sensíveis no chat.
                                </>,
                                <>
                                    <Lead>Autoridades públicas:</Lead> quando houver obrigação legal, ordem judicial ou requisição de autoridade competente.
                                </>,
                            ],
                            [
                                <>
                                    <Lead>PIX payment provider (AmploPay) and PIX scheme institutions:</Lead> name, e-mail, phone, CPF and amount, to create charges, confirm payments and send withdrawals.
                                </>,
                                <>
                                    <Lead>Infrastructure providers:</Lead> hosting, database and e-mail delivery, which process data only on our behalf and under our instructions.
                                </>,
                                <>
                                    <Lead>Artificial intelligence support assistant (Groq, Inc., United States):</Lead> when you use the support chat, the messages you write and, if the question is about your account, the data looked up to answer it (trades, balance, deposits, withdrawals and bonuses). We do not send your name, CPF, e-mail, phone, password or PIX keys, and we automatically hide those typed in the conversation when recognized. Do not write sensitive data in the chat.
                                </>,
                                <>
                                    <Lead>Public authorities:</Lead> when there is a legal obligation, a court order or a request from a competent authority.
                                </>,
                            ],
                            [
                                <>
                                    <Lead>Proveedor de pagos PIX (AmploPay) e instituciones del esquema PIX:</Lead> nombre, correo, teléfono, CPF e importe, para generar cobros, confirmar pagos y enviar retiros.
                                </>,
                                <>
                                    <Lead>Proveedores de infraestructura:</Lead> alojamiento, base de datos y envío de correos, que tratan los datos solo en nuestro nombre y bajo nuestras instrucciones.
                                </>,
                                <>
                                    <Lead>Asistente de soporte por inteligencia artificial (Groq, Inc., Estados Unidos):</Lead> cuando usas el chat de soporte, los mensajes que escribes y, si la pregunta es sobre tu cuenta, los datos consultados para responderla (operaciones, saldo, depósitos, retiros y bonos). No enviamos tu nombre, CPF, correo, teléfono, contraseña ni claves PIX, y ocultamos automáticamente los que se escriban en la conversación cuando se reconocen. No escribas datos sensibles en el chat.
                                </>,
                                <>
                                    <Lead>Autoridades públicas:</Lead> cuando haya obligación legal, orden judicial o requerimiento de autoridad competente.
                                </>,
                            ],
                        )}
                    />
                    <p>
                        {l(
                            'Os provedores de cotações de mercado recebem apenas consultas sobre ativos e preços, nunca dados pessoais.',
                            'Market quote providers only receive queries about assets and prices, never personal data.',
                            'Los proveedores de cotizaciones de mercado solo reciben consultas sobre activos y precios, nunca datos personales.',
                        )}
                    </p>
                </>
            ),
        },
        {
            id: 'transferencia',
            title: l('Transferência internacional', 'International transfer', 'Transferencia internacional'),
            body: (
                <p>
                    {l(
                        'Alguns prestadores podem armazenar ou processar dados fora do Brasil, como o assistente de suporte por inteligência artificial, que processa as conversas nos Estados Unidos. Quando isso acontece, a transferência segue as hipóteses do art. 33 da LGPD, com garantias de proteção compatíveis com as exigidas no Brasil.',
                        'Some providers may store or process data outside Brazil, such as the artificial intelligence support assistant, which processes conversations in the United States. When that happens, the transfer follows the cases set out in art. 33 of the LGPD, with protection safeguards equivalent to those required in Brazil.',
                        'Algunos proveedores pueden almacenar o procesar datos fuera de Brasil, como el asistente de soporte por inteligencia artificial, que procesa las conversaciones en Estados Unidos. Cuando eso ocurre, la transferencia sigue los supuestos del art. 33 de la LGPD, con garantías de protección compatibles con las exigidas en Brasil.',
                    )}
                </p>
            ),
        },
        {
            id: 'retencao',
            title: l('Por quanto tempo guardamos', 'How long we keep it', 'Cuánto tiempo los guardamos'),
            body: (
                <>
                    <Bullets
                        items={l(
                            [
                                'Dados de cadastro, preferências e operações: enquanto a conta existir.',
                                'Registros de acesso (IP, data e hora): pelo menos 6 meses, como exige o Marco Civil da Internet (Lei nº 12.965/2014, art. 15).',
                                'Cadastro do titular e registros de depósitos, saques e operações da conta real: pelo menos 5 anos após o encerramento da conta, como exige a lei de prevenção à lavagem de dinheiro (Lei nº 9.613/1998, art. 10).',
                                'Dados de quem pediu para receber ofertas: até a revogação do consentimento.',
                                'Conversas com o assistente de suporte: não são guardadas por nós. O provedor de inteligência artificial pode manter registros temporários, por até 30 dias, para segurança e estabilidade do serviço.',
                            ],
                            [
                                'Registration data, preferences and trades: for as long as the account exists.',
                                'Access records (IP, date and time): at least 6 months, as required by Brazil’s Internet Civil Framework (Law No. 12,965/2014, art. 15).',
                                'Holder registration and records of real-account deposits, withdrawals and trades: at least 5 years after the account is closed, as required by the anti-money laundering law (Law No. 9,613/1998, art. 10).',
                                'Data of those who asked to receive offers: until consent is withdrawn.',
                                'Conversations with the support assistant: not stored by us. The artificial intelligence provider may keep temporary records, for up to 30 days, for the security and stability of its service.',
                            ],
                            [
                                'Datos de registro, preferencias y operaciones: mientras exista la cuenta.',
                                'Registros de acceso (IP, fecha y hora): al menos 6 meses, como exige el Marco Civil de Internet de Brasil (Ley n.º 12.965/2014, art. 15).',
                                'Registro del titular y registros de depósitos, retiros y operaciones de la cuenta real: al menos 5 años tras el cierre de la cuenta, como exige la ley de prevención del lavado de dinero (Ley n.º 9.613/1998, art. 10).',
                                'Datos de quien pidió recibir ofertas: hasta la revocación del consentimiento.',
                                'Conversaciones con el asistente de soporte: no las guardamos. El proveedor de inteligencia artificial puede mantener registros temporales, por hasta 30 días, para la seguridad y estabilidad de su servicio.',
                            ],
                        )}
                    />
                    <p>
                        {l(
                            'Terminados os prazos, os dados são eliminados ou anonimizados, salvo quando outra obrigação legal exigir que sejam mantidos.',
                            'Once these periods end, the data is deleted or anonymized, unless another legal obligation requires it to be kept.',
                            'Terminados los plazos, los datos se eliminan o anonimizan, salvo que otra obligación legal exija conservarlos.',
                        )}
                    </p>
                </>
            ),
        },
        {
            id: 'direitos',
            title: l('Seus direitos', 'Your rights', 'Tus derechos'),
            body: (
                <>
                    <p>{l('A LGPD (art. 18) garante a você, a qualquer momento:', 'The LGPD (art. 18) guarantees you, at any time, the right to:', 'La LGPD (art. 18) te garantiza, en cualquier momento:')}</p>
                    <Bullets
                        items={l(
                            [
                                'confirmar se tratamos seus dados e acessá-los;',
                                'corrigir dados incompletos, inexatos ou desatualizados;',
                                'pedir anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desconformidade com a lei;',
                                'pedir a portabilidade dos dados a outro fornecedor;',
                                'pedir a eliminação dos dados tratados com base no consentimento e revogar esse consentimento;',
                                'saber com quem seus dados foram compartilhados;',
                                'opor-se a tratamento feito em desacordo com a lei;',
                                'pedir a revisão de decisões tomadas apenas com base em tratamento automatizado (art. 20).',
                            ],
                            [
                                'confirm whether we process your data and access it;',
                                'correct incomplete, inaccurate or outdated data;',
                                'ask for anonymization, blocking or deletion of data that is unnecessary, excessive or processed unlawfully;',
                                'ask for your data to be ported to another provider;',
                                'ask for deletion of data processed on the basis of consent, and withdraw that consent;',
                                'know who your data has been shared with;',
                                'object to processing carried out in breach of the law;',
                                'ask for a review of decisions made solely on the basis of automated processing (art. 20).',
                            ],
                            [
                                'confirmar si tratamos tus datos y acceder a ellos;',
                                'corregir datos incompletos, inexactos o desactualizados;',
                                'pedir la anonimización, el bloqueo o la eliminación de datos innecesarios, excesivos o tratados en disconformidad con la ley;',
                                'pedir la portabilidad de los datos a otro proveedor;',
                                'pedir la eliminación de los datos tratados con base en el consentimiento y revocar ese consentimiento;',
                                'saber con quién se compartieron tus datos;',
                                'oponerte a un tratamiento hecho en desacuerdo con la ley;',
                                'pedir la revisión de decisiones tomadas solo con base en tratamiento automatizado (art. 20).',
                            ],
                        )}
                    />
                    <p>
                        {l(
                            'Muita coisa você faz sozinho em Minha conta: editar os dados pessoais, baixar o extrato da conta em planilha, ver o histórico de acessos, mudar as preferências de e-mail, fechar a conta e pedir a exclusão dos dados.',
                            'You can do much of this yourself in My account: edit your personal data, download the account statement as a spreadsheet, see your sign-in history, change e-mail preferences, close the account and ask for your data to be deleted.',
                            'Mucho lo puedes hacer tú mismo en Mi cuenta: editar los datos personales, descargar el extracto de la cuenta en hoja de cálculo, ver el historial de accesos, cambiar las preferencias de correo, cerrar la cuenta y pedir la eliminación de los datos.',
                        )}{' '}
                        {contact ? (
                            <>
                                {l('Para os demais pedidos, escreva para', 'For other requests, write to', 'Para las demás solicitudes, escribe a')} <MailLink email={contact} />.
                            </>
                        ) : (
                            l('Para os demais pedidos, use os canais de contato desta página.', 'For other requests, use the contact channels on this page.', 'Para las demás solicitudes, usa los canales de contacto de esta página.')
                        )}{' '}
                        {l(
                            'Respondemos em até 15 dias e podemos pedir a confirmação da sua identidade antes de atender.',
                            'We reply within 15 days and may ask you to confirm your identity first.',
                            'Respondemos en un plazo de 15 días y podemos pedirte que confirmes tu identidad antes de atenderte.',
                        )}
                    </p>
                    <p>
                        {l(
                            'Você também pode apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD).',
                            'You can also file a complaint with Brazil’s National Data Protection Authority (ANPD).',
                            'También puedes presentar una reclamación ante la Autoridad Nacional de Protección de Datos de Brasil (ANPD).',
                        )}
                    </p>
                </>
            ),
        },
        {
            id: 'exclusao',
            title: l('Exclusão da conta e dos dados', 'Deleting the account and data', 'Eliminación de la cuenta y de los datos'),
            body: (
                <p>
                    {l(
                        'O pedido de exclusão é feito em Minha conta, depois de encerradas as operações abertas e os saques em andamento e de sacado o saldo da conta real. Os dados são então eliminados, com exceção dos que a lei manda guardar pelos prazos acima, que ficam bloqueados para qualquer outro uso até poderem ser apagados.',
                        'Deletion is requested in My account, once open trades and pending withdrawals have finished and the real account balance has been withdrawn. The data is then deleted, except what the law requires us to keep for the periods above, which stays blocked from any other use until it can be erased.',
                        'La solicitud de eliminación se hace en Mi cuenta, después de cerradas las operaciones abiertas y los retiros en curso y de retirado el saldo de la cuenta real. Los datos se eliminan entonces, salvo los que la ley obliga a guardar durante los plazos anteriores, que quedan bloqueados para cualquier otro uso hasta que puedan borrarse.',
                    )}
                </p>
            ),
        },
        {
            id: 'seguranca',
            title: l('Como protegemos os dados', 'How we protect data', 'Cómo protegemos los datos'),
            body: (
                <Bullets
                    items={l(
                        [
                            'Toda a comunicação com a plataforma é criptografada (HTTPS).',
                            'Senhas são guardadas apenas como hash. CPF, chaves PIX e a chave da verificação em duas etapas são guardados criptografados.',
                            'O acesso interno é restrito a quem precisa dele, e ações administrativas ficam registradas em trilha de auditoria.',
                            'Você pode ativar a verificação em duas etapas e acompanhar dispositivos conectados e o histórico de acessos.',
                        ],
                        [
                            'All communication with the platform is encrypted (HTTPS).',
                            'Passwords are stored only as a hash. CPF, PIX keys and the two-step verification key are stored encrypted.',
                            'Internal access is limited to those who need it, and administrative actions are recorded in an audit trail.',
                            'You can turn on two-step verification and keep track of connected devices and your sign-in history.',
                        ],
                        [
                            'Toda la comunicación con la plataforma está cifrada (HTTPS).',
                            'Las contraseñas se guardan solo como hash. El CPF, las claves PIX y la clave de la verificación en dos pasos se guardan cifrados.',
                            'El acceso interno está restringido a quien lo necesita, y las acciones administrativas quedan registradas en una pista de auditoría.',
                            'Puedes activar la verificación en dos pasos y seguir los dispositivos conectados y el historial de accesos.',
                        ],
                    )}
                />
            ),
        },
        {
            id: 'incidentes',
            title: l('Incidentes de segurança', 'Security incidents', 'Incidentes de seguridad'),
            body: (
                <p>
                    {l(
                        'Se ocorrer um incidente que possa trazer risco ou dano relevante a você, comunicaremos você e a ANPD, como determina o art. 48 da LGPD, informando o que aconteceu, quais dados foram afetados e as medidas adotadas.',
                        'If an incident occurs that may pose a relevant risk or harm to you, we will notify you and the ANPD, as art. 48 of the LGPD requires, explaining what happened, which data was affected and the measures taken.',
                        'Si ocurre un incidente que pueda suponer un riesgo o daño relevante para ti, te lo comunicaremos a ti y a la ANPD, como determina el art. 48 de la LGPD, informando qué ocurrió, qué datos se vieron afectados y las medidas adoptadas.',
                    )}
                </p>
            ),
        },
        {
            id: 'menores',
            title: l('Menores de idade', 'Minors', 'Menores de edad'),
            body: (
                <p>
                    {l(
                        `A conta real é exclusiva para maiores de ${real.minimum_age} anos. Se identificarmos dados de menor de idade usados na conta real, a conta é bloqueada e os dados são tratados conforme a lei.`,
                        `The real account is only for people over ${real.minimum_age}. If we find a minor’s data being used on the real account, the account is blocked and the data is handled as the law requires.`,
                        `La cuenta real es exclusiva para mayores de ${real.minimum_age} años. Si identificamos datos de un menor de edad usados en la cuenta real, la cuenta se bloquea y los datos se tratan conforme a la ley.`,
                    )}
                </p>
            ),
        },
        {
            id: 'cookies',
            title: 'Cookies',
            body: l(
                <p>
                    Usamos apenas cookies essenciais, para manter você conectado e proteger a conta. Os detalhes estão na <DocLink href="/cookies">política de cookies</DocLink>.
                </p>,
                <p>
                    We only use essential cookies, to keep you signed in and protect the account. The details are in the <DocLink href="/cookies">cookie policy</DocLink>.
                </p>,
                <p>
                    Usamos solo cookies esenciales, para mantener tu sesión y proteger la cuenta. Los detalles están en la <DocLink href="/cookies">política de cookies</DocLink>.
                </p>,
            ),
        },
        {
            id: 'alteracoes',
            title: l('Alterações desta política', 'Changes to this policy', 'Cambios en esta política'),
            body: (
                <p>
                    {l(
                        'Esta política pode ser atualizada para refletir mudanças na plataforma ou na lei. A data no topo indica a versão em vigor, e mudanças relevantes serão avisadas pela plataforma ou por e-mail.',
                        'This policy may be updated to reflect changes in the platform or in the law. The date at the top shows the version in force, and relevant changes will be announced on the platform or by e-mail.',
                        'Esta política puede actualizarse para reflejar cambios en la plataforma o en la ley. La fecha de arriba indica la versión vigente, y los cambios relevantes se avisarán en la plataforma o por correo.',
                    )}
                </p>
            ),
        },
    ];

    return (
        <LegalDocument
            title={l('Política de privacidade', 'Privacy policy', 'Política de privacidad')}
            summary={
                <>
                    <p>
                        {l(
                            `Como a ${appName} coleta, usa, compartilha e protege os seus dados pessoais, de acordo com a LGPD.`,
                            `How ${appName} collects, uses, shares and protects your personal data, in line with the LGPD.`,
                            `Cómo ${appName} recopila, usa, comparte y protege tus datos personales, de acuerdo con la LGPD.`,
                        )}
                    </p>
                    <div className="mt-4">
                        <Callout>
                            {l(
                                'Coletamos só o necessário para manter a conta, cumprir a lei e proteger você. Não vendemos seus dados e não usamos cookies de publicidade.',
                                'We only collect what is needed to run the account, comply with the law and protect you. We do not sell your data and do not use advertising cookies.',
                                'Recopilamos solo lo necesario para mantener la cuenta, cumplir la ley y protegerte. No vendemos tus datos ni usamos cookies de publicidad.',
                            )}
                        </Callout>
                    </div>
                </>
            }
            sections={sections}
        />
    );
}
