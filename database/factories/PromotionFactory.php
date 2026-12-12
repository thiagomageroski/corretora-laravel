<?php

namespace Database\Factories;

use App\Models\Promotion;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Promotion>
 */
class PromotionFactory extends Factory
{
    /**
     * A public 100% bonus up to R$ 500, to be traded 10 times before withdrawal.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'code' => 'BONUS'.Str::upper(Str::random(5)),
            'title' => 'Bônus de até 100%',
            'description' => null,
            'bonus_bps' => 10_000,
            'max_bonus_cents' => 50_000,
            'min_deposit_cents' => 2_000,
            'rollover_multiplier' => 10,
            'starts_at' => null,
            'ends_at' => null,
            'max_redemptions' => null,
            'is_public' => true,
            'is_active' => true,
        ];
    }

    public function hidden(): static
    {
        return $this->state(fn (): array => ['is_public' => false]);
    }

    public function expired(): static
    {
        return $this->state(fn (): array => ['ends_at' => now()->subDay()]);
    }
}
