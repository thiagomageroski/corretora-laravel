<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Personal coupons and bonus money kept apart from real money.
 *
 * A personal coupon belongs to one client and comes from the loyalty levels
 * (welcome, 100%, 200%, 300%). A bonus now has a balance of its own: trades
 * spend real money first and bonus money after it, and what each trade took
 * from each bonus is recorded so its return goes back to the same bonus.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('promotions', function (Blueprint $table) {
            $table->foreignId('user_id')->nullable()->after('id')->constrained()->restrictOnDelete();
            $table->string('tier', 16)->nullable()->after('user_id');
            $table->unique(['user_id', 'tier']);
        });

        Schema::table('bonus_grants', function (Blueprint $table) {
            $table->unsignedBigInteger('deposit_cents')->default(0)->after('deposit_id');
            $table->unsignedBigInteger('balance_cents')->default(0)->after('bonus_cents');
            $table->unsignedBigInteger('turnover_cents')->default(0)->after('required_turnover_cents');
            $table->unsignedBigInteger('converted_cents')->nullable()->after('turnover_cents');

            // A coupon gives one bonus per client, whatever happens upstream.
            $table->unique(['promotion_id', 'user_id']);
        });

        DB::table('bonus_grants')->where('status', 'active')->update(['balance_cents' => DB::raw('bonus_cents')]);

        Schema::create('position_bonus_allocations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('position_id')->constrained('trading_positions')->restrictOnDelete();
            $table->foreignId('bonus_grant_id')->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('stake_cents');
            $table->unsignedBigInteger('returned_cents')->nullable();
            $table->timestamp('settled_at')->nullable();
            $table->timestamps();

            $table->unique(['position_id', 'bonus_grant_id']);
            $table->index(['bonus_grant_id', 'settled_at']);
        });

        if (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            DB::statement('ALTER TABLE `position_bonus_allocations` COMMENT = '.DB::getPdo()->quote('Parte do valor de cada operação paga com saldo de bônus, e quanto voltou para o bônus'));
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('position_bonus_allocations');

        Schema::table('bonus_grants', function (Blueprint $table) {
            $table->dropUnique(['promotion_id', 'user_id']);
            $table->dropColumn(['deposit_cents', 'balance_cents', 'turnover_cents', 'converted_cents']);
        });

        Schema::table('promotions', function (Blueprint $table) {
            $table->dropUnique(['user_id', 'tier']);
            $table->dropConstrainedForeignId('user_id');
            $table->dropColumn('tier');
        });
    }
};
