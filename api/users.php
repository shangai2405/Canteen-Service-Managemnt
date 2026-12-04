<?php
/**
 * Student account management (admin only).
 *   GET  users.php                                   -> { pending: [...], students: [...] }
 *   POST users.php {action:'approve'|'reject', userId}
 */

declare(strict_types=1);
require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/_notify.php';

require_user('admin');

if (method() === 'GET') {
    $rows = db()->query(
        "SELECT id, name, username, email, phone, status, wallet_balance, created_at
         FROM users WHERE role = 'student' AND status IN ('pending','approved') ORDER BY created_at DESC"
    )->fetchAll();
    $map = fn($u) => [
        'id' => (int)$u['id'],
        'name' => $u['name'],
        'username' => $u['username'],
        'email' => $u['email'],
        'phone' => $u['phone'],
        'walletBalance' => (float)$u['wallet_balance'],
        'timestamp' => date('d M Y, h:i A', strtotime($u['created_at'])),
    ];
    json_out([
        'pending' => array_values(array_map($map, array_filter($rows, fn($u) => $u['status'] === 'pending'))),
        'students' => array_values(array_map($map, array_filter($rows, fn($u) => $u['status'] === 'approved'))),
    ]);
}

if (method() !== 'POST') throw new ApiError('Method not allowed', 405);

$in = body();
$userId = int_param($in, 'userId');
$action = $in['action'] ?? '';
if (!in_array($action, ['approve', 'reject'], true)) throw new ApiError('Unknown action');

$stmt = db()->prepare("SELECT * FROM users WHERE id = ? AND role = 'student'");
$stmt->execute([$userId]);
$user = $stmt->fetch();
if (!$user) throw new ApiError('User not found', 404);

$status = $action === 'approve' ? 'approved' : 'rejected';
db()->prepare('UPDATE users SET status = ? WHERE id = ?')->execute([$status, $userId]);

if ($action === 'approve') {
    send_email(
        $user['email'],
        'Your SmartCanteen account is approved',
        "Hi {$user['name']},\n\nYour SmartCanteen registration has been approved. You can now sign in with the username '{$user['username']}' and the password you chose.\n\nHappy ordering!"
    );
    send_sms($user['phone'], "Hi {$user['name']}, your SmartCanteen account is approved. You can sign in now.");
}

json_out(['success' => true]);
