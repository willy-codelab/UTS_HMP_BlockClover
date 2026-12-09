<?php

declare(strict_types=1);

require_once __DIR__ . '/../../bootstrap.php';

requireMethod('POST');

$dataUrl = $_POST['base64'] ?? null;

if (!is_string($dataUrl) || strlen($dataUrl) > 7 * 1024 * 1024) {
    sendJson(['message' => 'Data foto tidak valid atau terlalu besar.'], 400);
}

if (!preg_match(
    '~^data:image/(jpeg|png|webp);base64,([A-Za-z0-9+/=\r\n]+)$~D',
    $dataUrl,
    $matches
)) {
    sendJson(['message' => 'Format foto harus JPG, PNG, atau WebP.'], 400);
}

$imageBytes = base64_decode(
    str_replace(["\r", "\n"], '', $matches[2]),
    true
);

if ($imageBytes === false || strlen($imageBytes) > 5 * 1024 * 1024) {
    sendJson(['message' => 'Ukuran foto maksimal 5 MB.'], 400);
}

$imageInfo = getimagesizefromstring($imageBytes);

$extensions = [
    'image/jpeg' => 'jpg',
    'image/png' => 'png',
    'image/webp' => 'webp',
];

if (
    $imageInfo === false
    || !isset($extensions[$imageInfo['mime']])
) {
    sendJson(['message' => 'Isi file bukan gambar JPG, PNG, atau WebP yang valid.'], 400);
}

try {
    $uploadDirectory = dirname(__DIR__) . '/uploads/products';

    if (
        !is_dir($uploadDirectory)
        && !mkdir($uploadDirectory, 0775, true)
        && !is_dir($uploadDirectory)
    ) {
        sendJson(['message' => 'Folder penyimpanan foto gagal dibuat.'], 500);
    }

    $filename = bin2hex(random_bytes(16))
        . '.'
        . $extensions[$imageInfo['mime']];

    $filePath = $uploadDirectory . '/' . $filename;

    if (file_put_contents($filePath, $imageBytes, LOCK_EX) === false) {
        sendJson(['message' => 'Foto gagal disimpan.'], 500);
    }

    sendJson([
        'imageUrl' => '/uploads/products/' . $filename,
    ]);
} catch (Throwable $error) {
    error_log($error->getMessage());
    sendJson(['message' => 'Upload foto gagal. Coba lagi.'], 500);
}