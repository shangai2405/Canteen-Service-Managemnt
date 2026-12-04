<?php
/**
 * One-time first-run setup: creates the first admin account (and optionally a counter account).
 * Open https://your-domain/api/setup.php in a browser right after importing database/schema.sql.
 * It switches itself off as soon as an admin account exists, so it can't be used again.
 * You can still delete this file from the server afterwards for extra safety.
 */

declare(strict_types=1);
require_once __DIR__ . '/_bootstrap.php';

header('Content-Type: text/html; charset=utf-8');

$hasAdmin = (bool)db()->query("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1")->fetch();
$message = '';

if (!$hasAdmin && method() === 'POST') {
    $adminUser = strtolower(trim($_POST['admin_username'] ?? ''));
    $adminPass = (string)($_POST['admin_password'] ?? '');
    $counterUser = strtolower(trim($_POST['counter_username'] ?? ''));
    $counterPass = (string)($_POST['counter_password'] ?? '');

    if (!preg_match('/^[a-z0-9_.]{3,60}$/', $adminUser) || strlen($adminPass) < 8) {
        $message = 'Admin username must be 3+ letters/numbers and the password at least 8 characters.';
    } elseif ($counterUser !== '' && (!preg_match('/^[a-z0-9_.]{3,60}$/', $counterUser) || strlen($counterPass) < 8)) {
        $message = 'Counter username must be 3+ letters/numbers and the password at least 8 characters.';
    } else {
        $ins = db()->prepare("INSERT INTO users (name, username, email, phone, password_hash, role, status) VALUES (?, ?, '', '', ?, ?, 'approved')");
        $ins->execute(['Canteen Manager', $adminUser, password_hash($adminPass, PASSWORD_DEFAULT), 'admin']);
        if ($counterUser !== '') {
            $ins->execute(['Kitchen Counter', $counterUser, password_hash($counterPass, PASSWORD_DEFAULT), 'counter']);
        }
        $hasAdmin = true;
        $message = 'Done! Accounts created. Go to the home page and sign in.';
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>SmartCanteen setup</title>
<style>body{font-family:system-ui,sans-serif;max-width:420px;margin:40px auto;padding:0 16px;color:#0f172a}input{width:100%;padding:10px;margin:4px 0 12px;border:1px solid #cbd5e1;border-radius:8px;box-sizing:border-box}button{background:#059669;color:#fff;border:0;padding:12px 18px;border-radius:8px;font-weight:700;width:100%}.msg{background:#ecfdf5;padding:12px;border-radius:8px}</style>
</head>
<body>
<h1>SmartCanteen setup</h1>
<?php if ($message): ?><p class="msg"><?= htmlspecialchars($message) ?></p><?php endif; ?>
<?php if ($hasAdmin): ?>
  <p>Setup is complete. This page is now disabled. <a href="/">Open SmartCanteen</a></p>
<?php else: ?>
  <form method="post">
    <h3>Admin (canteen manager)</h3>
    <label>Username<input name="admin_username" required></label>
    <label>Password (8+ characters)<input name="admin_password" type="password" required minlength="8"></label>
    <h3>Counter / kitchen (optional)</h3>
    <label>Username<input name="counter_username"></label>
    <label>Password (8+ characters)<input name="counter_password" type="password"></label>
    <button>Create accounts</button>
  </form>
<?php endif; ?>
</body>
</html>
