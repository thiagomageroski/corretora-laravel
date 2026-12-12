<?php

namespace Database\Factories;

use App\Models\Tournament;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Tournament>
 */
class TournamentFactory extends Factory
{
    /**
     * A free tournament running now, with a prize for the top three.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'title' => 'Torneio '.fake()->word(),
            'description' => null,
            'starts_at' => now()->subHour(),
            'ends_at' => now()->addDay(),
            'entry_fee_cents' => 0,
            'prize_pool_cents' => 100_000,
            'prize_distribution_bps' => [5_000, 3_000, 2_000],
            'max_participants' => null,
        ];
    }

    public function upcoming(): static
    {
        return $this->state(fn (): array => ['starts_at' => now()->addDay(), 'ends_at' => now()->addDays(2)]);
    }

    public function ended(): static
    {
        return $this->state(fn (): array => ['starts_at' => now()->subDays(2), 'ends_at' => now()->subMinutes(5)]);
    }

    public function withFee(int $cents): static
    {
        return $this->state(fn (): array => ['entry_fee_cents' => $cents]);
    }
}
