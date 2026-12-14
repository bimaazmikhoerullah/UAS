<?php

namespace App\Messaging;

use Illuminate\Support\Facades\Log;
use PhpAmqpLib\Channel\AMQPChannel;
use PhpAmqpLib\Exception\AMQPProtocolChannelException;
use Throwable;

/**
 * Deklarasi topologi RabbitMQ yang dipakai bersama oleh publisher dan seluruh consumer.
 *
 * Argumen x-dead-letter-* harus dideklarasikan di sisi queue; policy broker tidak dijamin ada.
 */
class RabbitTopology
{
    /**
     * @param  array<string, mixed>  $config
     */
    public function __construct(
        protected AMQPChannel $channel,
        protected array $config,
    ) {}

    public function declareAll(): void
    {
        $this->declareExchanges();
        $this->declareTransactionQueues();
        $this->declareSupplierQueues();
    }

    public function declareExchanges(): void
    {
        $this->channel->exchange_declare(
            $this->config['exchange'],
            $this->config['exchange_type'],
            false,
            true,
            false
        );

        $this->channel->exchange_declare(
            $this->config['exchange_dlx'],
            'direct',
            false,
            true,
            false
        );
    }

    public function declareTransactionQueues(): void
    {
        $c = $this->config;

        // NACK tanpa requeue masuk DLX dan diarahkan ke retry queue, bukan dibuang.
        $this->declareQueue($c['queue_transactions'], [
            'x-dead-letter-exchange' => ['S', $c['exchange_dlx']],
            'x-dead-letter-routing-key' => ['S', $c['routing_key_retry']],
        ]);

        // TTL queue menjadi batas atas; expiry per pesan mengatur backoff yang lebih pendek.
        $this->declareQueue($c['queue_retry'], [
            'x-message-ttl' => ['I', (int) $c['max_retry_delay_ms']],
            'x-dead-letter-exchange' => ['S', $c['exchange']],
            'x-dead-letter-routing-key' => ['S', $c['routing_key_transaction']],
        ]);

        $this->declareQueue($c['queue_dlq'], []);

        $this->channel->queue_bind($c['queue_transactions'], $c['exchange'], $c['routing_key_transaction']);
        $this->channel->queue_bind($c['queue_retry'], $c['exchange_dlx'], $c['routing_key_retry']);
        $this->channel->queue_bind($c['queue_dlq'], $c['exchange_dlx'], $c['routing_key_dlq']);
    }

    public function declareSupplierQueues(): void
    {
        $c = $this->config;

        $this->declareQueue($c['queue_supplier'], [
            'x-dead-letter-exchange' => ['S', $c['exchange_dlx']],
            'x-dead-letter-routing-key' => ['S', $c['routing_key_stock_retry']],
        ]);

        // Tanpa x-dead-letter-routing-key, routing key asli (stok.*) dipakai saat pesan kembali.
        $this->declareQueue($c['queue_supplier_retry'], [
            'x-message-ttl' => ['I', (int) $c['max_retry_delay_ms']],
            'x-dead-letter-exchange' => ['S', $c['exchange']],
        ]);

        $this->channel->queue_bind($c['queue_supplier'], $c['exchange'], $c['routing_key_stock']);
        $this->channel->queue_bind($c['queue_supplier_retry'], $c['exchange_dlx'], $c['routing_key_stock_retry']);
    }

    /**
     * @param  array<string, array{0: string, 1: mixed}>  $arguments
     */
    protected function declareQueue(string $queue, array $arguments): void
    {
        try {
            $this->channel->queue_declare($queue, false, true, false, false, false, $arguments);
        } catch (Throwable $exception) {
            if (! $exception instanceof AMQPProtocolChannelException || $exception->getCode() !== 406) {
                throw $exception;
            }

            Log::error('Queue RabbitMQ sudah ada dengan argumen yang berbeda; konfigurasi DLX/TTL tidak diterapkan.', [
                'queue' => $queue,
                'arguments' => $arguments,
                'error' => $exception->getMessage(),
            ]);

            throw $exception;
        }
    }
}
