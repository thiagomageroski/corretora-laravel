<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Names OTC pairs like any other pair ("Euro / Dólar americano"); the (OTC)
 * in the symbol already tells them apart.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('assets')->where('provider_code', 'reaforex')->where('name', 'like', '% (simulado)')->get(['id', 'name'])->each(
            fn (object $asset) => DB::table('assets')->where('id', $asset->id)->update(['name' => substr($asset->name, 0, -strlen(' (simulado)')), 'updated_at' => now()]),
        );
    }

    public function down(): void
    {
        DB::table('assets')->where('provider_code', 'reaforex')->where('name', 'not like', '% (simulado)')->get(['id', 'name'])->each(
            fn (object $asset) => DB::table('assets')->where('id', $asset->id)->update(['name' => "{$asset->name} (simulado)", 'updated_at' => now()]),
        );
    }
};
