<?php

namespace App\Services\Auth;

use App\Exceptions\Auth\InvalidTokenException;
use App\Support\Clock\SystemClock;
use App\Support\Keycloak\AuthorizedParty;
use DateInterval;
use Lcobucci\JWT\Configuration;
use Lcobucci\JWT\Encoding\JoseEncoder;
use Lcobucci\JWT\Signer\Key\InMemory;
use Lcobucci\JWT\Signer\Rsa\Sha256;
use Lcobucci\JWT\Token\Parser;
use Lcobucci\JWT\UnencryptedToken;
use Lcobucci\JWT\Validation\Constraint\IssuedBy;
use Lcobucci\JWT\Validation\Constraint\LooseValidAt;
use Lcobucci\JWT\Validation\Constraint\SignedWith;
use Lcobucci\JWT\Validation\ConstraintViolation;
use Lcobucci\JWT\Validation\RequiredConstraintsViolated;
use Throwable;

class KeycloakTokenValidator
{
    public function __construct(
        private readonly KeycloakJwksProvider $jwks,
        private readonly SystemClock $clock,
    ) {}

    /**
     * Validasi access token Keycloak dan kembalikan claims-nya.
     *
     * @return array<string, mixed>
     *
     * @throws InvalidTokenException
     */
    public function validate(string $jwt): array
    {
        if (! config('keycloak.enabled')) {
            throw InvalidTokenException::invalid('Autentikasi Keycloak dinonaktifkan.');
        }

        if ($jwt === '') {
            throw InvalidTokenException::malformed();
        }

        try {
            $unverified = (new Parser(new JoseEncoder))->parse($jwt);
        } catch (Throwable) {
            throw InvalidTokenException::malformed();
        }

        if (! $unverified instanceof UnencryptedToken) {
            throw InvalidTokenException::malformed();
        }

        $kid = $unverified->headers()->get('kid');
        $publicKeyPem = $this->jwks->publicKey(is_string($kid) ? $kid : null);

        if ($publicKeyPem === '') {
            throw InvalidTokenException::unknownKey();
        }

        $publicKey = InMemory::plainText($publicKeyPem);

        $configuration = $this->configuration($publicKey);

        try {
            $token = $configuration->parser()->parse($jwt);
        } catch (Throwable) {
            throw InvalidTokenException::malformed();
        }

        if (! $token instanceof UnencryptedToken) {
            throw InvalidTokenException::malformed();
        }

        if (! $token->claims()->has('exp')) {
            throw InvalidTokenException::invalid('Token tidak memiliki waktu kedaluwarsa.');
        }

        $audience = config('keycloak.audience');
        $audiences = is_string($audience) && $audience !== '' ? [$audience] : [];
        $issuer = (string) config('keycloak.issuer');

        if ($issuer === '') {
            throw InvalidTokenException::invalid('Issuer Keycloak belum dikonfigurasi.');
        }

        try {
            $configuration->validator()->assert(
                $token,
                new SignedWith(new Sha256, $publicKey),
                new IssuedBy($issuer),
                new LooseValidAt(
                    $this->clock,
                    new DateInterval('PT'.max(0, (int) config('keycloak.leeway', 30)).'S'),
                ),
                new AuthorizedParty((string) config('keycloak.client_id'), $audiences),
            );
        } catch (ConstraintViolation|RequiredConstraintsViolated $exception) {
            if ($token->isExpired($this->clock->now())) {
                throw InvalidTokenException::expired();
            }

            throw InvalidTokenException::invalid($exception->getMessage());
        }

        /** @var array<string, mixed> $claims */
        $claims = $token->claims()->all();

        return $claims;
    }

    private function configuration(InMemory $verificationKey): Configuration
    {
        // Signing key tidak dipakai saat memverifikasi token. Gunakan kunci
        // verifikasi yang sama agar tidak membutuhkan key kosong.
        return Configuration::forAsymmetricSigner(
            new Sha256,
            $verificationKey,
            $verificationKey,
        );
    }
}
