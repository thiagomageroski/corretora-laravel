<?php

namespace App\Domain\Wallet;

use App\Domain\Audit\AuditLogger;
use App\Domain\Payments\PaymentRejected;
use App\Enums\DepositStatus;
use App\Enums\Environment;
use App\Models\Account;
use App\Models\User;
use App\Models\Wallet;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

/**
 * The real-money account. Every user has one from registration, separate from
 * the demo one: no entry type moves money between them. The holder's CPF and
 * phone, which the PIX provider requires, are tied to it on the first deposit.
 */
class RealAccountManager
{
    public const STATUS_ACTIVE = 'active';

    public const STATUS_FROZEN = 'frozen';

    public function __construct(private AuditLogger $audit) {}

    /**
     * Create the user's real account and wallet, or return the existing ones.
     */
    public function provisionFor(User $user): Wallet
    {
        return DB::transaction(function () use ($user): Wallet {
            $account = Account::query()->firstOrCreate(
                ['user_id' => $user->id, 'environment' => Environment::Real],
                ['status' => self::STATUS_ACTIVE],
            );
            $wallet = Wallet::query()->firstOrCreate(
                ['account_id' => $account->id],
                ['currency' => config('platform.real.currency')],
            );

            if ($account->wasRecentlyCreated) {
                $this->audit->record('account.real_opened', $account, $user->id);
            }

            return $wallet;
        });
    }

    /**
     * Tie the holder's CPF (and phone, when given) to the account. A CPF can
     * belong to one account only. With `$acceptedTerms` the deposit terms
     * accepted alongside are recorded too.
     *
     * @throws PaymentRejected
     */
    public function bindHolder(User $user, ?string $cpf, ?string $phone = null, bool $acceptedTerms = false): void
    {
        $digits = $cpf === null ? null : (string) preg_replace('/\D+/', '', $cpf);

        try {
            $user->forceFill([
                'document_number' => $digits,
                'document_hash' => $digits === null ? null : self::documentHash($digits),
                ...($acceptedTerms ? ['real_terms_accepted_at' => $user->real_terms_accepted_at ?? now()] : []),
                ...($phone === null ? [] : ['phone' => $phone]),
            ])->save();
        } catch (UniqueConstraintViolationException) {
            $user->refresh();

            throw new PaymentRejected('document_in_use');
        }

        $this->audit->record('account.holder_bound', $user, $user->id);
    }

    /**
     * Once money moved under the holder's CPF (a credited deposit or any
     * withdrawal), the CPF can no longer change.
     */
    public function holderLocked(User $user): bool
    {
        return $user->document_hash !== null
            && ($user->deposits()->where('status', DepositStatus::Completed)->exists() || $user->withdrawals()->exists());
    }

    /**
     * Keyed hash so the same CPF cannot serve two accounts, without making the
     * column itself a readable copy of the document.
     */
    public static function documentHash(string $digits): string
    {
        return hash_hmac('sha256', $digits, (string) config('app.key'));
    }

    public function freeze(Account $account, string $reason, ?int $actorId = null): void
    {
        $account->update(['status' => self::STATUS_FROZEN]);
        $this->audit->record('account.real_frozen', $account, $actorId, ['reason' => $reason]);
    }
}
