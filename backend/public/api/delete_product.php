<?php

declare(strict_types=1);

require_once __DIR__ . '/../../bootstrap.php';

requireMethod('POST');

$id = filter_var(
    $_POST['id'] ?? null,
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);

if ($id === false || $id === null) {
    sendJson(['message' => 'ID produk harus berupa bilangan bulat positif.'], 400);
}

try {
    $statement = database()->prepare(
        'SELECT id
         FROM products
         WHERE id = :id AND is_active = TRUE
         LIMIT 1'
    );
    $statement->execute(['id' => $id]);

    if ($statement->fetch() === false) {
        sendJson(['message' => 'Produk tidak ditemukan.'], 404);
    }

    $statement = database()->prepare(
        'UPDATE products
         SET is_active = FALSE
         WHERE id = :id'
    );
    $statement->execute(['id' => $id]);

    sendJson(['id' => (int) $id]);
} catch (Throwable $error) {
    error_log($error->getMessage());
    sendJson(['message' => 'Produk gagal dihapus. Coba lagi.'], 500);
}