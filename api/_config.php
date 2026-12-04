<?php
/**
 * Configuration loader.
 *
 * Values are read, in order, from:
 *   1. real environment variables (VPS / Docker / platform hosts), then
 *   2. api/config.local.php (shared hosting / cPanel, where env vars are hard to set).
 *
 * Copy api/config.example.php to api/config.local.php and fill it in. config.local.php is git-ignored,
 * so secrets never get committed.
 */

declare(strict_types=1);

function config(string $key, ?string $default = null): ?string
{
    static $local = null;
    if ($local === null) {
        $file = __DIR__ . '/config.local.php';
        $local = is_file($file) ? (require $file) : [];
        if (!is_array($local)) $local = [];
    }
    $env = getenv($key);
    if ($env !== false && $env !== '') return $env;
    if (isset($local[$key]) && $local[$key] !== '') return (string)$local[$key];
    return $default;
}
