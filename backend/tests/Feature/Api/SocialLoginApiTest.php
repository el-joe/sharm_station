<?php

use App\Models\Setting;
use App\Models\User;
use Illuminate\Support\Facades\Crypt;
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

test('a Facebook access token issued to our app signs in with the account e-mail', function () {
    Setting::factory()->create(['key' => 'auth.facebook_app_id', 'value' => '111']);
    Setting::factory()->create(['key' => 'auth.facebook_app_secret', 'value' => Crypt::encryptString('abc123')]);
    Http::fake([
        'graph.facebook.com/debug_token*' => Http::response(['data' => ['is_valid' => true, 'app_id' => '111', 'user_id' => '42']]),
        'graph.facebook.com/me*' => Http::response(['id' => '42', 'name' => 'Marco Bianchi', 'email' => 'Marco@Example.com']),
    ]);

    $this->postJson('/api/v1/auth/social/facebook', ['token' => 'fb-token'])
        ->assertOk()->assertJsonPath('data.email', 'marco@example.com')->assertJsonStructure(['token']);

    Http::assertSent(fn ($request) => str_contains($request->url(), 'debug_token') && str_contains(urldecode($request->url()), '111|abc123'));
});

test('a Facebook token of another app, or with Facebook not configured, is rejected', function () {
    $this->postJson('/api/v1/auth/social/facebook', ['token' => 'fb-token'])->assertUnprocessable();

    Setting::factory()->create(['key' => 'auth.facebook_app_id', 'value' => '111']);
    Setting::factory()->create(['key' => 'auth.facebook_app_secret', 'value' => Crypt::encryptString('abc123')]);
    Http::fake([
        'graph.facebook.com/debug_token*' => Http::response(['data' => ['is_valid' => true, 'app_id' => '999', 'user_id' => '42']]),
        'graph.facebook.com/me*' => Http::response(['id' => '42', 'email' => 'x@example.com']),
    ]);

    $this->postJson('/api/v1/auth/social/facebook', ['token' => 'fb-token'])->assertUnprocessable();
});

test('the Facebook secret is stored encrypted, kept when left empty and never shown', function () {
    $admin = staffUser();
    $base = ['site_name' => 'Sharm Station', 'default_deposit_percent' => 30, 'hold_minutes' => 30, 'preview_commission' => 10, 'facebook_app_id' => '111'];

    $this->actingAs($admin)->put(route('admin.settings.update'), [...$base, 'facebook_app_secret' => 'abc123'])->assertSessionHasNoErrors();
    $stored = Setting::query()->where('key', 'auth.facebook_app_secret')->value('value');

    $this->actingAs($admin)->put(route('admin.settings.update'), [...$base, 'facebook_app_secret' => ''])->assertSessionHasNoErrors();

    expect($stored)->not->toBe('abc123')
        ->and(Crypt::decryptString(Setting::query()->where('key', 'auth.facebook_app_secret')->value('value')))->toBe('abc123');

    $this->actingAs($admin)->get(route('admin.settings.edit'))->assertOk()->assertSee('Facebook App ID')->assertDontSee('abc123');
    $this->getJson('/api/v1/meta')->assertJsonMissingPath('data.settings.auth\.facebook_app_secret');
});
