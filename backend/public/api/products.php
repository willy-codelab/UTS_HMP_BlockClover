<?php
declare(strict_types=1);
require_once __DIR__ . '/../../products.php';
requireMethod('GET');
try {
    $rows = database()->query('SELECT * FROM products WHERE is_active=TRUE ORDER BY id')->fetchAll();
    sendJson(array_map('productResponse', $rows));
} catch (Throwable $error) {
    error_log($error->getMessage());
    sendJson(['message' => 'Katalog gagal dimuat. Coba lagi.'], 500);
}
