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
