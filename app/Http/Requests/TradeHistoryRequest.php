<?php

namespace App\Http\Requests;

use App\Enums\Environment;
use App\Http\Requests\Concerns\FiltersByPeriod;
use App\Support\TradingEnvironment;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class TradeHistoryRequest extends FormRequest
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
            'result' => ['nullable', 'in:open,won,lost,neutral,voided'],
            'conta' => ['nullable', Rule::in([Environment::Demo->value, Environment::Real->value])],
            'instrumento' => ['nullable', 'string', Rule::exists('asset_categories', 'code')],
            ...$this->periodRules(),
        ];
    }

    /**
     * The account asked for, or the one in use on the rest of the site.
     */
    public function environment(): Environment
    {
        return Environment::tryFrom($this->validated('conta') ?? '') ?? TradingEnvironment::current($this);
    }

    /**
     * The code of one kind of asset, or null for all of them.
     */
    public function instrument(): ?string
    {
        return $this->validated('instrumento');
    }

    public function result(): ?string
    {
        return $this->validated('result');
    }
}
