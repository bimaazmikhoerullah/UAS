<?php

namespace App\Jobs;

use App\Messaging\RabbitPublisher;
use App\Models\Outbox;
use Illuminate\Bus\Batchable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Throwable;

class ProcessOutboxMessage implements ShouldQueue
{
    use Batchable, Dispatchable, InteractsWithQueue;

    public function __construct(
        public int $outboxId,
    ) {}

    public function handle(): void
    {
        $outbox = Outbox::find($this->outboxId);

        if ($outbox === null || $outbox->dikirim_pada !== null) {
            $this->delete();

            return;
        }

        try {
            $publisher = app(RabbitPublisher::class);
            $publisher->publish(
                routingKey: $outbox->routing_key,
                data: $outbox->payload,
                messageId: $outbox->message_id,
                type: $outbox->jenis,
            );

            $outbox->update(['dikirim_pada' => now()]);

            $this->delete();
        } catch (Throwable $exception) {
            // Kegagalan job dicatat ke batch oleh framework saat $this->fail() dipanggil.
            if ($this->attempts() >= 3) {
                $this->fail($exception);

                return;
            }

            $this->release(30);
        }
    }
}
