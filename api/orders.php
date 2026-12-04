<?php
/**
 * Orders.
 *   GET  orders.php            -> student: own orders; counter/admin: today's orders plus anything still open
 *   POST orders.php {action:'create', slotId, paymentMethod:'counter'|'wallet'|'razorpay', items:[{id, quantity}]}
 *   POST orders.php {action:'verify_payment', orderId, razorpay_payment_id, razorpay_signature}
 *   POST orders.php {action:'cancel', orderId}
 *
 * Prices, slot capacity, cutoff times and stock are all checked here on the server.
 */

declare(strict_types=1);
require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/_orders.php';
require_once __DIR__ . '/_razorpay.php';
require_once __DIR__ . '/_notify.php';

$user = require_user();

if (method() === 'GET') {
    if ($user['role'] === 'student') {
        json_out(fetch_orders('o.user_id = ?', [$user['id']], 'LIMIT 50'));
    }
    // Staff: hide online orders that were never paid.
    json_out(fetch_orders(
        "(o.order_date = CURDATE() OR o.status NOT IN ('Collected','Cancelled'))
         AND NOT (o.payment_method = 'razorpay' AND o.payment_status <> 'Success')",
        [],
        'LIMIT 300'
    ));
}

if (method() !== 'POST') throw new ApiError('Method not allowed', 405);
$in = body();
$action = $in['action'] ?? '';
$pdo = db();

if ($action === 'create') {
    if ($user['role'] !== 'student') throw new ApiError('Only students can place orders.', 403);

    $slotId = int_param($in, 'slotId');
    $method = $in['paymentMethod'] ?? '';
    if (!in_array($method, ['counter', 'wallet', 'razorpay'], true)) throw new ApiError('Choose a payment method.');
    if ($method === 'razorpay' && !razorpay_enabled()) throw new ApiError('Online payment is not set up yet.');

    $items = $in['items'] ?? [];
    if (!is_array($items) || !$items) throw new ApiError('Your basket is empty.');
    $qtyById = [];
    foreach ($items as $it) {
        $id = (int)($it['id'] ?? 0);
        $qty = (int)($it['quantity'] ?? 0);
        if ($id <= 0 || $qty <= 0 || $qty > 20) throw new ApiError('Invalid basket item.');
        $qtyById[$id] = ($qtyById[$id] ?? 0) + $qty;
    }

    $pdo->beginTransaction();
    try {
        // Lock the slot row so two students can't take the last place at the same time.
        $slotStmt = $pdo->prepare('SELECT * FROM time_slots WHERE id = ? AND is_active = 1 FOR UPDATE');
        $slotStmt->execute([$slotId]);
        $slot = $slotStmt->fetch();
        if (!$slot) throw new ApiError('That pickup slot no longer exists.');
        if (date('H:i:s') > $slot['cutoff_time']) {
            throw new ApiError('Ordering for the ' . date('h:i A', strtotime($slot['slot_time'])) . ' slot closed at ' . date('h:i A', strtotime($slot['cutoff_time'])) . '.');
        }
        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM orders WHERE slot_id = ? AND order_date = CURDATE() AND status <> 'Cancelled'");
        $countStmt->execute([$slotId]);
        if ((int)$countStmt->fetchColumn() >= (int)$slot['capacity']) throw new ApiError('That pickup slot is full. Please pick another.');

        // Lock menu rows, check stock, compute the total from server prices.
        $menuStmt = $pdo->prepare('SELECT id, name, price, stock, is_active FROM menu WHERE id = ? FOR UPDATE');
        $total = 0.0;
        $lines = [];
        foreach ($qtyById as $id => $qty) {
            $menuStmt->execute([$id]);
            $m = $menuStmt->fetch();
            if (!$m || !$m['is_active']) throw new ApiError('An item in your basket is no longer available.');
            if ((int)$m['stock'] < $qty) throw new ApiError("Only {$m['stock']} left of {$m['name']}.");
            $total += (float)$m['price'] * $qty;
            $lines[] = [$id, $qty, (float)$m['price']];
        }

        $paymentStatus = 'Pending';
        if ($method === 'wallet') {
            $balStmt = $pdo->prepare('SELECT wallet_balance FROM users WHERE id = ? FOR UPDATE');
            $balStmt->execute([$user['id']]);
            $balance = (float)$balStmt->fetchColumn();
            if ($balance < $total) throw new ApiError(sprintf('Not enough wallet balance (₹%.2f available).', $balance));
            $paymentStatus = 'Success';
        }

        $pdo->prepare(
            'INSERT INTO orders (user_id, slot_id, order_date, total, payment_method, payment_status) VALUES (?, ?, CURDATE(), ?, ?, ?)'
        )->execute([$user['id'], $slotId, $total, $method, $paymentStatus]);
        $orderId = (int)$pdo->lastInsertId();

        $itemIns = $pdo->prepare('INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price) VALUES (?, ?, ?, ?)');
        $stockUpd = $pdo->prepare('UPDATE menu SET stock = stock - ?, popularity = popularity + ? WHERE id = ?');
        foreach ($lines as [$id, $qty, $price]) {
            $itemIns->execute([$orderId, $id, $qty, $price]);
            $stockUpd->execute([$qty, $qty, $id]);
        }

        if ($method === 'wallet') {
            $pdo->prepare('UPDATE users SET wallet_balance = wallet_balance - ? WHERE id = ?')->execute([$total, $user['id']]);
            $pdo->prepare("INSERT INTO wallet_transactions (user_id, amount, type, reference) VALUES (?, ?, 'order', ?)")
                ->execute([$user['id'], -$total, "Order #$orderId"]);
            $pdo->prepare('UPDATE orders SET payment_id = ? WHERE id = ?')->execute(["WALLET-$orderId", $orderId]);
        }

        $gateway = null;
        if ($method === 'razorpay') {
            $gatewayOrderId = razorpay_create_order($total, "SC-$orderId");
            $pdo->prepare('UPDATE orders SET gateway_order_id = ? WHERE id = ?')->execute([$gatewayOrderId, $orderId]);
            $gateway = [
                'keyId' => config('RAZORPAY_KEY_ID'),
                'orderId' => $gatewayOrderId,
                'amount' => (int)round($total * 100),
                'currency' => 'INR',
            ];
        }

        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }

    json_out(['order' => fetch_order($orderId), 'razorpay' => $gateway]);
}

