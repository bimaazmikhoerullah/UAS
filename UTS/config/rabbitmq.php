<?php

return [
    'host' => env('RABBITMQ_HOST', 'rabbitmq'),
    'port' => (int) env('RABBITMQ_PORT', 5672),
    'user' => env('RABBITMQ_USER', 'guest'),
    'password' => env('RABBITMQ_PASSWORD', 'guest'),
    'vhost' => env('RABBITMQ_VHOST', '/'),

    // Exchange utama. Topic dipakai agar binding stok.* dan routing key order.submit keduanya bekerja.
    'exchange' => env('RABBITMQ_EXCHANGE', 'inventory.events'),
    'exchange_type' => env('RABBITMQ_EXCHANGE_TYPE', 'topic'),

    // Dead Letter Exchange bertipe direct agar retry dan DLQ tidak menerima pesan yang sama.
    'exchange_dlx' => env('RABBITMQ_EXCHANGE_DLX', 'inventory.dlx'),

    // Queue untuk transaksi baru (durable)
    'queue_transactions' => env('RABBITMQ_QUEUE_TRANSACTIONS', 'orders.transactions'),

    // Queue retry transaksi: TTL maksimum + DLX kembali ke queue transaksi.
    'queue_retry' => env('RABBITMQ_QUEUE_RETRY', 'orders.retry'),

    // Dead Letter Queue (durable)
    'queue_dlq' => env('RABBITMQ_QUEUE_DLQ', 'orders.dlq'),

    // Queue supplier dan retry-nya. Retry supplier memakai routing key asli (stok.*) saat kembali.
    'queue_supplier' => env('RABBITMQ_QUEUE_SUPPLIER', 'supplier.orders.queue'),
    'queue_supplier_retry' => env('RABBITMQ_QUEUE_SUPPLIER_RETRY', 'supplier.orders.retry'),

    // Routing keys
    'routing_key_transaction' => env('RABBITMQ_ROUTING_KEY_TRANSACTION', 'order.submit'),
    'routing_key_stock' => env('RABBITMQ_ROUTING_KEY_STOCK', 'stok.*'),
    'routing_key_stock_retry' => env('RABBITMQ_ROUTING_KEY_STOCK_RETRY', 'stok.retry'),
    'routing_key_retry' => env('RABBITMQ_ROUTING_KEY_RETRY', 'order.retry'),
    'routing_key_dlq' => env('RABBITMQ_ROUTING_KEY_DLQ', 'order.dlq'),

    // Pengaturan retry
    'max_retries' => (int) env('RABBITMQ_MAX_RETRIES', 5),
    'initial_retry_delay_ms' => (int) env('RABBITMQ_INITIAL_RETRY_DELAY_MS', 60000), // 1 menit
    'max_retry_delay_ms' => (int) env('RABBITMQ_MAX_RETRY_DELAY_MS', 600000), // 10 menit

    // Prefetch count untuk consumer (fair dispatch)
    'prefetch_count' => (int) env('RABBITMQ_PREFETCH_COUNT', 1),

    // Batas tunggu publisher confirm (detik)
    'confirm_timeout_seconds' => (float) env('RABBITMQ_CONFIRM_TIMEOUT_SECONDS', 5),
];
