<?php

namespace App\Domain\Tournaments;

use RuntimeException;

/**
 * A tournament action refused by a rule. The code is stable for the client;
 * the message is for people, in the language of the request.
 */
final class TournamentRejected extends RuntimeException
{
    private const MESSAGES = [
        'registration_closed' => 'As inscrições deste torneio estão encerradas.',
        'tournament_full' => 'Este torneio atingiu o limite de participantes.',
        'real_account_missing' => 'Conta real indisponível. Fale com o suporte: o torneio conta as operações com dinheiro real.',
        'account_inactive' => 'Sua conta real está bloqueada. Fale com o suporte.',
        'real_money_disabled' => 'Os torneios estão temporariamente indisponíveis.',
        'below_min_balance' => 'Seu saldo real está abaixo do mínimo exigido para participar deste torneio.',
        'insufficient_funds' => 'Saldo real insuficiente para a inscrição. Saldo de bônus não pode ser usado.',
        'already_finished' => 'Este torneio já foi encerrado.',
        'invalid_state' => 'Este torneio não pode mais ser alterado.',
    ];

    public function __construct(public readonly string $reason)
    {
        parent::__construct(__(self::MESSAGES[$reason] ?? 'Ação recusada.'));
    }
}
