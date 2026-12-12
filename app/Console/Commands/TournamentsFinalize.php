<?php

namespace App\Console\Commands;

use App\Domain\Tournaments\TournamentService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('tournaments:finalize')]
#[Description('Rank finished tournaments and pay their prizes once their last positions settled')]
class TournamentsFinalize extends Command
{
    public function handle(TournamentService $tournaments): int
    {
        $finalized = $tournaments->finalizeDue();

        if ($finalized > 0) {
            $this->info("{$finalized} torneio(s) encerrado(s) e premiado(s).");
        }

        return self::SUCCESS;
    }
}
