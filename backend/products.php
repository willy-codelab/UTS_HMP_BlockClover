<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

function productResponse(array $row): array
{
    $product = [
        'id' => (int) $row['id'],
        'name' => $row['name'],
        'category' => $row['category'],
        'purchasePrice' => (int) $row['purchase_price'],
        'sellingPrice' => (int) $row['selling_price'],
        'stock' => (int) $row['stock'],
        'sold' => (int) $row['sold'],
    ];
    if ($row['image_url']) $product['imageUrl'] = $row['image_url'];
    return $product;
}

function saveProduct(bool $updating): never
{
    requireMethod('POST');
    $fields = [
        'name' => requiredPostString('name', 120),
        'category' => requiredPostString('category', 80),
    ];
    foreach (['purchasePrice', 'sellingPrice', 'stock'] as $field) {
        $minimum = $field === 'stock' ? 0 : 1;
        $value = filter_var($_POST[$field] ?? null, FILTER_VALIDATE_INT,
            ['options' => ['min_range' => $minimum, 'max_range' => 4294967295]]);
        if ($value === false) sendJson(['message' => "Field {$field} tidak valid."], 400);
        $fields[$field] = $value;
    }
    $image = $_POST['imageUrl'] ?? '';
    if (!is_string($image) || strlen($image) > 2048 ||
        ($image !== '' && !preg_match('~^(https?://|assets/)~i', $image) &&
         !preg_match('~^/uploads/products/[a-f0-9]{32}\.(jpg|png|webp)$~D', $image))) {
        sendJson(['message' => 'URL gambar tidak valid.'], 400);
    }
    $fields['imageUrl'] = $image === '' ? null : $image;
    $id = null;
    if ($updating) {
        $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1, 'max_range' => 4294967295]]);
        if ($id === false) sendJson(['message' => 'ID produk tidak valid.'], 400);
        $fields['id'] = $id;
    }
    try {
        $db = database();
        $db->beginTransaction();
        if ($updating) {
            $check = $db->prepare('SELECT id FROM products WHERE id=:id AND is_active=TRUE FOR UPDATE');
            $check->execute(['id' => $id]);
            if (!$check->fetch()) {
                $db->rollBack();
                sendJson(['message' => 'Produk tidak ditemukan.'], 404);
            }
            $sql = 'UPDATE products SET name=:name, category=:category, purchase_price=:purchasePrice,
                selling_price=:sellingPrice, stock=:stock, image_url=:imageUrl WHERE id=:id';
        } else {
            $sql = 'INSERT INTO products (name, category, purchase_price, selling_price, stock, image_url)
                VALUES (:name,:category,:purchasePrice,:sellingPrice,:stock,:imageUrl)';
        }
        $db->prepare($sql)->execute($fields);
        $id = $id ?? (int) $db->lastInsertId();
        $read = $db->prepare('SELECT * FROM products WHERE id=:id');
        $read->execute(['id' => $id]);
        $product = productResponse($read->fetch());
        $db->commit();
        sendJson($product, $updating ? 200 : 201);
    } catch (Throwable $error) {
        if (isset($db) && $db->inTransaction()) $db->rollBack();
        error_log($error->getMessage());
        sendJson(['message' => 'Produk gagal disimpan. Coba lagi.'], 500);
    }
}
