<?php

namespace App\Services;

use App\Exceptions\DomainValidationException;
use App\Repositories\Contracts\SettingRepositoryInterface;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
use Throwable;

/**
 * Verifies a "Sign in with Google / Apple" ID token (RS256 JWT) against the provider's public keys
 * and the client ID set in admin Settings. A provider without a client ID is disabled.
 */
class SocialTokenVerifier
{
    public const PROVIDERS = [
        'google' => ['setting' => 'auth.google_client_id', 'jwks' => 'https://www.googleapis.com/oauth2/v3/certs', 'issuers' => ['https://accounts.google.com', 'accounts.google.com']],
        'apple' => ['setting' => 'auth.apple_client_id', 'jwks' => 'https://appleid.apple.com/auth/keys', 'issuers' => ['https://appleid.apple.com']],
    ];

    public function __construct(private readonly SettingRepositoryInterface $settings) {}

    /**
     * @return array{email: string, name: ?string}
     *
     * @throws DomainValidationException
     */
    public function verify(string $provider, string $token): array
    {
        if ($provider === 'facebook') {
            return $this->verifyFacebook($token);
        }

        $config = self::PROVIDERS[$provider] ?? null;
        $clientId = $config ? (string) $this->settings->get($config['setting']) : '';

        if ($clientId === '') {
            throw $this->fail('This sign-in method is not available.');
        }

        $parts = explode('.', $token);
        $header = count($parts) === 3 ? json_decode($this->b64($parts[0]), true) : null;
        $claims = is_array($header) ? json_decode($this->b64($parts[1]), true) : null;

        if (! is_array($claims) || ($header['alg'] ?? null) !== 'RS256') {
            throw $this->fail();
        }

        $key = collect($this->keys($config['jwks']))->firstWhere('kid', $header['kid'] ?? null);
        $pem = isset($key['n'], $key['e']) ? $this->pem($this->b64($key['n']), $this->b64($key['e'])) : null;

        if ($pem === null || openssl_verify("{$parts[0]}.{$parts[1]}", $this->b64($parts[2]), $pem, OPENSSL_ALGO_SHA256) !== 1) {
            throw $this->fail();
        }

        $verified = in_array($claims['email_verified'] ?? false, [true, 'true'], true);

        if (! in_array($claims['iss'] ?? null, $config['issuers'], true) || ($claims['aud'] ?? null) !== $clientId
            || (int) ($claims['exp'] ?? 0) < time() || ! filter_var($claims['email'] ?? null, FILTER_VALIDATE_EMAIL) || ! $verified) {
            throw $this->fail();
        }

        return ['email' => strtolower($claims['email']), 'name' => $claims['name'] ?? null];
    }

    /**
     * Facebook gives an access token, not an ID token: check it was issued to our app (debug_token with the app token),
     * then read the user's e-mail from the Graph API. Disabled until the app ID and secret are set in Settings.
     *
     * @return array{email: string, name: ?string}
     *
     * @throws DomainValidationException
     */
    private function verifyFacebook(string $token): array
    {
        $appId = (string) $this->settings->get('auth.facebook_app_id');
        $encrypted = (string) $this->settings->get('auth.facebook_app_secret');

        if ($appId === '' || $encrypted === '') {
            throw $this->fail('This sign-in method is not available.');
        }

        try {
            $secret = Crypt::decryptString($encrypted);
            $debug = Http::timeout(5)->get('https://graph.facebook.com/debug_token', ['input_token' => $token, 'access_token' => "{$appId}|{$secret}"])->throw()->json('data');
            $me = Http::timeout(5)->get('https://graph.facebook.com/me', ['fields' => 'id,name,email', 'access_token' => $token])->throw()->json();
        } catch (Throwable) {
            throw $this->fail();
        }

        if (! ($debug['is_valid'] ?? false) || (string) ($debug['app_id'] ?? '') !== $appId || (string) ($debug['user_id'] ?? '') !== (string) ($me['id'] ?? '-')) {
            throw $this->fail();
        }

        if (! filter_var($me['email'] ?? null, FILTER_VALIDATE_EMAIL)) {
            throw $this->fail('Your Facebook account has no e-mail address we can use. Sign up with e-mail instead.');
        }

        return ['email' => strtolower($me['email']), 'name' => $me['name'] ?? null];
    }

    /**
     * @return list<array<string, string>>
     */
    private function keys(string $url): array
    {
        return Cache::remember('social-jwks:'.md5($url), 3600, function () use ($url): array {
            try {
                return Http::timeout(5)->get($url)->throw()->json('keys') ?? [];
            } catch (Throwable) {
                throw $this->fail('The sign-in provider could not be reached. Try again.');
            }
        });
    }

    private function b64(string $value): string
    {
        return (string) base64_decode(strtr($value, '-_', '+/').str_repeat('=', (4 - strlen($value) % 4) % 4));
    }

    /**
     * RSA modulus + exponent => SubjectPublicKeyInfo PEM (DER by hand: no JWT library installed).
     */
    private function pem(string $n, string $e): string
    {
        $len = fn (string $bytes): string => strlen($bytes) < 128 ? chr(strlen($bytes)) : (strlen($bytes) < 256 ? "\x81".chr(strlen($bytes)) : "\x82".pack('n', strlen($bytes)));
        $int = fn (string $bytes): string => "\x02".$len($bytes = ord($bytes[0]) > 0x7F ? "\0".$bytes : $bytes).$bytes;
        $rsa = $int($n).$int($e);
        $rsa = "\x30".$len($rsa).$rsa;
        $bits = "\x03".$len("\0".$rsa)."\0".$rsa;
        $body = hex2bin('300d06092a864886f70d0101010500').$bits;

        return "-----BEGIN PUBLIC KEY-----\n".chunk_split(base64_encode("\x30".$len($body).$body), 64)."-----END PUBLIC KEY-----\n";
    }

    private function fail(string $message = 'The sign-in could not be verified. Try again.'): DomainValidationException
    {
        return DomainValidationException::withErrors(['token' => [$message]]);
    }
}
