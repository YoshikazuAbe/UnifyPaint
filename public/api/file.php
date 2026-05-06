<?php

declare(strict_types=1);

$type = (string) ($_GET['type'] ?? '');
$name = (string) ($_GET['name'] ?? '');

if (!in_array($type, ['uploads', 'exports'], true) || $name === '') {
    http_response_code(400);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'invalid query';
    exit;
}

$safeName = preg_replace('/[^a-zA-Z0-9_.-]/', '', $name);
$path = dirname(__DIR__, 2) . '/storage/' . $type . '/' . $safeName;

if (!is_file($path)) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'not found';
    exit;
}

$finfo = new finfo(FILEINFO_MIME_TYPE);
$mime = $finfo->file($path) ?: 'application/octet-stream';
header('Content-Type: ' . $mime);
header('Content-Length: ' . (string) filesize($path));
header('Cache-Control: no-store');
readfile($path);
