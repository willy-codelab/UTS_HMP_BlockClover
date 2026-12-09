<?php

declare(strict_types=1);

require_once __DIR__ . '/../../bootstrap.php';

requireMethod('POST');

$nameInput = $_POST['name'] ?? '';
$categoryInput = $_POST['category'] ?? '';
$imageUrlInput = $_POST['imageUrl'] ?? '';

$name = is_string($nameInput) ? trim($nameInput) : '';
$category = is_string($categoryInput) ? trim($categoryInput) : '';
$imageUrl = is_string($imageUrlInput) ? trim($imageUrlInput) : '';

$purchasePrice = filter_var(
    $_POST['purchasePrice'] ?? null,
    FILTER_VALIDATE_INT
);
$sellingPrice = filter_var(
    $_POST['sellingPrice'] ?? null,
    FILTER_VALIDATE_INT
);
$stock = filter_var(
    $_POST['stock'] ?? null,
    FILTER_VALIDATE_INT
);
$sold = filter_var(
    $_POST['sold'] ?? null,
    FILTER_VALIDATE_INT
);

if (
    $name === ''
    || $category === ''
    || $purchasePrice === false
    || $purchasePrice === null
    || $purchasePrice < 1
    || $sellingPrice === false
    || $sellingPrice === null
    || $sellingPrice < 1
    || $stock === false
    || $stock === null
    || $stock < 0
    || $sold === false
    || $sold === null
    || $sold < 0
    || strlen($imageUrl) > 2048
) {
    sendJson(['message' => 'Data produk tidak valid.'], 400);
}

try {
    $statement = database()->prepare(
        'INSERT INTO products
            (name, category, purchase_price, selling_price, stock, sold, image_url)
         VALUES
            (:name, :category, :purchase_price, :selling_price, :stock, :sold, :image_url)'
    );

    $statement->execute([
        'name' => $name,
        'category' => $category,
        'purchase_price' => $purchasePrice,
        'selling_price' => $sellingPrice,
        'stock' => $stock,
        'sold' => $sold,
        'image_url' => $imageUrl !== '' ? $imageUrl : null,
    ]);

    $product = [
        'id' => (int) database()->lastInsertId(),
        'name' => $name,
        'category' => $category,
        'purchasePrice' => (int) $purchasePrice,
        'sellingPrice' => (int) $sellingPrice,
        'stock' => (int) $stock,
        'sold' => (int) $sold,
    ];

    if ($imageUrl !== '') {
        $product['imageUrl'] = $imageUrl;
    }

    sendJson($product, 201);
} catch (Throwable $error) {
    error_log($error->getMessage());
    sendJson(['message' => 'Produk gagal ditambahkan. Coba lagi.'], 500);
}