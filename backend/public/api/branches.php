<?php

declare(strict_types=1);

require_once __DIR__ . '/../../bootstrap.php';

requireMethod('GET');

try {
    $rows = database()->query(
        'SELECT id, name, address, opening_hours, latitude, longitude
         FROM branches
         WHERE is_active = TRUE
         ORDER BY id'
    )->fetchAll();

    $branches = array_map(
        static fn (array $row): array => [
            'id' => (int) $row['id'],
            'name' => $row['name'],
            'address' => $row['address'],
            'openingHours' => $row['opening_hours'],
            'latitude' => (float) $row['latitude'],
            'longitude' => (float) $row['longitude'],
        ],
        $rows
    );
    sendJson($branches);
} catch (Throwable $error) {
    error_log($error->getMessage());
    sendJson(['message' => 'Daftar cabang gagal dimuat. Coba lagi.'], 500);
}
