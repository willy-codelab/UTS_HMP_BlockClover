<?php

declare(strict_types=1);

require_once __DIR__ . '/../../bootstrap.php';

requireMethod('POST');

$id = filter_var(
    $_POST['id'] ?? null,
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);

$nameInput = $_POST['name'] ?? '';
$categoryInput = $_POST['category'] ?? '';
$imageUrlInput = $_POST['imageUrl'] ?? '';

$name = is_string($nameInput) ? trim($nameInput) : '';
$category = is_string($categoryInput) ? trim($categoryInput) : '';
$imageUrl = is_string($imageUrlInput) ? trim($imageUrlInput) : '';

$purchasePrice = filter_var($_POST['purchasePrice'] ?? null, FILTER_VALIDATE_INT);
$sellingPrice = filter_var($_POST['sellingPrice'] ?? null, FILTER_VALIDATE_INT);
$stock = filter_var($_POST['stock'] ?? null, FILTER_VALIDATE_INT);
$sold = filter_var($_POST['sold'] ?? null, FILTER_VALIDATE_INT);

if (
    $id === false
    || $id === null
    || $name === ''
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
        'UPDATE products
         SET name = :name,
             category = :category,
             purchase_price = :purchase_price,
             selling_price = :selling_price,
             stock = :stock,
             sold = :sold,
             image_url = :image_url
         WHERE id = :id AND is_active = TRUE'
    );

    $statement->execute([
        'id' => $id,
        'name' => $name,
        'category' => $category,
        'purchase_price' => $purchasePrice,
        'selling_price' => $sellingPrice,
        'stock' => $stock,
        'sold' => $sold,
        'image_url' => $imageUrl !== '' ? $imageUrl : null,
    ]);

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
    sendJson(['message' => 'Produk gagal diperbarui. Coba lagi.'], 500);
}