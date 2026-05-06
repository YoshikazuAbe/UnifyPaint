<?php

declare(strict_types=1);

$id = (string) ($_GET['id'] ?? '');
if ($id === '') {
    http_response_code(400);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'id is required';
    exit;
}

$safe = preg_replace('/[^a-zA-Z0-9_.-]/', '', $id);
$path = dirname(__DIR__, 2) . '/storage/uploads/' . $safe;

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
readfile($path);
