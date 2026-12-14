<?php

namespace App\Support\Keycloak;

use Lcobucci\JWT\Token;
use Lcobucci\JWT\UnencryptedToken;
use Lcobucci\JWT\Validation\Constraint;
use Lcobucci\JWT\Validation\ConstraintViolation;

/**
 * Memastikan token benar-benar diterbitkan untuk client/aplikasi ini.
 *
 * Keycloak dapat mengisi "aud" dengan "account" untuk client publik,
 * sehingga "azp" (authorized party) juga harus diterima.
 */
final class AuthorizedParty implements Constraint
{
    /**
     * @param  array<int, string>  $audiences
     */
    public function __construct(
        private readonly string $clientId,
        private readonly array $audiences = [],
    ) {}

    public function assert(Token $token): void
    {
        if (! $token instanceof UnencryptedToken) {
            throw ConstraintViolation::error(
                'Token tidak memiliki claims yang dapat dibaca.',
                $this,
            );
        }

        $claims = $token->claims();
        $azp = $claims->get('azp');
        $audience = $claims->get('aud', []);

        $audience = is_array($audience) ? $audience : [$audience];

        $allowed = array_filter([
            $this->clientId,
            ...$this->audiences,
        ]);

        if ($azp === $this->clientId) {
            return;
        }

        if (array_intersect($audience, $allowed) !== []) {
            return;
        }

        throw ConstraintViolation::error(
            'Token tidak ditujukan untuk client aplikasi ini.',
            $this,
        );
    }
}
