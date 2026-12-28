<?php

namespace App\Models;

use App\Domain\Market\ProviderRegistry;
use Database\Factories\AssetFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable([
    'asset_category_id', 'symbol', 'name', 'provider_code', 'provider_symbol',
    'price_basis', 'session', 'sort', 'payout_rate_bps', 'is_active', 'delisted_at',
])]
class Asset extends Model
{
    /** @use HasFactory<AssetFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['is_active' => 'boolean', 'payout_rate_bps' => 'integer', 'sort' => 'integer', 'delisted_at' => 'datetime'];
    }

    /**
     * Whether real-money trades may be opened on this asset. Simulated prices
     * stay on the demo account unless explicitly allowed, and a provider can
     * limit them to part of its catalog and tie them to an admin switch; the
     * master real-money switch is checked separately.
     */
    public function allowsRealMoney(): bool
    {
        if (! app(ProviderRegistry::class)->allowsRealMoney($this->provider_code)) {
            return false;
        }

        $provider = (array) config("market.providers.{$this->provider_code}");
        $switch = $provider['real_money_switch'] ?? null;
        $symbols = $provider['real_money_symbols'] ?? null;

        if ($switch !== null && ! config("platform.{$switch}")) {
            return false;
        }

        return $symbols === null || in_array($this->provider_symbol, $symbols, true);
    }

    /**
     * @return BelongsTo<AssetCategory, $this>
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(AssetCategory::class, 'asset_category_id');
    }

    /**
     * @return HasOne<MarketQuote, $this>
     */
    public function quote(): HasOne
    {
        return $this->hasOne(MarketQuote::class);
    }

    /**
     * @return BelongsToMany<User, $this>
     */
    public function favoritedBy(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'favorites');
    }

    /**
     * @param  Builder<Asset>  $query
     */
    #[Scope]
    protected function active(Builder $query): void
    {
        $query->where('is_active', true);
    }

    /**
     * Symbol or name containing the term. Slashes, spaces and parentheses are
     * ignored in the symbol, so "eurusd" finds EUR/USD and EUR/USD (OTC).
     */
    #[Scope]
    protected function matchingSearch(Builder $query, string $term): void
    {
        $like = fn (string $value): string => '%'.addcslashes($value, '%_\\').'%';
        $compact = str_replace(['/', ' ', '(', ')'], '', $term);

        $query->where(function (Builder $inner) use ($term, $compact, $like): void {
            $inner->where('symbol', 'like', $like($term))->orWhere('name', 'like', $like($term));

            if ($compact !== '') {
                $inner->orWhereRaw("replace(replace(replace(replace(symbol, '/', ''), ' ', ''), '(', ''), ')', '') like ?", [$like($compact)]);
            }
        });
    }
}
