<?php
declare(strict_types=1);
require_once __DIR__ . '/../../bootstrap.php';
requireMethod('GET');

$id = $_GET['id'] ?? null;
if (!is_string($id) || !preg_match('/^[a-f0-9-]{36}$/i', $id)) {
    sendJson(['message' => 'ID transaksi tidak valid.'], 400);
}

try {
    $transaction = transactionPayload(database(), $id);
    sendJson($transaction ?? ['message' => 'Transaksi tidak ditemukan.'], $transaction === null ? 404 : 200);
} catch (Throwable $error) {
    error_log($error->getMessage());
    sendJson(['message' => 'Detail transaksi gagal dimuat. Coba lagi.'], 500);
}
