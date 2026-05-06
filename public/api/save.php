<?php

declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_response(['ok' => false, 'error' => 'POST only'], 405);
}

$raw = file_get_contents('php://input');
$data = json_decode((string) $raw, true);

if (!is_array($data)) {
    json_response(['ok' => false, 'error' => 'JSONが不正です。'], 400);
}

$format = strtolower((string) ($data['format'] ?? 'png'));
$dataUrl = (string) ($data['dataUrl'] ?? '');

$allowed = ['png', 'jpg', 'svg'];
if (!in_array($format, $allowed, true)) {
    json_response(['ok' => false, 'error' => 'formatはpng/jpg/svgのみです。'], 400);
}

if (!preg_match('#^data:(image/[a-zA-Z+]+);base64,#', $dataUrl, $m)) {
    json_response(['ok' => false, 'error' => 'dataUrlが不正です。'], 400);
}

$base64 = substr($dataUrl, strpos($dataUrl, ',') + 1);
$binary = base64_decode($base64, true);
if ($binary === false) {
    json_response(['ok' => false, 'error' => 'base64デコードに失敗しました。'], 400);
}

$mime = $m[1];
$expectMap = [
    'png' => 'image/png',
    'jpg' => 'image/jpeg',
    'svg' => 'image/svg+xml',
];

if ($expectMap[$format] !== $mime) {
    json_response(['ok' => false, 'error' => 'formatとMIMEタイプが一致しません。'], 400);
}

$targetDir = storage_path('exports');
ensure_dir($targetDir);

$stamp = date('Ymd_His');
$rand = bin2hex(random_bytes(4));
$fileName = sprintf('unifypaint_%s_%s.%s', $stamp, $rand, $format);
$fullPath = $targetDir . '/' . $fileName;

if (file_put_contents($fullPath, $binary) === false) {
    json_response(['ok' => false, 'error' => '保存に失敗しました。'], 500);
}

$size = @getimagesizefromstring($binary);
$width = is_array($size) ? (int) ($size[0] ?? 0) : 0;
$height = is_array($size) ? (int) ($size[1] ?? 0) : 0;
if ($format === 'svg') {
    if (preg_match('/width="(\d+)/', (string) $binary, $mw)) {
        $width = (int) $mw[1];
    }
    if (preg_match('/height="(\d+)/', (string) $binary, $mh)) {
        $height = (int) $mh[1];
    }
}

$url = public_url('api/file.php?type=exports&name=' . rawurlencode($fileName));

json_response([
    'ok' => true,
    'url' => $url,
    'fileName' => $fileName,
    'format' => $format,
    'width' => $width,
    'height' => $height,
    'editedAt' => date(DATE_ATOM),
]);
