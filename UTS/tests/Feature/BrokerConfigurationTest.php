<?php

use Illuminate\Console\Scheduling\Event;
use Illuminate\Console\Scheduling\Schedule;

test('nama environment RabbitMQ di config sama dengan .env.example', function () {
    $configSource = (string) file_get_contents(base_path('config/rabbitmq.php'));
    $envExample = (string) file_get_contents(base_path('.env.example'));

    preg_match_all('/RABBITMQ_[A-Z0-9_]+/', $configSource, $configMatches);
    preg_match_all('/^RABBITMQ_[A-Z0-9_]+/m', $envExample, $envMatches);

    $configKeys = array_values(array_unique($configMatches[0]));
    $envKeys = array_values(array_unique($envMatches[0]));

    expect($configKeys)->not->toBeEmpty()
        ->and(array_values(array_diff($configKeys, $envKeys)))->toBe([])
        ->and(array_values(array_diff($envKeys, $configKeys)))->toBe([]);
});

test('outbox:process dijadwalkan tiap menit tanpa tumpang tindih', function () {
    $event = collect(app(Schedule::class)->events())
        ->first(fn ($scheduled) => $scheduled instanceof Event
            && str_contains((string) $scheduled->command, 'outbox:process'));

    expect($event)->not->toBeNull()
        ->and($event->getExpression())->toBe('* * * * *')
        ->and($event->withoutOverlapping)->toBeTrue();
});
