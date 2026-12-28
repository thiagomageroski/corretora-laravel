<?php

namespace App\Domain\Trading;

use RuntimeException;

final class TradeRejected extends RuntimeException
{
    private const MESSAGES = [
        'account_inactive' => 'Sua conta não está ativa.',
        'asset_inactive' => 'Este ativo está desativado.',
        'asset_not_tradable' => 'Este ativo está disponível só para acompanhar, sem negociação no momento.',
        'asset_demo_only' => 'Este ativo está disponível só na conta demo.',
        'demo_only_asset' => 'Este par OTC só pode ser operado na conta demo.',
        'market_closed' => 'O mercado deste ativo está fechado.',
        'quote_unavailable' => 'Sem cotação recente para este ativo. Tente novamente em instantes.',
        'stake_out_of_range' => 'O valor está fora dos limites permitidos.',
        'duration_not_allowed' => 'Prazo não disponível.',
        'too_many_open_positions' => 'Você atingiu o limite de operações abertas.',
        'insufficient_funds' => 'Saldo insuficiente para esta operação.',
        'real_account_missing' => 'Conta real indisponível. Fale com o suporte.',
        'real_money_disabled' => 'As operações com dinheiro real estão temporariamente suspensas.',
    ];

    public function __construct(public readonly string $reason)
    {
        parent::__construct(__(self::MESSAGES[$reason] ?? 'Operação recusada.'));
    }
}
