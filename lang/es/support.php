<?php

return [
    'withdrawal_fee_user' => 'La comisión del PIX se descuenta del monto recibido.',
    'withdrawal_fee_platform' => 'La comisión del PIX corre por cuenta de FastBroker.',

    'topics' => [
        'what_is' => [
            'question' => '¿Qué es el trading de opciones binarias?',
            'keywords' => 'call put predecir precio subir bajar arriba abajo funciona fastbroker fast broker plataforma',
            'answer' => 'Es predecir si el precio de un activo terminará por encima (CALL) o por debajo (PUT) del precio de entrada al final del plazo elegido. Si aciertas, recibes de vuelta el monto de la operación más el retorno mostrado antes de confirmar. Si fallas, pierdes el monto de la operación. Si el precio termina exactamente igual al de entrada, el monto vuelve a ti. No compras el activo.',
        ],
        'risk' => [
            'question' => '¿El trading de opciones binarias es arriesgado?',
            'keywords' => 'perder riesgo pérdida garantizado ganancia ganar dinero seguro confiable adicción',
            'answer' => 'Sí, el riesgo es alto: puedes perder todo el monto de cada operación, y la mayoría de las personas que operan este tipo de producto pierde dinero. Con un retorno de :payout, necesitas acertar más de :break_even de las operaciones solo para quedar igual. Los resultados pasados no garantizan resultados futuros. Practica en la cuenta demo y opera solo con dinero que puedas perder. Los detalles están en la página Divulgación de riesgos.',
        ],
        'demo' => [
            'question' => '¿Qué es la cuenta demo?',
            'keywords' => 'virtual practicar entrenar reiniciar recargar saldo cambiar cuenta real',
            'answer' => 'Es una cuenta con saldo virtual para practicar, sin valor en dinero. Puedes reiniciarla cuando quieras, pero no se puede retirar ni transferir a la cuenta real. Cambia entre las dos con los botones CUENTA DEMO y CUENTA REAL, arriba en la pantalla. Los dos saldos nunca se mezclan.',
        ],
        'balance' => [
            'question' => '¿Dónde veo mi saldo?',
            'keywords' => 'saldo dinero disponible reservado cuenta ocultar extracto movimientos',
            'answer' => 'El saldo de la cuenta en uso aparece arriba en la pantalla. Cambia entre CUENTA DEMO y CUENTA REAL para ver el de cada una. El monto de las operaciones abiertas y de los retiros en curso queda reservado y no entra en el saldo disponible. Los depósitos, retiros, bonos y ajustes están en Historial de transacciones, en el menú de la cuenta; las operaciones están en Historial.',
        ],
        'how_to_trade' => [
            'question' => '¿Cómo hago una operación?',
            'keywords' => 'abrir operar comprar call put entrada botón gráfico',
            'answer' => '1. Elige el activo en el gráfico, en Operar. 2. En el panel de operación, define el monto y el plazo. 3. Revisa el retorno mostrado para el activo. 4. Haz clic en CALL si crees que el precio va a subir, o en PUT si crees que va a bajar.',
        ],
        'trade_limits' => [
            'question' => '¿Cuáles son los montos y plazos de una operación?',
            'keywords' => 'mínimo máximo límite monto entrada apuesta plazo tiempo duración vencimiento minutos simultáneas abiertas',
            'answer' => 'Cada operación va de :min_stake a :max_stake. Los plazos disponibles son :durations. Puedes mantener hasta :max_open operaciones abiertas al mismo tiempo.',
        ],
        'payout' => [
            'question' => '¿Cuánto paga una operación?',
            'keywords' => 'retorno payout porcentaje ganancia paga rinde',
            'answer' => 'El retorno estándar es del :payout del monto de la operación, y cada activo muestra su propio retorno antes de la confirmación. El retorno queda fijado al abrir la operación; los cambios posteriores no afectan a las operaciones abiertas.',
        ],
        'result' => [
            'question' => '¿Cómo se calcula el resultado de una operación?',
            'keywords' => 'precio entrada cierre vencimiento vela cotización equivocado diferente manipulación empate neutro binance',
            'answer' => 'El precio de entrada es la última cotización recibida del proveedor de datos. El vencimiento es el siguiente segundo completo después de esa cotización más el plazo elegido. El precio de cierre es el cierre de la vela de 1 segundo inmediatamente anterior al vencimiento, consultado en el proveedor. Un precio igual al de entrada devuelve el monto. La entrada, el vencimiento y el resultado los define el servidor, y los dos precios aparecen en los detalles de la operación, en Historial.',
        ],
        'otc' => [
            'question' => '¿Qué son los pares de divisas OTC?',
            'keywords' => 'otc forex divisa moneda simulado simulación precio real mercado manipulación reaforex par fin de semana',
            'answer' => 'Los pares con OTC en el nombre tienen una cotización propia de la plataforma, formada por un modelo. Puede diferir de la cotización del mercado de divisas. El modelo parte de la tasa de referencia del Banco Central Europeo y usa sorteos públicos; no recibe ninguna información sobre operaciones o clientes. Funcionan las 24 horas, todos los días.',
        ],
        'voided' => [
            'question' => '¿Por qué se anuló mi operación?',
            'keywords' => 'anulada anuló cancelada devuelta devolvió operación sin precio error',
            'answer' => 'Una operación se anula cuando no hay precio de referencia hasta :grace segundos después del vencimiento, o cuando hay un error evidente de precio. En esos casos, el monto de la operación vuelve al saldo.',
        ],
        'cancel_trade' => [
            'question' => '¿Puedo cancelar una operación después de abrirla?',
            'keywords' => 'cancelar deshacer anular cerrar antes operación abierta',
            'answer' => 'No. Una operación abierta sigue hasta el vencimiento y no se puede cancelar ni cerrar antes.',
        ],
        'follow_trades' => [
            'question' => '¿Dónde veo mis operaciones?',
            'keywords' => 'historial abiertas resultado última últimas operación trades extracto estadísticas',
            'answer' => 'Las abiertas y las últimas cerradas están en la barra de operaciones debajo del gráfico (Mostrar operaciones) y en el panel Historial, en el menú lateral. El historial completo, con filtros por instrumento, cuenta, resultado y período, está en Historial de operaciones, en el menú de la cuenta.',
        ],
        'assets' => [
            'question' => '¿Qué activos puedo operar?',
            'keywords' => 'monedas cripto criptomonedas bitcoin forex acciones no disponible cerrado mercado horario par pares',
            'answer' => 'La lista completa, con el retorno de cada activo, está en el selector de activos del gráfico. Hoy, los activos habilitados para operar son las criptomonedas, que funcionan las 24 horas, todos los días, y los pares de forex. En la cuenta real, están habilitados los pares principales, como EUR/USD, GBP/USD y USD/JPY; los demás pares de forex, como USD/BRL, operan solo en la cuenta demo. Los pares con el yen o el dólar neozelandés cierran el fin de semana. Los demás activos aparecen como no disponibles. Un activo también queda no disponible cuando no hay cotización reciente.',
        ],
        'deposit_how' => [
            'question' => '¿Cómo deposito en mi cuenta?',
            'keywords' => 'pix código qr depositar depósito poner dinero agregar saldo pagar tarjeta cripto',
            'answer' => 'Haz clic en Depositar, arriba en la pantalla, indica el monto y el CPF y genera el código QR PIX. Después solo paga en la app de tu banco, con una cuenta a tu propio CPF. En el primer depósito, el CPF y el celular indicados quedan vinculados a tu cuenta. El PIX es la única forma de depósito.',
        ],
        'deposit_limits' => [
            'question' => '¿Cuál es el depósito mínimo? ¿Hay comisión?',
            'keywords' => 'depósito depositar mínimo máximo límite comisión tarifa costo',
            'answer' => 'El depósito va de :min_deposit a :max_deposit y no tiene comisión.',
        ],
        'deposit_time' => [
            'question' => '¿Cuánto tarda en aparecer el depósito?',
            'keywords' => 'depósito demora no llegó confirmar crédito pendiente revisión pix pagado vencido código qr',
            'answer' => 'Normalmente segundos: el saldo entra en cuanto el banco confirma el pago. Cada código QR es válido por :deposit_minutes minutos. Los pagos hechos desde otro CPF, por un monto distinto al cobrado o después del vencimiento quedan en revisión antes de cualquier crédito. Puedes seguir el estado en Historial de transacciones, en el menú de la cuenta.',
        ],
        'withdraw_how' => [
            'question' => '¿Cómo retiro?',
            'keywords' => 'retirar retiro sacar pix clave dinero transferir banco',
            'answer' => 'En el menú de tu cuenta, elige Retirar fondos, indica el monto y una clave PIX registrada a tu CPF. Solo se puede retirar dinero real: el saldo demo y el de bono bloqueado no. Sigues la solicitud en Historial de transacciones.',
        ],
        'withdraw_limits' => [
            'question' => '¿Hay un monto mínimo para retirar? ¿Hay comisión?',
            'keywords' => 'retiro retirar mínimo máximo límite diario comisión tarifa costo',
            'answer' => 'El retiro mínimo es de :min_withdrawal y el máximo es de :max_withdrawal por retiro y :daily_withdrawal en 24 horas. :withdrawal_fee',
        ],
        'withdraw_time' => [
            'question' => '¿Cuánto tarda un retiro?',
            'keywords' => 'retiro demora plazo revisión pendiente no llegó cancelar rechazado falló reservado',
            'answer' => 'El monto sale del saldo disponible al instante y queda reservado. Por seguridad, la solicitud se verifica antes del envío y solo se completa cuando se confirma la transferencia; no hay un plazo fijo. Mientras está en revisión, puedes cancelar y el monto vuelve al instante. Los retiros rechazados o fallidos devuelven el monto al saldo.',
        ],
        'bonus' => [
            'question' => '¿Cómo funciona el bono? ¿Puedo retirarlo?',
            'keywords' => 'bono rollover volumen liberar bloqueado retirar promoción cancelar',
            'answer' => 'El bono queda bloqueado hasta que cumplas el volumen de operaciones exigido (rollover): :rollover veces la suma del depósito y el bono. Solo cuentan las operaciones de la cuenta real cerradas con ganancia o pérdida. Al alcanzar el volumen, el saldo de bono se convierte en dinero real, limitado al monto del bono recibido. Las operaciones usan primero el dinero real y después el bono. Tu dinero real puede retirarse en cualquier momento, y un bono en curso se puede cancelar en Promoción.',
        ],
        'coupons' => [
            'question' => '¿Cómo uso un cupón?',
            'keywords' => 'cupón código promoción bienvenida descuento oferta plata oro diamante nivel',
            'answer' => 'Tus cupones están en el panel Promoción, en el menú lateral, con el porcentaje, el monto máximo, el depósito mínimo y la validez de cada uno. Aplica el cupón al generar el depósito. Cada cupón vale una sola vez por cliente, y solo uno por depósito. El de bienvenida vale por :coupon_days días desde el registro. El bono entra cuando se confirma el depósito.',
        ],
        'tournaments' => [
            'question' => '¿Cómo funcionan los torneos?',
            'keywords' => 'torneo competencia ranking clasificación premio inscripción comisión participar campeonato',
            'answer' => 'Los torneos se disputan en la cuenta real, con tu propio saldo. Cuentan las operaciones con dinero real abiertas después de la inscripción y antes del final. La clasificación es por la ganancia neta de esas operaciones. La tarifa de inscripción, cuando existe, sale del dinero real y solo se devuelve si el torneo se cancela. Los premios se pagan en dinero real en la cuenta real. El período, la tarifa, el saldo mínimo y los premios están en el panel Torneos.',
        ],
        'cpf' => [
            'question' => '¿Por qué necesito informar mi CPF?',
            'keywords' => 'cpf documento titular identidad verificación tercero otra persona cuenta bancaria',
            'answer' => 'La cuenta real está ligada a una persona: los depósitos deben salir de una cuenta a tu CPF y los retiros solo van a claves PIX registradas a tu nombre. Eso protege tu dinero. Un CPF solo puede estar vinculado a una cuenta.',
        ],
        'eligibility' => [
            'question' => '¿Quién puede tener una cuenta en FastBroker?',
            'keywords' => 'edad menor mayor años registro dos cuentas familia otra cuenta elegible',
            'answer' => 'El registro es gratuito y personal, con una sola cuenta por persona. La cuenta real es exclusiva para mayores de :minimum_age años y exige un CPF válido. La cuenta no puede cederse, venderse ni ser usada por terceros.',
        ],
        'change_data' => [
            'question' => '¿Cómo cambio mis datos o mi contraseña?',
            'keywords' => 'contraseña email correo teléfono perfil datos cambiar olvidé nombre foto ajustes idioma',
            'answer' => 'Abre el menú de tu cuenta, en la esquina superior derecha, y elige Datos personales o Todos los ajustes. Si olvidaste la contraseña, usa la recuperación de contraseña en la pantalla de acceso.',
        ],
        'security' => [
            'question' => '¿Cómo hago mi cuenta más segura?',
            'keywords' => 'seguridad hackeado verificación dos pasos 2fa dispositivos sesiones acceso indebido estafa',
            'answer' => 'Usa una contraseña exclusiva y activa la verificación en dos pasos en Mi cuenta. Allí también ves los dispositivos conectados y puedes cerrar sesiones. Si sospechas de un acceso indebido, cambia la contraseña de inmediato y escribe a atención al cliente. FastBroker nunca pide tu contraseña por correo, teléfono o mensaje.',
        ],
        'chart_tools' => [
            'question' => '¿Qué indicadores y herramientas tiene el gráfico?',
            'keywords' => 'indicador indicadores rsi macd bollinger media móvil estocástico volumen fibonacci tendencia soporte resistencia dibujar línea velas barras timeframe período escala zoom análisis técnico',
            'answer' => 'En la pantalla Operar, las herramientas del gráfico ofrecen: tipo de gráfico (velas, barras, línea y área); período de las velas de 1 segundo a 1 día; escala normal, porcentual y logarítmica; los indicadores Volumen (cuando el proveedor lo informa), Media móvil 20, Media exponencial 50, Bandas de Bollinger, RSI 14, MACD y Estocástico; y dibujos de soporte o resistencia, línea de tendencia y retroceso de Fibonacci.',
        ],
        'calendar' => [
            'question' => '¿Qué es el calendario económico?',
            'keywords' => 'calendario económico análisis noticias eventos agenda impacto tasas inflación payroll',
            'answer' => 'En el panel Análisis, en el menú lateral, están los eventos económicos de la semana, con el horario en tu zona, importancia, previsión, valor anterior y activos afectados. Puedes filtrar por impacto.',
        ],
        'leaderboard' => [
            'question' => '¿Cómo funciona la tabla de líderes?',
            'keywords' => 'líderes ranking clasificación mejores traders anónimo aparecer nombre ganancia',
            'answer' => 'El panel Líderes muestra a los clientes con mayor resultado neto en la cuenta real hoy, esta semana y este mes. Apareces con tu nombre y la inicial de tu apellido, o como “Trader anónimo” si desactivas Aparecer en la tabla de líderes en Mi cuenta.',
        ],
        'preferences' => [
            'question' => '¿Cómo personalizo la plataforma?',
            'keywords' => 'personalizar configurar preferencias atajos teclado confirmación monto predeterminado plazo ocultar saldo escala tamaño apariencia restaurar animaciones lento zona horaria',
            'answer' => 'En Mi cuenta, en la sección Operación y apariencia, defines el período, el tipo y los indicadores con los que se abre el gráfico, el monto y el plazo predeterminados, la confirmación antes de operar, los atajos de teclado, la escala de la interfaz y si el saldo queda oculto. Si la pantalla va lenta, desactiva allí las animaciones en tiempo real. La zona horaria está en Datos personales.',
        ],
        'notifications' => [
            'question' => '¿Cómo activo o desactivo notificaciones y sonidos?',
            'keywords' => 'notificación notificaciones aviso sonido correo comprobante promociones desactivar activar',
            'answer' => 'En Mi cuenta, en la sección Notificaciones. Hay correos de depósitos y retiros, novedades y ofertas y, en la plataforma, el aviso y el sonido al cerrar una operación. Los avisos de seguridad por correo siempre se envían.',
        ],
        'pix_keys' => [
            'question' => '¿Cómo añado o quito una clave PIX?',
            'keywords' => 'clave pix añadir guardar quitar cambiar métodos pago banco',
            'answer' => 'En Mi cuenta, en la sección Métodos de pago, guardas hasta 5 claves registradas a tu CPF y eliges una de ellas al retirar.',
        ],
        'statement' => [
            'question' => '¿Cómo descargo el extracto de mi cuenta?',
            'keywords' => 'extracto descargar hoja cálculo csv mensual comprobante impuestos informe exportar',
            'answer' => 'En Mi cuenta, descargas el extracto mensual en una hoja de cálculo (CSV), de la cuenta real o de la demo, con fecha, tipo, montos y saldo después de cada asiento.',
        ],
        'app' => [
            'question' => '¿Hay aplicación para el celular?',
            'keywords' => 'aplicación app celular móvil descargar instalar android iphone ios play store computadora programa navegador',
            'answer' => 'No hay aplicación para descargar. FastBroker funciona directamente en el navegador, en la computadora y en el celular, con la misma cuenta.',
        ],
        'close_account' => [
            'question' => '¿Cómo cierro mi cuenta o elimino mis datos?',
            'keywords' => 'cerrar eliminar borrar cuenta datos privacidad parar pausa',
            'answer' => 'En Mi cuenta puedes cerrar la cuenta o pedir la eliminación de tus datos. Antes, hay que esperar el final de las operaciones abiertas y de los retiros en curso y retirar el saldo de la cuenta real. Una cuenta cerrada solo vuelve a funcionar si lo pides a atención al cliente.',
        ],
    ],
];
