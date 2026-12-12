<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Tournaments now rank the profit of the trades each entrant makes on the real
 * account, so entries no longer get a wallet nor a starting balance of their own.
 * The old virtual accounts stay in place with their history.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tournament_entries', function (Blueprint $table) {
            $table->dropForeign(['wallet_id']);
            $table->dropUnique(['wallet_id']);
        });

        Schema::table('tournament_entries', function (Blueprint $table) {
            $table->dropColumn('wallet_id');
            $table->renameColumn('final_balance_cents', 'final_profit_cents');
        });

        Schema::table('tournaments', function (Blueprint $table) {
            $table->dropColumn('initial_balance_cents');
        });
    }

    public function down(): void
    {
        Schema::table('tournaments', function (Blueprint $table) {
            $table->unsignedBigInteger('initial_balance_cents')->default(0)->after('entry_fee_cents');
        });

        Schema::table('tournament_entries', function (Blueprint $table) {
            $table->renameColumn('final_profit_cents', 'final_balance_cents');
            $table->foreignId('wallet_id')->nullable()->unique()->after('user_id')->constrained()->restrictOnDelete();
        });
    }
};
