<?php

namespace Tests\Feature;

use App\Jobs\ProcessOutboxMessage;
use App\Models\Outbox;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use RuntimeException;
use Tests\TestCase;

class OutboxTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        $this->actingAs($this->user, 'api');
    }

    private function produkContoh(int $stok = 10): Product
    {
        return Product::create([
            'team_id' => $this->user->current_team_id,
            'sku' => 'MYK-001',
            'name' => 'Minyak Goreng Sawit 1L',
            'harga' => 14000,
            'stock' => $stok,
        ]);
    }

    private function jual(int $jumlah)
    {
        return $this->postJson('/api/v1/produk/MYK-001/penyesuaian-stok', [
            'perubahan' => -$jumlah,
            'alasan' => 'penjualan',
        ]);
    }

    // --- Bagian 1: pencatatan ke outbox -------------------------------------

    public function test_penjualan_mencatat_satu_pesan_tertunda_di_outbox(): void
    {
        $this->produkContoh(stok: 10);

        $this->jual(3)->assertOk();

        $this->assertSame(1, Outbox::count());
        $pesan = Outbox::first();
        $this->assertSame('stok.penjualan', $pesan->routing_key);
        $this->assertSame('StokDisesuaikan', $pesan->jenis);
        $this->assertSame(7, $pesan->payload['stok_sesudah']);
        $this->assertNull($pesan->dikirim_pada);
    }

    public function test_restok_mencatat_event_dengan_routing_key_stok_restok(): void
    {
        $this->produkContoh(stok: 10);

        $response = $this->postJson('/api/v1/produk/MYK-001/penyesuaian-stok', [
            'perubahan' => 5,
            'alasan' => 'restok',
        ]);
        $response->assertOk();

        $this->assertSame(1, Outbox::count());
        $pesan = Outbox::first();
        $this->assertSame('stok.restok', $pesan->routing_key);
        $this->assertSame('StokDisesuaikan', $pesan->jenis);
        $this->assertSame(15, $pesan->payload['stok_sesudah']);
        $this->assertSame('restok', $pesan->payload['alasan']);
    }

    public function test_penjualan_yang_ditolak_tidak_mencatat_apa_pun(): void
    {
        $this->produkContoh(stok: 3);

        $this->jual(5)->assertStatus(409);

        $this->assertSame(0, Outbox::count());
    }

    public function test_bila_outbox_gagal_disimpan_stok_ikut_dibatalkan(): void
    {
        $this->produkContoh(stok: 10);
        Outbox::creating(fn () => throw new RuntimeException('disk penuh'));

        $this->jual(3)->assertStatus(500);

        $this->assertSame(10, Product::first()->stock); // rollback: tidak ada perubahan setengah jadi
    }

    public function test_perintah_outbox_process_mengantrekan_job(): void
    {
        $this->produkContoh(stok: 10);

        $this->jual(2)->assertOk();

        Queue::fake();

        $this->artisan('outbox:process')->assertSuccessful();

        $outbox = Outbox::firstOrFail();

        Queue::assertPushed(
            ProcessOutboxMessage::class,
            fn (ProcessOutboxMessage $job): bool => $job->outboxId === $outbox->getKey(),
        );
        $this->assertNull($outbox->dikirim_pada);
    }
}
