<?php
/**
 * Shared bootstrap for every API endpoint: config, database, session, JSON helpers, auth guards.
 * Files starting with "_" are libraries and are blocked from direct web access by api/.htaccess.
 */

declare(strict_types=1);

require_once __DIR__ . '/_config.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

// The frontend and API are served from the same origin in production, so CORS is off by default.
// Set CORS_ORIGIN (e.g. http://localhost:3000) only if you host them on different domains.
$corsOrigin = config('CORS_ORIGIN');
if ($corsOrigin && ($_SERVER['HTTP_ORIGIN'] ?? '') === $corsOrigin) {
    header("Access-Control-Allow-Origin: $corsOrigin");
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    header('Vary: Origin');
}
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

date_default_timezone_set(config('APP_TIMEZONE', 'Asia/Kolkata'));

set_exception_handler(function (Throwable $e) {
    error_log('[SmartCanteen] ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    $status = $e instanceof ApiError ? $e->status : 500;
    $message = $e instanceof ApiError ? $e->getMessage() : 'Server error. Please try again.';
    if (!($e instanceof ApiError) && config('APP_DEBUG') === '1') {
        $message = $e->getMessage();
    }
    http_response_code($status);
    echo json_encode(['error' => $message]);
    exit;
});

final class ApiError extends RuntimeException
{
    public int $status;
    public function __construct(string $message, int $status = 400)
    {
        parent::__construct($message);
        $this->status = $status;
    }
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $dsn = sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
            config('DB_HOST', 'localhost'),
            config('DB_PORT', '3306'),
            config('DB_NAME', 'smart_canteen')
        );
        try {
            $pdo = new PDO($dsn, config('DB_USER', 'root'), config('DB_PASS', ''), [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
        } catch (PDOException $e) {
            error_log('[SmartCanteen] DB connection failed: ' . $e->getMessage());
            throw new ApiError('Database unavailable. Check DB settings in api/config.local.php.', 503);
        }
        $pdo->exec("SET time_zone = '" . (new DateTime())->format('P') . "'");
    }
    return $pdo;
}

function json_out($data, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function body(): array
{
    static $body = null;
    if ($body === null) {
        $raw = file_get_contents('php://input');
        $body = $raw ? (json_decode($raw, true) ?: []) : [];
    }
    return $body;
}

function method(): string
{
    return $_SERVER['REQUEST_METHOD'] ?? 'GET';
}

function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) return;
    $secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    session_name('sc_session');
    session_set_cookie_params([
        'lifetime' => 60 * 60 * 24 * 7,
        'path' => '/',
        'secure' => $secure,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

/** Returns the logged-in user row (fresh from the DB) or null. */
function current_user(): ?array
{
    start_session();
    $id = $_SESSION['uid'] ?? null;
    if (!$id) return null;
    $stmt = db()->prepare('SELECT id, name, username, email, phone, role, status, wallet_balance FROM users WHERE id = ?');
    $stmt->execute([$id]);
    $user = $stmt->fetch();
    if (!$user || $user['status'] !== 'approved') {
        $_SESSION = [];
        return null;
    }
    return public_user($user);
}

function public_user(array $u): array
{
    return [
        'id' => (int)$u['id'],
        'name' => $u['name'],
        'username' => $u['username'],
        'email' => $u['email'],
        'phone' => $u['phone'],
        'role' => $u['role'],
        'walletBalance' => (float)$u['wallet_balance'],
    ];
}

/** Require a logged-in user, optionally with one of the given roles. */
function require_user(string ...$roles): array
{
    $user = current_user();
    if (!$user) throw new ApiError('Please sign in.', 401);
    if ($roles && !in_array($user['role'], $roles, true)) {
        throw new ApiError('You do not have permission to do that.', 403);
    }
    return $user;
}

function str_param(array $src, string $key, int $max = 255, bool $required = true): string
{
    $v = trim((string)($src[$key] ?? ''));
    if ($required && $v === '') throw new ApiError("Missing field: $key");
    if (mb_strlen($v) > $max) throw new ApiError("Field too long: $key");
    return $v;
}

function int_param(array $src, string $key, ?int $default = null): int
{
    if (!isset($src[$key]) || $src[$key] === '') {
        if ($default === null) throw new ApiError("Missing field: $key");
        return $default;
    }
    if (!is_numeric($src[$key])) throw new ApiError("Invalid number: $key");
    return (int)$src[$key];
}
