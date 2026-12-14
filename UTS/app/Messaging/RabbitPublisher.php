<?php

namespace App\Messaging;

use Illuminate\Support\Facades\Log;
use PhpAmqpLib\Channel\AMQPChannel;
use PhpAmqpLib\Connection\AMQPStreamConnection;
use PhpAmqpLib\Message\AMQPMessage;
use RuntimeException;
use Throwable;

class RabbitPublisher
{
    protected ?AMQPStreamConnection $connection = null;

    protected ?AMQPChannel $channel = null;

    /** @var array<string, mixed> */
    protected array $config = [];

    /** @var array<int, string> */
    protected array $returnedMessages = [];

    /** @var array<int, string> */
    protected array $nackedMessages = [];

    /** @var array<int, string> */
    protected array $confirmedMessageIds = [];

    public function __construct()
    {
        $this->config = (array) config('rabbitmq');
        $this->connect();
    }

    protected function connect(): void
    {
        if ($this->connection !== null && $this->connection->isConnected()
            && $this->channel !== null && $this->channel->is_open()) {
            return;
        }

        $this->close();

        $c = $this->config;
        $this->connection = new AMQPStreamConnection(
            $c['host'],
            $c['port'],
            $c['user'],
            $c['password'],
            $c['vhost']
        );
        $this->channel = $this->connection->channel();

        // Confirm mode dan mandatory publish dipakai agar publish gagal tidak dilaporkan sukses.
        $this->channel->confirm_select();
        $this->channel->set_ack_handler(function (AMQPMessage $message): void {
            $this->confirmedMessageIds[] = (string) ($message->get_properties()['message_id'] ?? 'unknown');
        });
        $this->channel->set_nack_handler(function (AMQPMessage $message): void {
            $this->nackedMessages[] = (string) ($message->get_properties()['message_id'] ?? 'unknown');
        });
        $this->channel->set_return_listener(function (int $replyCode, string $replyText, string $exchange, string $routingKey, AMQPMessage $message): void {
            $this->returnedMessages[] = sprintf(
                '%s (code %s) exchange=%s routing_key=%s message_id=%s',
                $replyText,
                $replyCode,
                $exchange,
                $routingKey,
                (string) ($message->get_properties()['message_id'] ?? 'unknown'),
            );
        });

        (new RabbitTopology($this->channel, $c))->declareAll();
    }

    /**
     * Publish pesan ke exchange utama dan tunggu konfirmasi broker.
     *
     * @param  array<string, mixed>  $data
     *
     * @throws RuntimeException jika broker menolak, mengembalikan, atau tidak mengonfirmasi pesan
     */
    public function publish(string $routingKey, array $data, string $messageId, string $type, bool $persistent = true): void
    {
        $message = new AMQPMessage(
            json_encode($data, JSON_THROW_ON_ERROR),
            [
                'content_type' => 'application/json',
                'delivery_mode' => $persistent ? AMQPMessage::DELIVERY_MODE_PERSISTENT : AMQPMessage::DELIVERY_MODE_NON_PERSISTENT,
                'message_id' => $messageId,
                'type' => $type,
                'timestamp' => time(),
            ]
        );

        $this->publishToExchange($message, (string) $this->config['exchange'], $routingKey, 'pesan transaksi');
    }

    /**
     * Publish pesan ke exchange tertentu dengan publisher confirm dan mandatory flag.
     *
     * Dipakai ulang oleh consumer saat memindahkan pesan ke retryqueue/DLQ.
     *
     * @throws RuntimeException jika broker menolak, mengembalikan, atau tidak mengonfirmasi pesan
     */
    public function publishToExchange(AMQPMessage $message, string $exchange, string $routingKey, string $context): void
    {
        $this->connect();

        $this->resetConfirmationState();

        $messageId = (string) ($message->get_properties()['message_id'] ?? 'unknown');

        try {
            $this->channel->basic_publish($message, $exchange, $routingKey, mandatory: true, immediate: false);
            $this->channel->wait_for_pending_acks_returns((float) $this->config['confirm_timeout_seconds']);
        } catch (Throwable $exception) {
            Log::error('RabbitMQ tidak mengonfirmasi pesan; publish dianggap gagal.', [
                'context' => $context,
                'exchange' => $exchange,
                'routing_key' => $routingKey,
                'message_id' => $messageId,
                'error' => $exception->getMessage(),
            ]);

            $this->close();

            throw new RuntimeException("Gagal mengonfirmasi publish RabbitMQ ({$context}): {$exception->getMessage()}", previous: $exception);
        }

        if ($this->returnedMessages !== []) {
            Log::error('RabbitMQ mengembalikan pesan karena tidak ada queue yang terikat.', [
                'context' => $context,
                'exchange' => $exchange,
                'routing_key' => $routingKey,
                'returns' => $this->returnedMessages,
            ]);

            throw new RuntimeException("Pesan ditolak broker (mandatory return) saat publish {$context} ke {$exchange}/{$routingKey}.");
        }

        if ($this->nackedMessages !== []) {
            Log::error('RabbitMQ mengirim basic.nack saat publish.', [
                'context' => $context,
                'exchange' => $exchange,
                'routing_key' => $routingKey,
                'message_ids' => $this->nackedMessages,
            ]);

            throw new RuntimeException("Broker menolak pesan (nack) saat publish {$context} ke {$exchange}/{$routingKey}.");
        }

        if ($this->confirmedMessageIds === []) {
            Log::error('RabbitMQ tidak mengirim konfirmasi ack untuk pesan.', [
                'context' => $context,
                'exchange' => $exchange,
                'routing_key' => $routingKey,
                'message_id' => $messageId,
            ]);

            throw new RuntimeException("Tidak ada publisher confirm untuk {$context} ke {$exchange}/{$routingKey}.");
        }

        Log::info('Pesan dikonfirmasi RabbitMQ.', [
            'context' => $context,
            'exchange' => $exchange,
            'routing_key' => $routingKey,
            'message_id' => $messageId,
        ]);
    }

    /**
     * State konfirmasi diisi ulang oleh handler yang dipasang di connect().
     */
    private function resetConfirmationState(): void
    {
        $this->returnedMessages = [];
        $this->nackedMessages = [];
        $this->confirmedMessageIds = [];
    }

    public function close(): void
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
        $this->close();
    }
}
