<?php

use App\Models\Setting;
use App\Models\User;
use Illuminate\Support\Facades\Http;

/**
 * Signs an ID token with a fresh RSA key and fakes the provider's JWKS endpoint with its public half.
 *
 * @param  array<string, mixed>  $claims
 */
function socialToken(array $claims, string $jwksUrl = 'https://www.googleapis.com/oauth2/v3/certs'): string
{
    $key = openssl_pkey_new(['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA]);
    $rsa = openssl_pkey_get_details($key)['rsa'];
    $b64 = fn (string $value): string => rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    Http::fake([$jwksUrl => Http::response(['keys' => [['kid' => 'k1', 'kty' => 'RSA', 'n' => $b64($rsa['n']), 'e' => $b64($rsa['e'])]]])]);

    $input = $b64(json_encode(['alg' => 'RS256', 'kid' => 'k1'])).'.'.$b64(json_encode($claims));
    openssl_sign($input, $signature, $key, OPENSSL_ALGO_SHA256);

    return $input.'.'.$b64($signature);
}

function googleClaims(array $overrides = []): array
{
    return [...['iss' => 'https://accounts.google.com', 'aud' => 'client-1.apps.googleusercontent.com', 'exp' => time() + 600,
        'email' => 'Giulia@Example.com', 'email_verified' => true, 'name' => 'Giulia Rossi'], ...$overrides];
}

beforeEach(fn () => Setting::factory()->create(['key' => 'auth.google_client_id', 'value' => 'client-1.apps.googleusercontent.com']));

test('a valid Google token creates a customer and returns a token', function () {
    $this->postJson('/api/v1/auth/social/google', ['token' => socialToken(googleClaims())])
        ->assertOk()
        ->assertJsonPath('data.email', 'giulia@example.com')
        ->assertJsonPath('data.name', 'Giulia Rossi')
        ->assertJsonPath('data.role', 'customer')
        ->assertJsonStructure(['token']);
});

test('a valid Apple token signs in the existing account with that email', function () {
    Setting::factory()->create(['key' => 'auth.apple_client_id', 'value' => 'com.example.web']);
    $user = User::factory()->create(['email' => 'giulia@example.com']);
    $token = socialToken(['iss' => 'https://appleid.apple.com', 'aud' => 'com.example.web', 'exp' => time() + 600, 'email' => 'giulia@example.com', 'email_verified' => 'true'], 'https://appleid.apple.com/auth/keys');

    $this->postJson('/api/v1/auth/social/apple', ['token' => $token])->assertOk()->assertJsonPath('data.id', $user->id);
    expect(User::count())->toBe(1);
});

test('tokens with the wrong audience, an unverified email, expired or tampered are rejected', function (array $overrides, bool $tamper) {
    $token = socialToken(googleClaims($overrides));
    if ($tamper) {
        [$header, , $signature] = explode('.', $token);
        $token = $header.'.'.rtrim(strtr(base64_encode(json_encode(googleClaims(['email' => 'boss@example.com']))), '+/', '-_'), '=').'.'.$signature;
    }

    $this->postJson('/api/v1/auth/social/google', ['token' => $token])->assertUnprocessable()->assertJsonValidationErrors('token');
    expect(User::count())->toBe(0);
})->with([
    'wrong audience' => [['aud' => 'someone-else'], false],
    'unverified email' => [['email_verified' => false], false],
    'expired' => [['exp' => time() - 10], false],
    'tampered payload' => [[], true],
]);

test('a provider without a client ID in settings is disabled', function () {
    $this->postJson('/api/v1/auth/social/apple', ['token' => 'a.b.c'])->assertUnprocessable()->assertJsonPath('errors.token.0', 'This sign-in method is not available.');
});

test('a deactivated account cannot sign in socially', function () {
    User::factory()->create(['email' => 'giulia@example.com', 'is_active' => false]);

    $this->postJson('/api/v1/auth/social/google', ['token' => socialToken(googleClaims())])->assertUnprocessable()->assertJsonValidationErrors('email');
});
