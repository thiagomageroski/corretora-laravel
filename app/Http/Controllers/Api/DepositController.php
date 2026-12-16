<?php

namespace App\Http\Controllers\Api;

use App\Domain\Payments\AmploPayClient;
use App\Domain\Payments\DepositService;
use App\Domain\Payments\PaymentProviderError;
use App\Domain\Payments\PaymentRejected;
use App\Domain\Wallet\RealAccountManager;
use App\Enums\DepositStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\DepositResource;
use App\Models\Deposit;
use App\Models\User;
use App\Rules\BrazilianPhone;
use App\Rules\Cpf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

class DepositController extends Controller
{
    /**
     * Seconds between two lookups of the same deposit at the provider, which
     * blocks clients that poll it.
     */
    private const CHECK_INTERVAL_SECONDS = 60;

    public function index(Request $request): AnonymousResourceCollection
    {
        return DepositResource::collection($request->user()->deposits()->orderByDesc('id')->limit(20)->get());
    }

    public function store(Request $request, DepositService $deposits, RealAccountManager $accounts): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'amount_cents' => ['required', 'integer', 'min:1'],
            'idempotency_key' => ['required', 'string', 'uuid'],
            'cpf' => ['required', 'string', 'max:14', new Cpf],
            'phone' => [blank($user->phone) ? 'required' : 'nullable', 'string', 'max:20', new BrazilianPhone],
            'accept_terms' => ['accepted'],
            'coupon' => ['nullable', 'string', 'max:32'],
        ], [
            'cpf.required' => __('Informe o CPF do titular que vai pagar o PIX.'),
            'phone.required' => __('Informe seu celular: ele é exigido nos pagamentos PIX.'),
            'accept_terms.accepted' => __('Aceite os termos de depósito para continuar.'),
        ]);

        $this->bindHolder($user, $accounts, $validated['cpf'], blank($user->phone) ? $validated['phone'] : null);

        $deposit = $deposits->create($user, (int) $validated['amount_cents'], $validated['idempotency_key'], $validated['coupon'] ?? null);

        return DepositResource::make($deposit)->response()->setStatusCode(201);
    }

    /**
     * The PIX must come from the account holder. The first deposit ties the
     * CPF typed to the account; until a deposit is credited or a withdrawal
     * asked for, a typo can still be corrected by typing another CPF. After
     * that, it has to match.
     *
     * @throws ValidationException
     */
    private function bindHolder(User $user, RealAccountManager $accounts, string $cpf, ?string $phone): void
    {
        $typed = RealAccountManager::documentHash((string) preg_replace('/\D+/', '', $cpf));
        $matches = $user->document_hash !== null && hash_equals($user->document_hash, $typed);

        if ($matches && $phone === null && $user->real_terms_accepted_at !== null) {
            return;
        }

        if (! $matches && $accounts->holderLocked($user)) {
            throw ValidationException::withMessages(['cpf' => __('Use o CPF do titular da conta: o PIX precisa sair de uma conta bancária no seu CPF.')]);
        }

        try {
            $accounts->bindHolder($user, $cpf, $phone, acceptedTerms: true);
        } catch (PaymentRejected $rejected) {
            throw ValidationException::withMessages(['cpf' => $rejected->getMessage()]);
        }
    }

    /**
     * Current state of a deposit, as recorded from the provider's notifications.
     * With `check=1` (the "I have paid" button) the provider is also asked, at
     * most once a minute per deposit; plain polling never reaches the provider.
     */
    public function show(Request $request, Deposit $deposit, DepositService $deposits, AmploPayClient $client): DepositResource
    {
        abort_unless($deposit->user_id === $request->user()->id, 404);

        $due = $deposit->last_checked_at === null || $deposit->last_checked_at->diffInSeconds(now()) >= self::CHECK_INTERVAL_SECONDS;

        if ($request->boolean('check') && $client->lookupsEnabled() && $deposit->status === DepositStatus::Pending && $due) {
            try {
                $deposit = $deposits->refresh($deposit);
            } catch (PaymentProviderError) {
                $deposit->update(['last_checked_at' => now()]);
            }
        }

        return DepositResource::make($deposit);
    }
}