if ($action === 'verify_payment') {
    $orderId = int_param($in, 'orderId');
    $paymentId = str_param($in, 'razorpay_payment_id', 100);
    $signature = str_param($in, 'razorpay_signature', 200);

    $stmt = $pdo->prepare("SELECT * FROM orders WHERE id = ? AND user_id = ? AND payment_method = 'razorpay'");
    $stmt->execute([$orderId, $user['id']]);
    $order = $stmt->fetch();
    if (!$order) throw new ApiError('Order not found', 404);
    if (!razorpay_verify_signature((string)$order['gateway_order_id'], $paymentId, $signature)) {
        $pdo->prepare("UPDATE orders SET payment_status = 'Failed' WHERE id = ?")->execute([$orderId]);
        throw new ApiError('Payment could not be verified. If money was deducted, show this order at the counter.', 400);
    }
    $pdo->prepare("UPDATE orders SET payment_status = 'Success', payment_id = ? WHERE id = ?")->execute([$paymentId, $orderId]);
    json_out(['order' => fetch_order($orderId)]);
}

if ($action === 'cancel') {
    $orderId = int_param($in, 'orderId');
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare('SELECT * FROM orders WHERE id = ? FOR UPDATE');
        $stmt->execute([$orderId]);
        $order = $stmt->fetch();
        if (!$order) throw new ApiError('Order not found', 404);

        $isOwner = (int)$order['user_id'] === $user['id'];
        if ($user['role'] === 'student') {
            if (!$isOwner) throw new ApiError('Order not found', 404);
            if ($order['status'] !== 'Placed') throw new ApiError('This order is already being handled by the kitchen and can no longer be cancelled.');
            if ($order['payment_method'] === 'razorpay' && $order['payment_status'] === 'Success') {
                throw new ApiError('Paid online orders can be cancelled at the counter (refunds are handled by the canteen).');
            }
        } elseif (in_array($order['status'], ['Collected', 'Cancelled'], true)) {
            throw new ApiError('This order can no longer be cancelled.');
        }

        $pdo->prepare("UPDATE orders SET status = 'Cancelled' WHERE id = ?")->execute([$orderId]);
        release_order($order);
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
    if ($user['role'] !== 'student') notify_order_status($orderId, 'Cancelled');
    json_out(['order' => fetch_order($orderId)]);
}

throw new ApiError('Unknown action');
