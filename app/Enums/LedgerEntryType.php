<?php

namespace App\Enums;

enum LedgerEntryType: string
{
    case DemoGrant = 'demo_grant';
    case DemoReset = 'demo_reset';
    case PositionReserve = 'position_reserve';
    case PositionSettlement = 'position_settlement';
    case DepositCredit = 'deposit_credit';
    case DepositReversal = 'deposit_reversal';
    case WithdrawalReserve = 'withdrawal_reserve';
    case WithdrawalPayout = 'withdrawal_payout';
    case WithdrawalRelease = 'withdrawal_release';
    /** A correction made by an administrator, always with a written reason. */
    case AdminAdjustment = 'admin_adjustment';
    /** Starting balance of the old virtual tournament accounts; no longer posted. */
    case TournamentGrant = 'tournament_grant';
    /** Entry fee taken from the real wallet. */
    case TournamentFee = 'tournament_fee';
    /** Entry fee returned to the real wallet when a tournament is canceled. */
    case TournamentRefund = 'tournament_refund';
    /** Prize paid into the real wallet of a winner. */
    case TournamentPrize = 'tournament_prize';
    /** Deposit bonus credited to the real wallet with a coupon. */
    case BonusCredit = 'bonus_credit';
    /** Unused bonus taken back when the bonus is canceled or its deposit reversed. */
    case BonusForfeit = 'bonus_forfeit';

    /**
     * Movements that open new real-money exposure. Everything else settles or
     * returns money that is already on the platform, and must keep working
     * when real mode is switched off, or balances would be stranded.
     */
    public function opensExposure(): bool
    {
        return in_array($this, [self::PositionReserve, self::TournamentFee], true);
    }
}
