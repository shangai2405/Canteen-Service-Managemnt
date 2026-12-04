<?php
/**
 * Prepaid canteen wallet.
 *   GET  wallet.php                                 -> student: { balance, transactions }
 *   GET  wallet.php?userId=12                       -> admin: same for a student
 *   POST wallet.php {userId, amount, note?}         -> admin: top up (positive) or correct (negative)
 * Students top up by paying cash/UPI at the counter; the admin records it here.
 */

declare(strict_types=1);
require_once __DIR__ . '/_bootstrap.php';

$user = require_user();
$pdo = db();

function wallet_info(int $userId): array
{
    $b = db()->prepare('SELECT wallet_balance FROM users WHERE id = ?');
    $b->execute([$userId]);
    $t = db()->prepare('SELECT amount, type, reference, created_at FROM wallet_transactions WHERE user_id = ? ORDER BY id DESC LIMIT 30');
    $t->execute([$userId]);
    return [
        'balance' => (float)$b->fetchColumn(),
        'transactions' => array_map(fn($r) => [
            'amount' => (float)$r['amount'],
            'type' => $r['type'],
            'reference' => $r['reference'],
            'date' => date('d M, h:i A', strtotime($r['created_at'])),
        ], $t->fetchAll()),
    ];
}

if (method() === 'GET') {
    if ($user['role'] === 'admin' && isset($_GET['userId'])) json_out(wallet_info((int)$_GET['userId']));
    json_out(wallet_info($user['id']));
}

if (method() !== 'POST') throw new ApiError('Method not allowed', 405);
require_user('admin');
$in = body();
$userId = int_param($in, 'userId');
$amount = round((float)($in['amount'] ?? 0), 2);
if ($amount == 0.0 || abs($amount) > 10000) throw new ApiError('Enter an amount between ₹1 and ₹10,000.');
$note = str_param($in, 'note', 100, false) ?: 'Counter top-up';

$pdo->beginTransaction();
try {
    $stmt = $pdo->prepare("SELECT wallet_balance FROM users WHERE id = ? AND role = 'student' FOR UPDATE");
    $stmt->execute([$userId]);
    $bal = $stmt->fetchColumn();
    if ($bal === false) throw new ApiError('Student not found', 404);
    if ((float)$bal + $amount < 0) throw new ApiError('Balance cannot go below zero.');
    $pdo->prepare('UPDATE users SET wallet_balance = wallet_balance + ? WHERE id = ?')->execute([$amount, $userId]);
    $pdo->prepare("INSERT INTO wallet_transactions (user_id, amount, type, reference, created_by) VALUES (?, ?, 'topup', ?, ?)")
        ->execute([$userId, $amount, $note, $user['id']]);
    $pdo->commit();
} catch (Throwable $e) {
    $pdo->rollBack();
    throw $e;
}
json_out(wallet_info($userId));
