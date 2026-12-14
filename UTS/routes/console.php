<?php

use App\Models\TeamInvitation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Schedule::call(function () {
    TeamInvitation::query()
        ->whereNotNull('expires_at')
        ->where('expires_at', '<', now())
        ->delete();
})->daily()->description('Delete expired team invitations');

Schedule::command('outbox:process')
    ->everyMinute()
    ->withoutOverlapping(5)
    ->description('Antrekan pesan outbox yang belum dikirim ke RabbitMQ');

Artisan::command('supplier:consume', function () {
    $this->call('supplier:gateway');
})->purpose('Jalankan Supplier Order Gateway consumer RabbitMQ (alias)');
