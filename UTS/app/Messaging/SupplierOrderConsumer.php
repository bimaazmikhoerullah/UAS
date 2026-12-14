<?php

namespace App\Messaging;

use App\Models\OrderStatus;
use Illuminate\Support\Facades\Log;
use PhpAmqpLib\Channel\AMQPChannel;
use PhpAmqpLib\Connection\AMQPStreamConnection;
use PhpAmqpLib\Message\AMQPMessage;
use Throwable;

/**
 * Consumer RabbitMQ untuk Supplier Order Gateway.
 * Menerima event StokDisesuaikan dan memproses pemesanan ulang ke supplier.
 */
class SupplierOrderConsumer
{
    protected ?AMQPStreamConnection $connection = null;

    protected ?AMQPChannel $channel = null;

    /** @var array<string, mixed> */
    protected array $config = [];

    protected RabbitMessageLifecycle $lifecycle;

    public function __construct(
        protected RabbitPublisher $publisher,
    ) {
        $this->config = (array) config('rabbitmq');
        $this->lifecycle = new RabbitMessageLifecycle($publisher, $this->config);
    }

    /**
     * Jalankan consumer secara terus-menerus (blocking).
     */
    public function run(): void
    {
        $c = $this->config;

        for (; ;) {
            try {
                $this->connect();

                $this->channel->basic_consume(
                    $c['queue_supplier'],
                    '',
                    false,
                    false,
                    false,
                    false,
                    function (AMQPMessage $msg): void {
                        $this->processMessage($msg);
                    }
                );

                Log::info('Supplier Order Gateway mendengarkan event stok.', [
                    'exchange' => $c['exchange'],
                    'queue' => $c['queue_supplier'],
                    'routing_key' => $c['routing_key_stock'],
                ]);

                while ($this->channel->is_consuming()) {
                    $this->channel->wait();
                }
            } catch (Throwable $exception) {
                Log::error('Supplier Order Gateway: koneksi broker bermasalah.', [
                    'error' => $exception->getMessage(),
                ]);
                $this->closeConnection();
                sleep(5);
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

        $this->channel->basic_qos(0, (int) $c['prefetch_count'], false);

        (new RabbitTopology($this->channel, $c))->declareAll();
    }

    /**
     * Proses pesan yang diterima dari RabbitMQ.
     */
    protected function processMessage(AMQPMessage $msg): void
    {
        $deliveryTag = $msg->delivery_info['delivery_tag'] ?? 0;

        try {
            $data = json_decode($msg->getBody(), true);

            if (! is_array($data) || ! isset($data['sku'])) {
                Log::warning('Supplier Order Gateway: pesan tidak valid, dipindahkan ke DLQ.', [
                    'delivery_tag' => $deliveryTag,
                    'body' => $msg->getBody(),
                ]);
                $this->moveToDeadLetterAndAck($msg, 'invalid_payload', 0);

                return;
            }

            Log::info('Supplier Order Gateway menerima event stok.', [
                'sku' => $data['sku'],
                'perubahan' => $data['perubahan'] ?? 0,
                'alasan' => $data['alasan'] ?? 'tidak_diketahui',
            ]);

            // Hanya proses jika alasan menunjukkan kebutuhan restock
            $alasan = $data['alasan'] ?? '';
            if (! in_array($alasan, ['restok', 'minimum_stock', 'stok_minimum', 'penjumlahan'])) {
                $msg->ack();

                return;
            }

            // Buat pemesanan ulang ke supplier
            $quantity = (int) abs($data['perubahan'] ?? 0);
            if ($quantity <= 0) {
                $msg->ack();

                return;
            }

            $order = OrderStatus::buatPemesananUlang(
                sku: $data['sku'],
                quantity: $quantity,
                supplier: $data['supplier'] ?? null,
            );

            // Tandai sudah dikirim ke supplier (dalam implementasi nyata, kirim ke API supplier)
            $order->tandaiDikirim();

            Log::info('Supplier Order Gateway: pemesanan ulang dibuat.', [
                'order_id' => $order->order_id,
                'sku' => $data['sku'],
                'quantity' => $quantity,
            ]);

            $msg->ack();
        } catch (Throwable $exception) {
            Log::error('Supplier Order Gateway: gagal memproses pesan.', [
                'error' => $exception->getMessage(),
                'body' => $msg->getBody(),
            ]);

            $retryCount = $this->lifecycle->retryAttempt($msg, (string) $this->config['queue_supplier']);

            if ($retryCount >= (int) $this->config['max_retries']) {
                $this->moveToDeadLetterAndAck($msg, 'max_retries_exceeded', $retryCount);

                return;
            }

            $this->scheduleRetryAndAck($msg, $retryCount);
        }
    }

    protected function scheduleRetryAndAck(AMQPMessage $msg, int $retryCount): void
    {
        try {
            $this->lifecycle->scheduleRetry($msg, $retryCount, (string) $this->config['routing_key_stock_retry']);
            $msg->ack();
        } catch (Throwable $exception) {
            Log::error('Supplier Order Gateway: gagal menjadwalkan retry, pesan di-NACK tanpa requeue.', [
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
            Log::error('Supplier Order Gateway: gagal memindahkan pesan ke DLQ, pesan di-NACK tanpa requeue.', [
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
            Log::error('Supplier Order Gateway: gagal mengirim NACK ke broker.', ['error' => $exception->getMessage()]);
        }
    }

    protected function closeConnection(): void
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
    }

    public function __destruct()
    {
        $this->closeConnection();
    }
}
