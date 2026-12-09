<?php

declare(strict_types=1);

require_once __DIR__ . '/../../bootstrap.php';

requireMethod('GET');

try {
    $rows = database()->query(
        'SELECT id, name, category, purchase_price, selling_price, stock, sold, image_url
         FROM products
         WHERE is_active = TRUE
         ORDER BY id'
    )->fetchAll();

    $products = array_map(
        static function (array $row): array {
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

            return $product;
        },
        $rows
    );

    sendJson($products);
} catch (Throwable $error) {
    error_log($error->getMessage());
    sendJson(['message' => 'Daftar produk gagal dimuat. Coba lagi.'], 500);
}