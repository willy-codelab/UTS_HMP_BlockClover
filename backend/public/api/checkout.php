<?php
declare(strict_types=1);
require_once __DIR__ . '/../../bootstrap.php';
requireMethod('POST');

$branchId = filter_var($_POST['branchId'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
$requestId = requiredPostString('requestId');
$rawItems = $_POST['items'] ?? null;
$items = is_string($rawItems) ? json_decode($rawItems, true) : null;

if ($branchId === false || !is_array($items) || count($items) === 0 || count($items) > 100) {
    sendJson(['message' => 'Payload checkout tidak valid.'], 400);
}

$normalized = [];
foreach ($items as $item) {
    $productId = filter_var($item['productId'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    $quantity = filter_var($item['quantity'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($productId === false || $quantity === false) {
        sendJson(['message' => 'Item checkout tidak valid.'], 400);
    }
    $normalized[$productId] = ($normalized[$productId] ?? 0) + $quantity;
}
ksort($normalized, SORT_NUMERIC);
$fingerprint = hash('sha256', json_encode(['branchId' => $branchId, 'items' => $normalized], JSON_THROW_ON_ERROR));

try {
    $db = database();
    $existing = $db->prepare('SELECT id, request_fingerprint FROM transactions WHERE request_id = :requestId');
    $existing->execute(['requestId' => $requestId]);
    $row = $existing->fetch();
    if ($row !== false) {
        if (!hash_equals($row['request_fingerprint'], $fingerprint)) {
            sendJson(['message' => 'requestId sudah digunakan untuk payload berbeda.'], 409);
        }
        sendJson(transactionPayload($db, $row['id']));
    }

    $db->beginTransaction();
    $branch = $db->prepare('SELECT id FROM branches WHERE id = :id AND is_active = TRUE FOR UPDATE');
    $branch->execute(['id' => $branchId]);
    if ($branch->fetch() === false) {
        $db->rollBack();
        sendJson(['message' => 'Cabang tidak ditemukan.'], 400);
    }

    // Pemeriksaan ini memakai snapshot pertama setelah lock cabang didapat.
    // Retry yang menunggu request pertama harus membaca hasil commit terbaru
    // sebelum memvalidasi stok yang mungkin sudah habis oleh transaksi itu.
    $existing->execute(['requestId' => $requestId]);
    $row = $existing->fetch();
    if ($row !== false) {
        $db->rollBack();
        if (!hash_equals($row['request_fingerprint'], $fingerprint)) {
            sendJson(['message' => 'requestId sudah digunakan untuk payload berbeda.'], 409);
        }
        sendJson(transactionPayload($db, $row['id']));
    }

    $lines = [];
    foreach ($normalized as $productId => $quantity) {
        $product = $db->prepare('SELECT id, name, purchase_price, selling_price, stock FROM products WHERE id = :id AND is_active = TRUE FOR UPDATE');
        $product->execute(['id' => $productId]);
        $productRow = $product->fetch();
        if ($productRow === false) {
            $db->rollBack();
            sendJson(['message' => 'Produk tidak ditemukan.'], 400);
        }
        if ((int) $productRow['stock'] < $quantity) {
            $db->rollBack();
            sendJson(['message' => "Stok {$productRow['name']} tidak mencukupi."], 409);
        }
        $subtotal = (int) $productRow['selling_price'] * $quantity;
        $profit = ((int) $productRow['selling_price'] - (int) $productRow['purchase_price']) * $quantity;
        $lines[] = [$productRow, $quantity, $subtotal, $profit];
    }

    $transactionId = sprintf('%s-%s-%s-%s-%s', bin2hex(random_bytes(4)), bin2hex(random_bytes(2)), bin2hex(random_bytes(2)), bin2hex(random_bytes(2)), bin2hex(random_bytes(6)));
    $total = array_sum(array_column($lines, 2));
    $profit = array_sum(array_column($lines, 3));
    $insert = $db->prepare('INSERT INTO transactions (id, branch_id, request_id, request_fingerprint, total, profit) VALUES (:id, :branchId, :requestId, :fingerprint, :total, :profit)');
    $insert->execute(['id' => $transactionId, 'branchId' => $branchId, 'requestId' => $requestId, 'fingerprint' => $fingerprint, 'total' => $total, 'profit' => $profit]);
    $insertLine = $db->prepare('INSERT INTO transaction_lines (transaction_id, product_id, product_name, purchase_price, price, quantity, subtotal, profit) VALUES (:transactionId, :productId, :name, :purchasePrice, :price, :quantity, :subtotal, :profit)');
    $update = $db->prepare('UPDATE products SET stock = stock - :stockQuantity, sold = sold + :soldQuantity WHERE id = :id');
    foreach ($lines as [$product, $quantity, $subtotal, $lineProfit]) {
        $insertLine->execute(['transactionId' => $transactionId, 'productId' => $product['id'], 'name' => $product['name'], 'purchasePrice' => $product['purchase_price'], 'price' => $product['selling_price'], 'quantity' => $quantity, 'subtotal' => $subtotal, 'profit' => $lineProfit]);
        $update->execute([
            'stockQuantity' => $quantity,
            'soldQuantity' => $quantity,
            'id' => $product['id'],
        ]);
    }
    $db->commit();
    sendJson(transactionPayload($db, $transactionId), 201);
} catch (Throwable $error) {
    if (isset($db) && $db->inTransaction()) {
        $db->rollBack();
    }

    // Dua request bersamaan dengan requestId yang sama dapat sama-sama lolos
    // pengecekan awal. Jika indeks unik yang menangkap request kedua, perlakukan
    // hasilnya seperti retry biasa selama payload-nya identik.
    if ($error instanceof PDOException && $error->getCode() === '23000' && isset($db)) {
        $retry = $db->prepare('SELECT id, request_fingerprint FROM transactions WHERE request_id = :requestId');
        $retry->execute(['requestId' => $requestId]);
        $row = $retry->fetch();
        if ($row !== false && hash_equals($row['request_fingerprint'], $fingerprint)) {
            sendJson(transactionPayload($db, $row['id']));
        }
        if ($row !== false) {
            sendJson(['message' => 'requestId sudah digunakan untuk payload berbeda.'], 409);
        }
    }

    error_log($error->getMessage());
    sendJson(['message' => 'Checkout gagal diproses. Coba lagi.'], 500);
}
