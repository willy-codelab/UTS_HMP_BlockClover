<?php

declare(strict_types=1);

require_once __DIR__ . '/../../bootstrap.php';

requireMethod('GET');
$id = filter_input(
    INPUT_GET,
    'id',
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);

if ($id === false || $id === null) {
    sendJson(['message' => 'ID produk harus berupa bilangan bulat positif.'], 400);
}

try {
    $statement = database()->prepare(
        'SELECT id, name, category, purchase_price, selling_price, stock, sold, image_url
         FROM products
         WHERE id = :id AND is_active = TRUE
         LIMIT 1'
    );
    $statement->execute(['id' => $id]);
    $row = $statement->fetch();

    if ($row === false) {
        sendJson(['message' => 'Produk tidak ditemukan.'], 404);
    }

    $product = [
        'id' => (int) $row['id'],
        'name' => (string) $row['name'],
        'category' => (string) $row['category'],
        'purchasePrice' => (int) $row['purchase_price'],
        'sellingPrice' => (int) $row['selling_price'],
        'stock' => (int) $row['stock'],
        'sold' => (int) $row['sold'],
    ];

    if ($row['image_url'] !== null) {
        $product['imageUrl'] = (string) $row['image_url'];
    }

    sendJson($product);
} catch (Throwable $error) {
    error_log($error->getMessage());
    sendJson(['message' => 'Detail produk gagal dimuat. Coba lagi.'], 500);
}