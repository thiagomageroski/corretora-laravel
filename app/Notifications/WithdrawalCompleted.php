<?php

namespace App\Notifications;

use App\Models\Withdrawal;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Receipt sent when a PIX withdrawal is confirmed by the provider.
 */
class WithdrawalCompleted extends Notification
{
    use Queueable;

    public function __construct(public Withdrawal $withdrawal) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $money = fn (int $cents): string => 'R$ '.number_format($cents / 100, 2, ',', '.');
        $message = (new MailMessage)
            ->subject(__('Saque de :amount concluído', ['amount' => $money($this->withdrawal->amount_cents)]))
            ->greeting(__('Olá, :name!', ['name' => $notifiable->first_name]))
            ->line(__('Seu saque por PIX de :amount foi concluído para a chave :key.', ['amount' => $money($this->withdrawal->amount_cents), 'key' => $this->withdrawal->maskedPixKey()]));

        if ($this->withdrawal->received_cents !== null) {
            $message->line(__('Valor recebido após tarifas: :amount.', ['amount' => $money($this->withdrawal->received_cents)]));
        }

        if ($this->withdrawal->end_to_end_id !== null) {
            $message->line(__('Código da transação (E2E): :code', ['code' => $this->withdrawal->end_to_end_id]));
        }

        return $message->action(__('Ver histórico de transações'), route('transactions'));
    }
}
