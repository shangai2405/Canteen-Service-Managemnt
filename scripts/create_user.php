<?php
/**
 * Create (or reset the password of) an approved account from the command line.
 *
 *   php scripts/create_user.php <role> <username> <password> ["Full Name"] [email] [phone]
 *
 *   role: admin | counter | student
 *
 * Example (first-time setup):
 *   php scripts/create_user.php admin manager 'S0me-Strong-Pass' "Canteen Manager"
 *   php scripts/create_user.php counter kitchen 'An0ther-Pass' "Kitchen Lead"
 *
 * On shared hosting without SSH, run the equivalent SQL in phpMyAdmin using a hash from:
 *   php -r "echo password_hash('your-password', PASSWORD_DEFAULT), PHP_EOL;"
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../api/_config.php';

[$script, $role, $username, $password] = array_pad($argv, 4, null);
$name = $argv[4] ?? ucfirst((string)$username);
$email = $argv[5] ?? '';
$phone = $argv[6] ?? '';

if (!in_array($role, ['admin', 'counter', 'student'], true) || !$username || !$password) {
    fwrite(STDERR, "Usage: php scripts/create_user.php <admin|counter|student> <username> <password> [\"Full Name\"] [email] [phone]\n");
    exit(1);
}
if (strlen($password) < 8 && $role !== 'student') {
    fwrite(STDERR, "Staff passwords must be at least 8 characters.\n");
    exit(1);
}

$pdo = new PDO(
    sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', config('DB_HOST', 'localhost'), config('DB_PORT', '3306'), config('DB_NAME', 'smart_canteen')),
    config('DB_USER', 'root'),
    config('DB_PASS', ''),
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
);

$stmt = $pdo->prepare(
    "INSERT INTO users (name, username, email, phone, password_hash, role, status) VALUES (?, ?, ?, ?, ?, ?, 'approved')
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), role = VALUES(role), status = 'approved', name = VALUES(name)"
);
$stmt->execute([$name, strtolower($username), $email, $phone, password_hash($password, PASSWORD_DEFAULT), $role]);
echo "OK: $role account '" . strtolower($username) . "' is ready.\n";
