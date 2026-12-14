<?php

namespace App\Enums;

enum MembershipStatus: string
{
    case Active = 'active';
    case Invited = 'invited';
    case Suspended = 'suspended';

    public function label(): string
    {
        return ucfirst($this->value);
    }

    public function canAccessWorkspace(): bool
    {
        return $this === self::Active;
    }
}
