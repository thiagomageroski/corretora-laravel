<?php

namespace App\Actions\Fortify;

use App\Domain\Audit\AuditLogger;
use App\Domain\Payments\PaymentRejected;
use App\Domain\Wallet\RealAccountManager;
use App\Models\User;
use App\Rules\BrazilianPhone;
use App\Rules\Cpf;
use App\Rules\PlainAsciiEmail;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\UpdatesUserProfileInformation;

class UpdateUserProfileInformation implements UpdatesUserProfileInformation
{
    private const ERROR_BAG = 'updateProfileInformation';

    public function __construct(
        private AuditLogger $audit,
        private RealAccountManager $accounts,
    ) {}

    /**
     * Validate and update the given user's profile information. The CPF is the
     * same one the first deposit ties to the account, so it follows the same
     * rules: one account per CPF, and no change once money moved under it.
     *
     * @param  array<string, string>  $input
     */
    public function update(User $user, array $input): void
    {
        $minimumAge = (int) config('platform.real.minimum_age');

        Validator::make($input, [
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'phone' => [$user->document_hash !== null ? 'required' : 'nullable', 'string', 'max:20', new BrazilianPhone],
            'email' => ['required', 'string', 'email', new PlainAsciiEmail, 'max:255', Rule::unique('users')->ignore($user->id)],
            'cpf' => ['nullable', 'string', 'max:14', new Cpf],
            'birth_date' => ['nullable', 'date_format:Y-m-d', 'after:1900-01-01', 'before_or_equal:'.now()->subYears($minimumAge)->toDateString()],
        ], [
            'phone.required' => __('O celular é obrigatório depois do primeiro depósito: ele é exigido nos pagamentos PIX.'),
            'birth_date.before_or_equal' => "É preciso ter pelo menos {$minimumAge} anos.",
        ])->validateWithBag(self::ERROR_BAG);

        // Only a form that shows the CPF field changes it; leaving the key out keeps it.
        if (array_key_exists('cpf', $input)) {
            $this->updateDocument($user, $input['cpf']);
        }

        $user->forceFill([
            'first_name' => $input['first_name'],
            'last_name' => $input['last_name'],
            'phone' => $input['phone'] ?? null,
            'email' => $input['email'],
            'birth_date' => array_key_exists('birth_date', $input) ? ($input['birth_date'] ?: null) : $user->birth_date,
        ])->save();

        $this->audit->record('account.profile_updated', $user, $user->id, ['changed' => array_keys($user->getChanges())]);
    }

    /**
     * @throws ValidationException
     */
    private function updateDocument(User $user, ?string $cpf): void
    {
        $digits = filled($cpf) ? (string) preg_replace('/\D+/', '', (string) $cpf) : null;

        if ($digits === $user->document_number) {
            return;
        }

        if ($this->accounts->holderLocked($user)) {
            throw ValidationException::withMessages(['cpf' => __('O CPF já foi confirmado por um depósito ou saque e não pode ser alterado. Fale com o suporte.')])->errorBag(self::ERROR_BAG);
        }

        try {
            $this->accounts->bindHolder($user, $digits);
        } catch (PaymentRejected $rejected) {
            throw ValidationException::withMessages(['cpf' => $rejected->getMessage()])->errorBag(self::ERROR_BAG);
        }
    }
}
