<?php

declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_response(['ok' => false, 'error' => 'POST only'], 405);
}

if (!isset($_FILES['image'])) {
    json_response(['ok' => false, 'error' => 'imageファイルがありません。'], 400);
}

$file = $_FILES['image'];
if (!is_array($file) || (int) ($file['error'] ?? 1) !== UPLOAD_ERR_OK) {
    json_response(['ok' => false, 'error' => 'アップロードエラーです。'], 400);
}

$tmp = (string) ($file['tmp_name'] ?? '');
$finfo = new finfo(FILEINFO_MIME_TYPE);
$mime = $finfo->file($tmp);
$mimeToExt = [
    'image/png' => 'png',
    'image/jpeg' => 'jpg',
    'image/svg+xml' => 'svg',
    'image/gif' => 'gif',
    'image/webp' => 'webp',
];

if (!isset($mimeToExt[$mime])) {
    json_response(['ok' => false, 'error' => 'サポート外の画像形式です。'], 400);
}

$ext = $mimeToExt[$mime];
$targetDir = storage_path('uploads');
ensure_dir($targetDir);

$fileName = 'upload_' . date('Ymd_His') . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
$dest = $targetDir . '/' . $fileName;

if (!move_uploaded_file($tmp, $dest)) {
    json_response(['ok' => false, 'error' => 'ファイル保存に失敗しました。'], 500);
}

json_response([
    'ok' => true,
    'fileName' => $fileName,
    'url' => public_url('api/file.php?type=uploads&name=' . rawurlencode($fileName)),
]);
