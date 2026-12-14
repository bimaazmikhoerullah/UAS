<?php

namespace App\Support\Keycloak;

use InvalidArgumentException;

/**
 * Mengubah JWK RSA (n, e) dari endpoint JWKS Keycloak menjadi PEM public key.
 */
final class RsaJwk
{
    /**
     * @param  array<string, mixed>  $jwk
     */
    public static function toPem(array $jwk): string
    {
        if (($jwk['kty'] ?? null) !== 'RSA') {
            throw new InvalidArgumentException('JWK bukan kunci RSA.');
        }

        $modulus = self::base64UrlDecode((string) ($jwk['n'] ?? ''));
        $exponent = self::base64UrlDecode((string) ($jwk['e'] ?? ''));

        if ($modulus === '' || $exponent === '') {
            throw new InvalidArgumentException('JWK RSA tidak memiliki modulus/eksponen.');
        }

        $rsaPublicKey = self::sequence(
            self::integer($modulus).self::integer($exponent),
        );

        // AlgorithmIdentifier: rsaEncryption (1.2.840.113549.1.1.1) + NULL
        $algorithmIdentifier = self::sequence(
            hex2bin('06092a864886f70d010101').hex2bin('0500'),
        );

        $subjectPublicKeyInfo = self::sequence(
            $algorithmIdentifier.self::bitString($rsaPublicKey),
        );

        return "-----BEGIN PUBLIC KEY-----\n"
            .chunk_split(base64_encode($subjectPublicKeyInfo), 64, "\n")
            ."-----END PUBLIC KEY-----\n";
    }

    private static function integer(string $value): string
    {
        // Pastikan bilangan positif dengan menambahkan 0x00 jika bit tertinggi 1.
        if ((ord($value[0]) & 0x80) !== 0) {
            $value = "\x00".$value;
        }

        return "\x02".self::length(strlen($value)).$value;
    }

    private static function sequence(string $value): string
    {
        return "\x30".self::length(strlen($value)).$value;
    }

    private static function bitString(string $value): string
    {
        return "\x03".self::length(strlen($value) + 1)."\x00".$value;
    }

    private static function length(int $length): string
    {
        if ($length < 128) {
            return chr($length & 0xFF);
        }

        $encoded = ltrim(pack('N', $length), "\x00");

        return chr((0x80 | strlen($encoded)) & 0xFF).$encoded;
    }

    private static function base64UrlDecode(string $value): string
    {
        if ($value === '') {
            return '';
        }

        $remainder = strlen($value) % 4;

        if ($remainder > 0) {
            $value .= str_repeat('=', 4 - $remainder);
        }

        $decoded = base64_decode(strtr($value, '-_', '+/'), true);

        return $decoded === false ? '' : $decoded;
    }
}
