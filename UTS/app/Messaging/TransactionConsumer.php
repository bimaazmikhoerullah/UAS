<?php

namespace App\Messaging;

use App\Models\Order;
use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use PhpAmqpLib\Channel\AMQPChannel;
use PhpAmqpLib\Connection\AMQPStreamConnection;
use PhpAmqpLib\Message\AMQPMessage;
use RuntimeException;
use Throwable;

class TransactionConsumer
{
    protected ?AMQPStreamConnection $connection = null;

    protected ?AMQPChannel $channel = null;

    /** @var array<string, mixed> */
    protected array $config = [];

    protected RabbitMessageLifecycle $lifecycle;

    public function __construct(RabbitPublisher $publisher)
    {
        $this->config = (array) config('rabbitmq');
        $this->lifecycle = new RabbitMessageLifecycle($publisher, $this->config);
    }

    public function run(): void
    {
        $this->connect();

        $c = $this->config;

        Log::info('Transaction Consumer mulai polling queue: '.$c['queue_transactions']);

        $pollCount = 0;

        for (; ;) {
            try {
                $pollCount++;
                if ($pollCount % 120 === 0) {
                    Log::info('Consumer still polling...', ['poll_count' => $pollCount]);
                }

                $message = $this->channel->basic_get($c['queue_transactions'], false);

                if ($message === null) {
                    usleep(500000); // 0.5 detik

                    continue;
                }

                Log::info('Consumer received message via basic_get', [
                    'delivery_tag' => $message->delivery_info['delivery_tag'] ?? 'unknown',
                    'body_length' => strlen($message->getBody()),
                ]);

                $this->processMessage($message);
            } catch (Throwable $exception) {
                Log::error('Consumer error: '.$exception->getMessage(), ['trace' => $exception->getTraceAsString()]);
                $this->reconnect();
            }
        }
    }

    protected function connect(): void
    {
        $c = $this->config;
        $this->connection = new AMQPStreamConnection(
            $c['host'],
            $c['port'],
            $c['user'],
            $c['password'],
            $c['vhost']
        );
        $this->channel = $this->connection->channel();

        // Prefetch mencegah satu consumer mengambil seluruh pesan saat processing lambat.
        $this->channel->basic_qos(0, (int) $c['prefetch_count'], false);

        (new RabbitTopology($this->channel, $c))->declareAll();
    }

    protected function reconnect(): void
    {
        try {
            if ($this->channel !== null && $this->channel->is_open()) {
                $this->channel->close();
            }
        } catch (Throwable $exception) {
            // Abaikan error saat close.
        }
        try {
            if ($this->connection !== null && $this->connection->isConnected()) {
                $this->connection->close();
            }
        } catch (Throwable $exception) {
            // Abaikan error saat close.
        }

        $this->channel = null;
        $this->connection = null;

        sleep(5);
        $this->connect();
    }

