<?php

namespace App\Enums;

enum Environment: string
{
    case Demo = 'demo';
    case Sandbox = 'sandbox';
    case Real = 'real';
    /**
     * Virtual accounts of the first tournaments, when each entry traded on a
     * balance of its own. None is created anymore: tournaments now rank real
     * trades. Kept so the history of those accounts still reads.
     */
    case Tournament = 'tournament';
}
