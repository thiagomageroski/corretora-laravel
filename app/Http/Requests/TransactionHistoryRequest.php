<?php

namespace App\Http\Requests;

use App\Domain\Wallet\TransactionHistory;
use App\Http\Requests\Concerns\FiltersByPeriod;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class TransactionHistoryRequest extends FormRequest
{
    use FiltersByPeriod;

    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, array<int, ValidationRule|string|object>>
     */
    public function rules(): array
    {
        return [
            'tipo' => ['nullable', Rule::in(TransactionHistory::FILTERS)],
            'moeda' => ['nullable', Rule::in([config('platform.demo.currency'), config('platform.real.currency')])],
            ...$this->periodRules(),
        ];
    }

    public function filter(): ?string
    {
        return $this->validated('tipo');
    }

    public function currency(): ?string
    {
        return $this->validated('moeda');
    }
}
