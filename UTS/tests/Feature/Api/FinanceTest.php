<?php

use App\Enums\MembershipStatus;
use App\Enums\TeamRole;
use App\Models\ChartOfAccount;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

function createTeamAdmin(): array
{
    $team = Team::factory()->create();
    $user = User::factory()->create();
    $team->members()->attach($user, [
        'role' => TeamRole::Admin->value,
        'status' => MembershipStatus::Active->value,
    ]);
    $user->switchTeam($team);

    return [$team, $user];
}

test('it can create and list chart of accounts', function () {
    [$team, $user] = createTeamAdmin();

    $response = $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->postJson('/api/v1/finance/coa', [
            'code' => '1100',
            'name' => 'Kas Tunai',
            'type' => 'asset',
        ]);

    $response->assertStatus(201)
        ->assertJsonFragment([
            'code' => '1100',
            'name' => 'Kas Tunai',
            'type' => 'asset',
        ]);

    $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->getJson('/api/v1/finance/coa')
        ->assertStatus(200)
        ->assertJsonFragment([
            'code' => '1100',
            'name' => 'Kas Tunai',
        ]);
});

test('it can create balanced journal entry', function () {
    [$team, $user] = createTeamAdmin();

    $asset = ChartOfAccount::create([
        'team_id' => $team->id,
        'code' => '1100',
        'name' => 'Kas',
        'type' => 'asset',
    ]);

    $revenue = ChartOfAccount::create([
        'team_id' => $team->id,
        'code' => '4100',
        'name' => 'Pendapatan Penjualan',
        'type' => 'revenue',
    ]);

    $journalData = [
        'transaction_number' => 'TRX-FIN-001',
        'date' => now()->toDateString(),
        'description' => 'Penjualan tunai',
        'lines' => [
            [
                'account_id' => $asset->id,
                'debit' => 100000,
                'credit' => 0,
            ],
            [
                'account_id' => $revenue->id,
                'debit' => 0,
                'credit' => 100000,
            ],
        ],
    ];

    $response = $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->postJson('/api/v1/finance/journals', $journalData);

    $response->assertStatus(201)
        ->assertJsonFragment([
            'transaction_number' => 'TRX-FIN-001',
        ]);
});

test('it rejects unbalanced journal entry', function () {
    [$team, $user] = createTeamAdmin();

    $asset = ChartOfAccount::create([
        'team_id' => $team->id,
        'code' => '1100',
        'name' => 'Kas',
        'type' => 'asset',
    ]);

    $revenue = ChartOfAccount::create([
        'team_id' => $team->id,
        'code' => '4100',
        'name' => 'Pendapatan Penjualan',
        'type' => 'revenue',
    ]);

    $journalData = [
        'transaction_number' => 'TRX-FIN-002',
        'date' => now()->toDateString(),
        'description' => 'Jurnal tidak seimbang',
        'lines' => [
            [
                'account_id' => $asset->id,
                'debit' => 100000,
                'credit' => 0,
            ],
            [
                'account_id' => $revenue->id,
                'debit' => 0,
                'credit' => 50000,
            ],
        ],
    ];

    $response = $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->postJson('/api/v1/finance/journals', $journalData);

    $response->assertStatus(422)
        ->assertHeader('Content-Type', 'application/problem+json');
});

test('it can generate profit loss and balance sheet', function () {
    [$team, $user] = createTeamAdmin();

    $asset = ChartOfAccount::create([
        'team_id' => $team->id,
        'code' => '1100',
        'name' => 'Kas',
        'type' => 'asset',
    ]);

    $revenue = ChartOfAccount::create([
        'team_id' => $team->id,
        'code' => '4100',
        'name' => 'Pendapatan',
        'type' => 'revenue',
    ]);

    $expense = ChartOfAccount::create([
        'team_id' => $team->id,
        'code' => '5100',
        'name' => 'Beban Operasional',
        'type' => 'expense',
    ]);

    $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->postJson('/api/v1/finance/journals', [
            'transaction_number' => 'J-001',
            'date' => now()->toDateString(),
            'lines' => [
                ['account_id' => $asset->id, 'debit' => 500000, 'credit' => 0],
                ['account_id' => $revenue->id, 'debit' => 0, 'credit' => 500000],
            ],
        ])->assertStatus(201);

    $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->postJson('/api/v1/finance/journals', [
            'transaction_number' => 'J-002',
            'date' => now()->toDateString(),
            'lines' => [
                ['account_id' => $expense->id, 'debit' => 100000, 'credit' => 0],
                ['account_id' => $asset->id, 'debit' => 0, 'credit' => 100000],
            ],
        ])->assertStatus(201);

    $plResponse = $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->getJson('/api/v1/finance/reports/profit-loss');

    $plResponse->assertStatus(200)
        ->assertJsonFragment([
            'total_revenue' => 500000,
            'total_expense' => 100000,
            'net_profit' => 400000,
        ]);

    $bsResponse = $this->actingAs($user, 'api')
        ->withHeader('X-Team-Id', (string) $team->id)
        ->getJson('/api/v1/finance/reports/balance-sheet');

    $bsResponse->assertStatus(200)
        ->assertJsonFragment([
            'total_assets' => 400000,
        ]);
});
