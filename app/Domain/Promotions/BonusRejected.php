<?php

namespace App\Domain\Promotions;

use RuntimeException;

/**
 * A coupon or bonus action refused by a rule. The code is stable for the
 * client; the message is for people, in the language of the request.
 */
final class BonusRejected extends RuntimeException
{
    private const MESSAGES = [
        'coupon_not_found' => 'Cupom não encontrado.',
        'coupon_unavailable' => 'Este cupom não está disponível no momento.',
        'coupon_exhausted' => 'Este cupom atingiu o limite de usos.',
        'coupon_already_used' => 'Você já usou este cupom.',
        'coupon_reserved' => 'Este cupom já está em um depósito PIX aguardando pagamento. Pague ou espere aquele PIX expirar.',
        'coupon_expired' => 'Este cupom expirou.',
        'deposit_below_minimum' => 'O depósito está abaixo do mínimo exigido pelo cupom.',
        'not_active' => 'Este bônus não está mais em andamento.',
    ];

    public function __construct(public readonly string $reason, ?string $detail = null)
    {
        $message = __(self::MESSAGES[$reason] ?? 'Cupom recusado.');

        parent::__construct($detail === null ? $message : "{$message} {$detail}");
    }
}
