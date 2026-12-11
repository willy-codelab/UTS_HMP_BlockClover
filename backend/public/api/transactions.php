<?php
declare(strict_types=1);
require_once __DIR__ . '/../../bootstrap.php';
requireMethod('GET');

try {
    $db = database();
    $ids = $db->query('SELECT id FROM transactions ORDER BY created_at DESC, id DESC')->fetchAll(PDO::FETCH_COLUMN);
    sendJson(array_values(array_filter(array_map(fn (string $id): ?array => transactionPayload($db, $id), $ids))));
} catch (Throwable $error) {
    error_log($error->getMessage());
    sendJson(['message' => 'Riwayat transaksi gagal dimuat. Coba lagi.'], 500);
}