    protected function processMessage(AMQPMessage $msg): void
    {
        $deliveryTag = $msg->delivery_info['delivery_tag'] ?? 0;

        $body = json_decode($msg->getBody(), true);

        if (! is_array($body) || ! isset($body['transaction_id'])) {
            Log::warning('Pesan transaksi tidak valid, dipindahkan ke DLQ.', [
                'delivery_tag' => $deliveryTag,
                'body' => $msg->getBody(),
            ]);
            $this->moveToDeadLetterAndAck($msg, 'invalid_payload', 0);

            return;
        }

        $transactionId = $body['transaction_id'];

        // x-death dan x-retry-attempt tetap dipakai walau retry_count di database gagal ditulis.
        $existingOrder = Order::where('transaction_id', $transactionId)->first();
        $storedRetryCount = $existingOrder ? (int) $existingOrder->retry_count : 0;
        $retryCount = $this->lifecycle->retryAttempt($msg, (string) $this->config['queue_transactions'], $storedRetryCount);

        Log::info('Memproses pesan transaksi.', [
            'transaction_id' => $transactionId,
            'retry_count' => $retryCount,
            'delivery_tag' => $deliveryTag,
        ]);

        try {
            // Cek idempotency: apakah transaksi sudah diproses sebelumnya?
            $existing = Order::where('transaction_id', $transactionId)
                ->where('status', Order::STATUS_SUCCESS)
                ->first();

            if ($existing) {
                Log::info('Transaksi sudah diproses sebelumnya, melewati (idempotency).', [
                    'transaction_id' => $transactionId,
                ]);
                $msg->ack();

                return;
            }

            $order = $existingOrder;

            if (! $order) {
                // Buat order baru jika belum ada
                $order = Order::createQueued([
                    'transaction_id' => $transactionId,
                    'idempotency_key' => $body['idempotency_key'] ?? null,
                    'customer_name' => $body['customer_name'] ?? null,
                    'items' => $body['items'] ?? [],
                    'payment_method' => $body['payment_method'] ?? 'cash',
                    'cash_received' => (int) ($body['cash_received'] ?? 0),
                    'total_price' => (int) ($body['total_price'] ?? 0),
                    'discount' => (int) ($body['discount'] ?? 0),
                    'tax_amount' => (int) ($body['tax_amount'] ?? 0),
                ]);
            }

            $order->markProcessing();

            // Proses transaksi: kurangi stok produk
            DB::transaction(function () use ($order, $body) {
                foreach ($body['items'] as $item) {
                    $sku = $item['sku'] ?? null;
                    $quantity = (int) ($item['quantity'] ?? 0);

                    if (! $sku || $quantity <= 0) {
                        throw new RuntimeException('Item tidak valid: '.json_encode($item));
                    }

                    $product = Product::where('sku', $sku)->lockForUpdate()->first();

                    if (! $product) {
                        throw new RuntimeException("Produk tidak ditemukan: {$sku}");
                    }

                    if ((int) $product->stock < $quantity) {
                        throw new RuntimeException("Stok tidak cukup untuk {$sku}: tersedia ".$product->stock.", diminta {$quantity}");
                    }

                    $product->decrement('stock', $quantity);

                    // Persist item bila order dibuat di consumer (jalur
                    // ingestion sudah menulisnya saat order diterima).
                    if ($order->items()->count() === 0) {
                        $order->items()->create([
                            'team_id' => $order->team_id,
                            'product_id' => $product->id,
                            'name' => $product->name,
                            'quantity' => $quantity,
                            'price' => (int) $product->harga,
                            'subtotal' => (int) $product->harga * $quantity,
                        ]);
                    }
                }

                // Hitung total jika belum ada
                $totalPrice = (int) ($body['total_price'] ?? 0);
                if ($totalPrice <= 0) {
                    $totalPrice = 0;
                    foreach ($body['items'] as $item) {
                        $product = Product::where('sku', $item['sku'])->first();
                        if ($product) {
                            $totalPrice += (int) $product->harga * (int) ($item['quantity'] ?? 0);
                        }
                    }
                }

                $order->update([
                    'total_price' => $totalPrice,
                    'status' => Order::STATUS_SUCCESS,
                    'processed_at' => now(),
                ]);
            });

            // ACK hanya setelah DB berhasil commit
            $msg->ack();

            Log::info('Transaksi berhasil disimpan ke database dan ACK dikirim.', [
                'transaction_id' => $transactionId,
                'status' => Order::STATUS_SUCCESS,
            ]);

        } catch (Throwable $exception) {
            Log::error('Gagal memproses transaksi.', [
                'transaction_id' => $transactionId,
                'error' => $exception->getMessage(),
                'retry_count' => $retryCount,
            ]);

            $maxRetries = (int) $this->config['max_retries'];

            if ($retryCount >= $maxRetries) {
                $this->markOrderAsFailed($transactionId, $exception->getMessage(), $retryCount);
                $this->moveToDeadLetterAndAck($msg, 'max_retries_exceeded', $retryCount);

                Log::warning('Transaksi gagal setelah max retry, dipindahkan ke DLQ.', [
                    'transaction_id' => $transactionId,
                    'retry_count' => $retryCount,
                ]);

                return;
            }

            try {
                Order::where('transaction_id', $transactionId)
                    ->increment('retry_count');
            } catch (Throwable $dbException) {
                Log::warning('Tidak dapat update retry_count (DB mungkin down): '.$dbException->getMessage());
            }

            Log::warning('Transaksi gagal, akan dicoba ulang melalui retry queue.', [
                'transaction_id' => $transactionId,
                'retry_count' => $retryCount,
                'delay_ms' => $this->lifecycle->retryDelayMs($retryCount),
                'max_retries' => $maxRetries,
            ]);

            $this->scheduleRetryAndAck($msg, $retryCount);
        }
    }

    protected function markOrderAsFailed(string $transactionId, string $errorMessage, int $retryCount): void
    {
        try {
            Order::where('transaction_id', $transactionId)
                ->update([
                    'status' => Order::STATUS_FAILED,
                    'error_message' => $errorMessage,
                    'retry_count' => $retryCount,
                    'processed_at' => now(),
                ]);
        } catch (Throwable $exception) {
            Log::warning('Tidak dapat update order ke FAILED (DB mungkin down): '.$exception->getMessage());
        }
    }

    protected function scheduleRetryAndAck(AMQPMessage $msg, int $retryCount): void
    {
        try {
            $this->lifecycle->scheduleRetry($msg, $retryCount, (string) $this->config['routing_key_retry']);
            $msg->ack();
        } catch (Throwable $exception) {
            Log::error('Gagal menjadwalkan retry; pesan di-NACK tanpa requeue.', [
                'error' => $exception->getMessage(),
                'retry_count' => $retryCount,
            ]);
            $this->nackToRetry($msg);
        }
    }

    protected function moveToDeadLetterAndAck(AMQPMessage $msg, string $reason, int $retryCount): void
    {
        try {
            $this->lifecycle->moveToDeadLetter($msg, $reason, $retryCount);
            $msg->ack();
        } catch (Throwable $exception) {
            Log::error('Gagal memindahkan pesan ke DLQ; pesan di-NACK tanpa requeue.', [
                'reason' => $reason,
                'error' => $exception->getMessage(),
            ]);
            $this->nackToRetry($msg);
        }
    }

    protected function nackToRetry(AMQPMessage $msg): void
    {
        try {
            $msg->nack(false, false);
        } catch (Throwable $exception) {
            Log::error('Gagal mengirim NACK ke broker.', ['error' => $exception->getMessage()]);
        }
    }

    public function __destruct()
    {
        try {
            if ($this->channel !== null && $this->channel->is_open()) {
                $this->channel->close();
            }
        } catch (Throwable $exception) {
            // Abaikan error saat close.
        }
        try {
            if ($this->connection !== null && $this->connection->isConnected()) {
                $this->connection->close();
            }
        } catch (Throwable $exception) {
            // Abaikan error saat close.
        }
    }
}
