<?php

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

function json_response(array $payload, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function storage_path(string $suffix = ''): string
{
    $base = dirname(__DIR__, 2) . '/storage';
    if ($suffix === '') {
        return $base;
    }
    return $base . '/' . ltrim($suffix, '/');
}

function public_url(string $relativePath): string
{
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $host = $_SERVER['HTTP_HOST'] ?? 'localhost:8000';
    $baseDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
    $baseDir = preg_replace('#/api$#', '', $baseDir);
    return $scheme . '://' . $host . $baseDir . '/' . ltrim($relativePath, '/');
}

function ensure_dir(string $path): void
{
    if (!is_dir($path) && !mkdir($path, 0775, true) && !is_dir($path)) {
        json_response(['ok' => false, 'error' => 'ディレクトリ作成に失敗しました。'], 500);
    }
}
