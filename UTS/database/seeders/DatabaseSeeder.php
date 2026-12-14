<?php

namespace Database\Seeders;

use App\Enums\MembershipStatus;
use App\Enums\TeamRole;
use App\Models\Category;
use App\Models\Product;
use App\Models\Team;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // Default Admin User
        $admin = User::firstOrCreate(
            ['email' => 'admin@warungpakhendy.test'],
            [
                'name' => 'admin',
                'password' => bcrypt('admin'),
            ]
        );

        // Workspace default yang memiliki seluruh data legacy.
        $team = Team::firstOrCreate(
            ['slug' => 'warung-default'],
            [
                'name' => 'Warung Default',
                'is_personal' => false,
            ]
        );

        $membership = $team->memberships()->firstOrCreate(
            ['user_id' => $admin->getKey()],
            [
                'role' => TeamRole::Owner,
                'status' => MembershipStatus::Active,
            ]
        );

        if ($membership->status !== MembershipStatus::Active || $membership->role !== TeamRole::Owner) {
            $membership->update([
                'role' => TeamRole::Owner,
                'status' => MembershipStatus::Active,
            ]);
        }

        if (! $admin->isCurrentTeam($team)) {
            $admin->switchTeam($team);
        }

        // Akun Kasir Demo (tergabung di workspace yang sama dengan Owner)
        $kasir = User::firstOrCreate(
            ['email' => 'kasir@warungpakhendy.test'],
            [
                'name' => 'Kasir Warung',
                'password' => bcrypt('kasir123'),
                'email_verified_at' => now(),
            ]
        );

        $kasirMembership = $team->memberships()->firstOrCreate(
            ['user_id' => $kasir->getKey()],
            [
                'role' => TeamRole::Cashier,
                'status' => MembershipStatus::Active,
            ]
        );

        if ($kasirMembership->status !== MembershipStatus::Active || $kasirMembership->role !== TeamRole::Cashier) {
            $kasirMembership->update([
                'role' => TeamRole::Cashier,
                'status' => MembershipStatus::Active,
            ]);
        }

        if (! $kasir->isCurrentTeam($team)) {
            $kasir->switchTeam($team);
        }

        // Kategori Produk Warung
        $categoryMap = [];
        foreach ([
            ['name' => 'Sembako', 'slug' => 'sembako'],
            ['name' => 'Makanan', 'slug' => 'makanan'],
            ['name' => 'Minuman', 'slug' => 'minuman'],
            ['name' => 'Bumbu', 'slug' => 'bumbu'],
            ['name' => 'Rumah Tangga', 'slug' => 'rumah-tangga'],
            ['name' => 'Rokok', 'slug' => 'rokok'],
        ] as $cat) {
            $model = Category::firstOrCreate(
                ['team_id' => $team->getKey(), 'slug' => $cat['slug']],
                ['name' => $cat['name']]
            );
            $categoryMap[$cat['name']] = $model->getKey();
        }

        // Satuan Produk
        $unitMap = [];
        foreach ([
            ['name' => 'Pcs', 'symbol' => 'pcs'],
            ['name' => 'Kilogram', 'symbol' => 'kg'],
            ['name' => 'Liter', 'symbol' => 'liter'],
            ['name' => 'Botol', 'symbol' => 'botol'],
            ['name' => 'Bungkus', 'symbol' => 'bks'],
        ] as $unit) {
            $model = Unit::firstOrCreate(
                ['team_id' => $team->getKey(), 'symbol' => $unit['symbol']],
                ['name' => $unit['name']]
            );
            $unitMap[$unit['symbol']] = $model->getKey();
        }

        // Produk Awal Warung Pak Hendy
        $products = [
            [
                'sku' => 'MYK-001',
                'name' => 'Minyak Goreng Bimoli 1L',
                'category' => 'Sembako',
                'unit' => 'liter',
                'harga' => 20000,
                'cost' => 17500,
                'stock' => 25,
                'minimum_stock' => 5,
                'description' => 'Minyak goreng kelapa sawit kemasan pouch 1 liter.',
            ],
            [
                'sku' => 'BRS-001',
                'name' => 'Beras Pandan Wangi 5kg',
                'category' => 'Sembako',
                'unit' => 'kg',
                'harga' => 75000,
                'cost' => 68000,
                'stock' => 15,
                'minimum_stock' => 3,
                'description' => 'Beras pulen wangi kemasan karung 5 kg.',
            ],
            [
                'sku' => 'GLA-001',
                'name' => 'Gula Pasir Gulaku 1kg',
                'category' => 'Sembako',
                'unit' => 'kg',
                'harga' => 18000,
                'cost' => 15500,
                'stock' => 30,
                'minimum_stock' => 5,
                'description' => 'Gula tebu putih bersih kemasan 1 kg.',
            ],
            [
                'sku' => 'MIE-001',
                'name' => 'Indomie Goreng Spesial',
                'category' => 'Makanan',
                'unit' => 'bks',
                'harga' => 3500,
                'cost' => 2900,
                'stock' => 100,
                'minimum_stock' => 20,
                'description' => 'Mi instan goreng rasa original 85g.',
            ],
            [
                'sku' => 'TLR-001',
                'name' => 'Telur Ayam Negeri 1kg',
                'category' => 'Sembako',
                'unit' => 'kg',
                'harga' => 28000,
                'cost' => 25000,
                'stock' => 20,
                'minimum_stock' => 5,
                'description' => 'Telur ayam ras segar per kilogram.',
            ],
            [
                'sku' => 'TPO-001',
                'name' => 'Tepung Terigu Segitiga Biru 1kg',
                'category' => 'Sembako',
                'unit' => 'kg',
                'harga' => 14000,
                'cost' => 12000,
                'stock' => 18,
                'minimum_stock' => 4,
                'description' => 'Tepung terigu serbaguna protein sedang.',
            ],
            [
                'sku' => 'KCP-001',
                'name' => 'Kecap Manis Bango 520ml',
                'category' => 'Bumbu',
                'unit' => 'botol',
                'harga' => 22000,
                'cost' => 19000,
                'stock' => 12,
                'minimum_stock' => 3,
                'description' => 'Kecap manis kedelai hitam kemasan refill 520ml.',
            ],
            [
                'sku' => 'MNM-001',
                'name' => 'Aqua Air Mineral 600ml',
                'category' => 'Minuman',
                'unit' => 'botol',
                'harga' => 4000,
                'cost' => 2800,
                'stock' => 48,
                'minimum_stock' => 12,
                'description' => 'Air mineral kemasan botol sedang 600ml.',
            ],
            [
                'sku' => 'MNM-002',
                'name' => 'Teh Pucuk Harum 350ml',
                'category' => 'Minuman',
                'unit' => 'botol',
                'harga' => 4500,
                'cost' => 3300,
                'stock' => 36,
                'minimum_stock' => 10,
                'description' => 'Minuman teh melati siap minum.',
            ],
            [
                'sku' => 'BMB-001',
                'name' => 'Royco Kaldu Ayam 100g',
                'category' => 'Bumbu',
                'unit' => 'bks',
                'harga' => 5500,
                'cost' => 4500,
                'stock' => 24,
                'minimum_stock' => 6,
                'description' => 'Bumbu penyedap rasa ayam.',
            ],
            [
                'sku' => 'RMT-001',
                'name' => 'Sabun Cuci Piring Sunlight 650ml',
                'category' => 'Rumah Tangga',
                'unit' => 'pcs',
                'harga' => 16500,
                'cost' => 14000,
                'stock' => 16,
                'minimum_stock' => 4,
                'description' => 'Cairan pencuci piring ekstrak jeruk nipis.',
            ],
            [
                'sku' => 'RKK-001',
                'name' => 'Gudang Garam Surya 16',
                'category' => 'Rokok',
                'unit' => 'bks',
                'harga' => 35000,
                'cost' => 32500,
                'stock' => 20,
                'minimum_stock' => 5,
                'description' => 'Rokok kretek filter isi 16 batang.',
            ],
        ];

        foreach ($products as $item) {
            Product::updateOrCreate(
                ['team_id' => $team->getKey(), 'sku' => $item['sku']],
                [
                    'name' => $item['name'],
                    'category_id' => $categoryMap[$item['category']] ?? null,
                    'unit_id' => $unitMap[$item['unit']] ?? null,
                    'harga' => $item['harga'],
                    'cost' => $item['cost'],
                    'stock' => $item['stock'],
                    'minimum_stock' => $item['minimum_stock'],
                    'description' => $item['description'],
                ]
            );
        }
    }
}
