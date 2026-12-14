<?php

namespace App\Exceptions\Auth;

use RuntimeException;

class InvalidTokenException extends RuntimeException
{
    public function __construct(
        public readonly string $reason,
        string $message = '',
    ) {
        parent::__construct($message !== '' ? $message : $reason);
    }

    public static function missing(): self
    {
        return new self('missing_token', 'Token akses tidak ditemukan.');
    }

    public static function malformed(): self
    {
        return new self('malformed_token', 'Format token akses tidak valid.');
    }

    public static function expired(): self
    {
        return new self('expired_token', 'Token akses sudah kedaluwarsa.');
    }

    public static function invalid(string $detail = ''): self
    {
        return new self('invalid_token', $detail !== '' ? $detail : 'Token akses tidak valid.');
    }

    public static function jwksUnavailable(): self
    {
        return new self('jwks_unavailable', 'Kunci publik Keycloak tidak dapat diambil.');
    }

    public static function unknownKey(): self
    {
        return new self('unknown_key', 'Kunci penandatangan token tidak dikenal.');
    }

    public static function userNotFound(): self
    {
        return new self('user_not_found', 'User Keycloak tidak terdaftar di aplikasi.');
    }
}
