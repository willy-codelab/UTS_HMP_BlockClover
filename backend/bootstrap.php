<?php

declare(strict_types=1);

function database(): PDO
{
    $host = getenv('SIMOBILE_DB_HOST') ?: '127.0.0.1';
    $port = getenv('SIMOBILE_DB_PORT') ?: '3306';
    $name = getenv('SIMOBILE_DB_NAME') ?: 'simobile';
    $user = getenv('SIMOBILE_DB_USER');
    $password = getenv('SIMOBILE_DB_PASSWORD');

    if ($user === false || $user === '') {
        throw new RuntimeException('SIMOBILE_DB_USER belum dikonfigurasi.');
    }

    $connection = new PDO(
        "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4",
        $user,
        $password === false ? '' : $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ],
    );
    $connection->exec("SET time_zone = '+00:00'");

    return $connection;
}

function sendJson(array $body, int $status = 200): never
{
    $json = json_encode($body, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo $json;
    exit;
}

function requireMethod(string $method): void
{
    if ($_SERVER['REQUEST_METHOD'] !== $method) {
        header("Allow: {$method}");
        sendJson(['message' => 'Metode HTTP tidak didukung.'], 405);
    }
}

function requiredPostString(string $name, int $maxLength = 100): string
{
    $value = $_POST[$name] ?? null;
    if (!is_string($value) || trim($value) === '' || strlen($value) > $maxLength) {
        sendJson(['message' => "Field {$name} tidak valid."], 400);
    }

    return trim($value);
}

function transactionPayload(PDO $db, string $id): ?array
{
    $transactionStatement = $db->prepare(
        'SELECT id, branch_id, created_at, total, profit
         FROM transactions WHERE id = :id'
    );
    $transactionStatement->execute(['id' => $id]);
    $transaction = $transactionStatement->fetch();

    if ($transaction === false) {
        return null;
    }

    $linesStatement = $db->prepare(
        'SELECT product_id, product_name, purchase_price, price, quantity, subtotal, profit
         FROM transaction_lines WHERE transaction_id = :id ORDER BY product_id'
    );
    $linesStatement->execute(['id' => $id]);

    return [
        'id' => $transaction['id'],
        'branchId' => (int) $transaction['branch_id'],
        'createdAt' => (new DateTimeImmutable(
            $transaction['created_at'],
            new DateTimeZone('UTC'),
        ))->format('Y-m-d\TH:i:s.v\Z'),
        'lines' => array_map(static fn (array $line): array => [
            'productId' => (int) $line['product_id'],
            'productName' => $line['product_name'],
            'purchasePrice' => (int) $line['purchase_price'],
            'price' => (int) $line['price'],
            'quantity' => (int) $line['quantity'],
            'subtotal' => (int) $line['subtotal'],
            'profit' => (int) $line['profit'],
        ], $linesStatement->fetchAll()),
        'total' => (int) $transaction['total'],
        'profit' => (int) $transaction['profit'],
    ];
}
