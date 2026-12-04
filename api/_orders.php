<?php
declare(strict_types=1);

/** Load orders (with their items) matching a WHERE clause. */
function fetch_orders(string $where, array $params = [], string $limit = ''): array
{
    $stmt = db()->prepare(
        "SELECT o.*, u.username, u.name AS customer_name, u.phone AS customer_phone, s.slot_time
         FROM orders o
         JOIN users u ON u.id = o.user_id
         JOIN time_slots s ON s.id = o.slot_id
         WHERE $where
         ORDER BY o.created_at DESC $limit"
    );
    $stmt->execute($params);
    $orders = $stmt->fetchAll();
    if (!$orders) return [];

    $ids = array_column($orders, 'id');
    $in = implode(',', array_fill(0, count($ids), '?'));
    $itemStmt = db()->prepare(
        "SELECT oi.order_id, oi.quantity, oi.unit_price, m.id, m.name, m.category, m.image, m.calories, m.protein
         FROM order_items oi JOIN menu m ON m.id = oi.menu_item_id
         WHERE oi.order_id IN ($in)"
    );
    $itemStmt->execute($ids);
    $itemsByOrder = [];
    foreach ($itemStmt->fetchAll() as $it) {
        $itemsByOrder[$it['order_id']][] = [
            'id' => (int)$it['id'],
            'name' => $it['name'],
            'category' => $it['category'],
            'image' => $it['image'],
            'calories' => (int)$it['calories'],
            'protein' => $it['protein'],
            'price' => (float)$it['unit_price'],
            'quantity' => (int)$it['quantity'],
        ];
    }

    return array_map(fn($o) => [
        'id' => (int)$o['id'],
        'userId' => $o['username'],
        'customerName' => $o['customer_name'],
        'customerPhone' => $o['customer_phone'],
        'total' => (float)$o['total'],
        'slotId' => (string)$o['slot_id'],
        'slot' => date('h:i A', strtotime($o['slot_time'])),
        'orderDate' => $o['order_date'],
        'status' => $o['status'],
        'prepTime' => $o['prep_time'] !== null ? (int)$o['prep_time'] : null,
        'approvedAt' => $o['approved_at'] ? date('c', strtotime($o['approved_at'])) : null,
        'timestamp' => date('d M, h:i A', strtotime($o['created_at'])),
        'items' => $itemsByOrder[$o['id']] ?? [],
        'paymentMethod' => $o['payment_method'],
        'paymentStatus' => $o['payment_status'],
        'paymentId' => $o['payment_id'] ?: ('SC-' . $o['id']),
    ], $orders);
}

function fetch_order(int $id): ?array
{
    $rows = fetch_orders('o.id = ?', [$id]);
    return $rows[0] ?? null;
}

/** Put stock back and refund wallet payments for a cancelled order. Must run inside a transaction. */
function release_order(array $orderRow): void
{
    $pdo = db();
    $items = $pdo->prepare('SELECT menu_item_id, quantity FROM order_items WHERE order_id = ?');
    $items->execute([$orderRow['id']]);
    $restock = $pdo->prepare('UPDATE menu SET stock = stock + ?, popularity = GREATEST(0, popularity - ?) WHERE id = ?');
    foreach ($items->fetchAll() as $it) {
        $restock->execute([$it['quantity'], $it['quantity'], $it['menu_item_id']]);
    }
    if ($orderRow['payment_method'] === 'wallet' && $orderRow['payment_status'] === 'Success') {
        $pdo->prepare('UPDATE users SET wallet_balance = wallet_balance + ? WHERE id = ?')
            ->execute([$orderRow['total'], $orderRow['user_id']]);
        $pdo->prepare("INSERT INTO wallet_transactions (user_id, amount, type, reference) VALUES (?, ?, 'refund', ?)")
            ->execute([$orderRow['user_id'], $orderRow['total'], 'Order #' . $orderRow['id']]);
    }
}
