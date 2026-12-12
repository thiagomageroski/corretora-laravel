<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Tournaments, deposit bonus coupons and the leaderboard opt-out.
 *
 * A tournament entry trades on an account of its own (environment
 * "tournament"), so a user may hold one per tournament: the scope column tells
 * them apart while demo and real stay one per user.
 */
return new class extends Migration
{
    private const DESCRIPTIONS = [
        'tournaments' => 'Torneios: período, taxa de inscrição, saldo inicial e prêmio total',
        'tournament_entries' => 'Inscrições nos torneios: saldo do torneio, colocação final e prêmio pago',
        'promotions' => 'Cupons de bônus no depósito: percentual, teto, depósito mínimo e giro exigido',
        'bonus_grants' => 'Bônus concedidos aos clientes: valor, giro exigido e situação',
    ];

    public function up(): void
    {
        Schema::table('accounts', function (Blueprint $table) {
            $table->string('scope', 40)->default('')->after('environment');
            $table->unique(['user_id', 'environment', 'scope']);
        });

        Schema::table('accounts', function (Blueprint $table) {
            $table->dropUnique(['user_id', 'environment']);
        });

        Schema::create('tournaments', function (Blueprint $table) {
            $table->id();
            $table->string('title', 80);
            $table->string('description', 500)->nullable();
            $table->timestamp('starts_at');
            $table->timestamp('ends_at')->index();
            $table->unsignedBigInteger('entry_fee_cents')->default(0);
            $table->unsignedBigInteger('initial_balance_cents');
            $table->unsignedBigInteger('prize_pool_cents')->default(0);
            $table->json('prize_distribution_bps');
            $table->unsignedInteger('max_participants')->nullable();
            $table->timestamp('finalized_at')->nullable();
            $table->timestamp('canceled_at')->nullable();
            $table->string('cancel_reason')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamps();
        });

        Schema::create('tournament_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tournament_id')->constrained()->restrictOnDelete();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->foreignId('wallet_id')->unique()->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('fee_cents')->default(0);
            $table->bigInteger('final_balance_cents')->nullable();
            $table->unsignedInteger('final_rank')->nullable();
            $table->unsignedBigInteger('prize_cents')->default(0);
            $table->timestamp('refunded_at')->nullable();
            $table->timestamps();

            $table->unique(['tournament_id', 'user_id']);
        });

        Schema::create('promotions', function (Blueprint $table) {
            $table->id();
            $table->string('code', 32)->unique();
            $table->string('title', 80);
            $table->string('description', 500)->nullable();
            $table->unsignedInteger('bonus_bps');
            $table->unsignedBigInteger('max_bonus_cents');
            $table->unsignedBigInteger('min_deposit_cents')->default(0);
            $table->unsignedSmallInteger('rollover_multiplier');
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->unsignedInteger('max_redemptions')->nullable();
            $table->boolean('is_public')->default(true);
            $table->boolean('is_active')->default(true);
            $table->foreignId('created_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamps();
        });

        Schema::create('bonus_grants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('promotion_id')->constrained()->restrictOnDelete();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->foreignId('wallet_id')->constrained()->restrictOnDelete();
            $table->foreignId('deposit_id')->unique()->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('bonus_cents');
            $table->unsignedBigInteger('required_turnover_cents');
            $table->string('status', 16)->index();
            $table->timestamp('activated_at');
            $table->timestamp('ended_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
        });

        Schema::table('deposits', function (Blueprint $table) {
            $table->foreignId('promotion_id')->nullable()->after('wallet_id')->constrained()->restrictOnDelete();
        });

        Schema::table('user_preferences', function (Blueprint $table) {
            $table->boolean('show_on_leaderboard')->nullable();
        });

        $this->describe(fn (string $table): string => self::DESCRIPTIONS[$table]);
    }

    public function down(): void
    {
        Schema::table('user_preferences', function (Blueprint $table) {
            $table->dropColumn('show_on_leaderboard');
        });

        Schema::table('deposits', function (Blueprint $table) {
            $table->dropConstrainedForeignId('promotion_id');
        });

        Schema::dropIfExists('bonus_grants');
        Schema::dropIfExists('promotions');
        Schema::dropIfExists('tournament_entries');
        Schema::dropIfExists('tournaments');

        // Fails while a user still holds accounts of two tournaments: they keep ledgers that must not vanish.
        Schema::table('accounts', function (Blueprint $table) {
            $table->unique(['user_id', 'environment']);
        });

        Schema::table('accounts', function (Blueprint $table) {
            $table->dropUnique(['user_id', 'environment', 'scope']);
            $table->dropColumn('scope');
        });
    }

    /**
     * @param  Closure(string): string  $comment
     */
    private function describe(Closure $comment): void
    {
        if (! in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            return;
        }

        foreach (array_keys(self::DESCRIPTIONS) as $table) {
            DB::statement('ALTER TABLE `'.$table.'` COMMENT = '.DB::getPdo()->quote($comment($table)));
        }
    }
};
