<?php

namespace App\Http\Requests;

use App\Domain\Support\AnswerSignature;
use App\Domain\Support\Data\SupportContext;
use App\Support\TradingEnvironment;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class SupportMessageRequest extends FormRequest
{
    private const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * The conversation lives in the browser only, so the earlier messages come
     * with each new one.
     *
     * @return array<string, array<int, ValidationRule|string|object>>
     */
    public function rules(): array
    {
        return [
            'message' => ['required', 'string', 'max:600'],
            'history' => ['nullable', 'array', 'max:10'],
            'history.*.role' => ['required', 'string', 'in:user,assistant'],
            'history.*.text' => ['required', 'string', 'max:4000'],
            'history.*.signature' => ['nullable', 'string', 'max:64'],
            'timezone' => ['nullable', 'string', 'timezone:all_with_bc'],
        ];
    }

    /**
     * Who is asking, from the session. The browser only says its timezone,
     * used when the account follows the device.
     */
    public function context(): SupportContext
    {
        $preferred = $this->user()->preference->toPreferences()['timezone'];

        return new SupportContext(
            user: $this->user(),
            environment: TradingEnvironment::current($this),
            timezone: $preferred !== 'auto' ? $preferred : ($this->validated('timezone') ?? self::DEFAULT_TIMEZONE),
        );
    }

    /**
     * The earlier messages. Answers the assistant did not write are left out.
     *
     * @return list<array{role: string, text: string}>
     */
    public function history(): array
    {
        return collect($this->validated('history') ?? [])
            ->filter(fn (array $entry): bool => $entry['role'] === 'user' || AnswerSignature::matches($this->user(), $entry['text'], $entry['signature'] ?? null))
            ->map(fn (array $entry): array => ['role' => $entry['role'], 'text' => $entry['text']])
            ->values()
            ->all();
    }
}
