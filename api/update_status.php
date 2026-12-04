<?php
/**
 * Kitchen status changes (counter/admin).
 *   POST update_status.php {orderId, status, prepTime?}
 * Allowed flow: Placed -> Approved -> Preparing -> Ready -> Collected.
 * Marking "Collected" on a pay-at-counter order also marks it as paid.
 */

declare(strict_types=1);
require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/_orders.php';
require_once __DIR__ . '/_notify.php';

require_user('counter', 'admin');
if (method() !== 'POST') throw new ApiError('Method not allowed', 405);

$in = body();
$orderId = int_param($in, 'orderId');
$next = (string)($in['status'] ?? '');

$flow = ['Placed' => 'Approved', 'Approved' => 'Preparing', 'Preparing' => 'Ready', 'Ready' => 'Collected'];

$pdo = db();
$stmt = $pdo->prepare('SELECT * FROM orders WHERE id = ?');
$stmt->execute([$orderId]);
$order = $stmt->fetch();
if (!$order) throw new ApiError("Order #$orderId was not found.", 404);
if ($order['status'] === 'Collected') throw new ApiError("Order #$orderId has already been collected.", 409);
if (($flow[$order['status']] ?? null) !== $next) {
    throw new ApiError("Order #$orderId is {$order['status']}; it can't move to $next.", 409);
}
if ($order['payment_method'] === 'razorpay' && $order['payment_status'] !== 'Success') {
    throw new ApiError("Order #$orderId has not been paid online yet.", 409);
}

if ($next === 'Approved') {
    $prep = max(1, min(120, int_param($in, 'prepTime', 5)));
    $pdo->prepare('UPDATE orders SET status = ?, prep_time = ?, approved_at = NOW() WHERE id = ?')->execute([$next, $prep, $orderId]);
} elseif ($next === 'Collected' && $order['payment_method'] === 'counter') {
    $pdo->prepare("UPDATE orders SET status = ?, payment_status = 'Success', payment_id = ? WHERE id = ?")
        ->execute([$next, "COUNTER-$orderId", $orderId]);
} else {
    $pdo->prepare('UPDATE orders SET status = ? WHERE id = ?')->execute([$next, $orderId]);
}

notify_order_status($orderId, $next);
json_out(['order' => fetch_order($orderId)]);
