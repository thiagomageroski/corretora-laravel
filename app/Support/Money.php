<?php

namespace App\Support;

final class Money
{
    /**
     * Brazilian real as people read it: R$ 1.234,56.
     */
    public static function format(int $cents): string
    {
        return 'R$ '.number_format($cents / 100, 2, ',', '.');
    }
}
