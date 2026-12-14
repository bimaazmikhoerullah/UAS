<?php

namespace App\Messaging;

use PhpAmqpLib\Message\AMQPMessage;
use PhpAmqpLib\Wire\AMQPTable;

/**
 * Operasi umum untuk retry dan dead-letter pada consumer RabbitMQ.
 */
class RabbitMessageLifecycle
{
    /**
     * @param  array<string, mixed>  $config
     */
    public function __construct(
        protected RabbitPublisher $publisher,
        protected array $config,
    ) {}

    public function retryAttempt(AMQPMessage $message, string $queue, int $storedRetryCount = 0): int
    {
        $deathCount = 0;
        $headers = $this->headers($message);

        foreach ($headers['x-death'] ?? [] as $death) {
            if (! is_array($death) || ($death['queue'] ?? null) !== $queue) {
                continue;
            }

            $deathCount += (int) ($death['count'] ?? 0);
        }

        // x-retry-attempt dipakai saat retry dijadwalkan manual (bukan lewat NACK/DLX).
        return max($storedRetryCount, $deathCount, (int) ($headers['x-retry-attempt'] ?? 0)) + 1;
    }

    public function retryDelayMs(int $attempt): int
    {
        $initialDelay = max(1, (int) $this->config['initial_retry_delay_ms']);
        $maxDelay = max($initialDelay, (int) $this->config['max_retry_delay_ms']);

        return (int) min($initialDelay * (2 ** max(0, $attempt - 1)), $maxDelay);
    }

    /**
     * Kirim ulang pesan dengan expiry sesuai backoff, lalu ACK pesan asli oleh caller.
     */
    public function scheduleRetry(AMQPMessage $message, int $attempt, string $retryRoutingKey): void
    {
        $delay = $this->retryDelayMs($attempt);
        $retryMessage = $this->forwardedMessage($message, 'scheduled_retry', $attempt);
        $retryMessage->set('expiration', (string) $delay);

        $this->publisher->publishToExchange(
            $retryMessage,
            (string) $this->config['exchange_dlx'],
            $retryRoutingKey,
            'retry RabbitMQ',
        );
    }

    public function moveToDeadLetter(AMQPMessage $message, string $reason, int $attempt = 0): void
    {
        $this->publisher->publishToExchange(
            $this->forwardedMessage($message, $reason, $attempt),
            (string) $this->config['exchange_dlx'],
            (string) $this->config['routing_key_dlq'],
            'dead letter RabbitMQ',
        );
    }

    /**
     * @return array<string, mixed>
     */
    protected function headers(AMQPMessage $message): array
    {
        $headers = $message->get_properties()['application_headers'] ?? null;

        if ($headers instanceof AMQPTable) {
            return $headers->getNativeData();
        }

        return is_array($headers) ? $headers : [];
    }

    protected function forwardedMessage(AMQPMessage $message, string $reason, int $attempt): AMQPMessage
    {
        $properties = $message->get_properties();
        $headers = $properties['application_headers'] ?? null;
        $forwardedHeaders = $headers instanceof AMQPTable ? clone $headers : new AMQPTable;
        $forwardedHeaders->set('x-failure-reason', $reason);
        $forwardedHeaders->set('x-retry-attempt', $attempt);

        $properties['application_headers'] = $forwardedHeaders;
        $properties['delivery_mode'] = AMQPMessage::DELIVERY_MODE_PERSISTENT;
        $properties['timestamp'] = time();

        return new AMQPMessage($message->getBody(), $properties);
    }
}
