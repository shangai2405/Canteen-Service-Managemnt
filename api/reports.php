<?php
/**
 * Sales reports (admin).
 *   GET reports.php?days=14              -> JSON summary
 *   GET reports.php?days=14&format=csv   -> CSV download of every order line in the period
 */

declare(strict_types=1);
require_once __DIR__ . '/_bootstrap.php';

require_user('admin');
$days = max(1, min(365, (int)($_GET['days'] ?? 14)));
$pdo = db();
$since = date('Y-m-d', strtotime('-' . ($days - 1) . ' days'));
$valid = "o.status <> 'Cancelled' AND NOT (o.payment_method = 'razorpay' AND o.payment_status <> 'Success')";

if (($_GET['format'] ?? '') === 'csv') {
    header('Content-Type: text/csv; charset=utf-8');
    header("Content-Disposition: attachment; filename=\"smartcanteen-orders-$since-to-" . date('Y-m-d') . '.csv"');
    $stmt = $pdo->prepare(
        "SELECT o.id, o.order_date, TIME_FORMAT(s.slot_time, '%H:%i') AS slot, u.username, u.name, o.status,
                o.payment_method, o.payment_status, m.name AS item, oi.quantity, oi.unit_price, oi.quantity * oi.unit_price AS line_total
         FROM orders o JOIN users u ON u.id = o.user_id JOIN time_slots s ON s.id = o.slot_id
         JOIN order_items oi ON oi.order_id = o.id JOIN menu m ON m.id = oi.menu_item_id
         WHERE o.order_date >= ? ORDER BY o.id"
    );
    $stmt->execute([$since]);
    $out = fopen('php://output', 'w');
    fputcsv($out, ['Order ID', 'Date', 'Slot', 'Username', 'Name', 'Status', 'Payment method', 'Payment status', 'Item', 'Qty', 'Unit price', 'Line total']);
    foreach ($stmt->fetchAll(PDO::FETCH_NUM) as $row) fputcsv($out, $row);
    fclose($out);
    exit;
}

$q = function (string $sql, array $p = []) use ($pdo) {
    $s = $pdo->prepare($sql);
    $s->execute($p);
    return $s->fetchAll();
};

$totals = $q("SELECT COALESCE(SUM(o.total),0) AS revenue, COUNT(*) AS orders FROM orders o WHERE o.order_date >= ? AND $valid", [$since])[0];
$today = $q("SELECT COALESCE(SUM(o.total),0) AS revenue, COUNT(*) AS orders FROM orders o WHERE o.order_date = CURDATE() AND $valid")[0];

$daily = $q("SELECT o.order_date AS date, SUM(o.total) AS revenue, COUNT(*) AS orders FROM orders o
             WHERE o.order_date >= ? AND $valid GROUP BY o.order_date ORDER BY o.order_date", [$since]);
// Fill missing days with zero so the chart has a continuous axis.
$byDate = [];
foreach ($daily as $d) $byDate[$d['date']] = $d;
$dailyFull = [];
for ($i = $days - 1; $i >= 0; $i--) {
    $d = date('Y-m-d', strtotime("-$i days"));
    $dailyFull[] = ['date' => $d, 'revenue' => (float)($byDate[$d]['revenue'] ?? 0), 'orders' => (int)($byDate[$d]['orders'] ?? 0)];
}

$topItems = $q("SELECT m.id, m.name, SUM(oi.quantity) AS qty, SUM(oi.quantity * oi.unit_price) AS revenue
                FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN menu m ON m.id = oi.menu_item_id
                WHERE o.order_date >= ? AND $valid GROUP BY m.id, m.name ORDER BY qty DESC LIMIT 8", [$since]);

$slots = $q("SELECT TIME_FORMAT(s.slot_time, '%h:%i %p') AS slot, COUNT(o.id) AS orders, ROUND(COUNT(o.id) / ?, 1) AS avg_per_day, s.capacity
             FROM time_slots s LEFT JOIN orders o ON o.slot_id = s.id AND o.order_date >= ? AND $valid
             WHERE s.is_active = 1 GROUP BY s.id ORDER BY s.slot_time", [$days, $since]);

$payments = $q("SELECT o.payment_method AS method, COUNT(*) AS orders, SUM(o.total) AS revenue FROM orders o
                WHERE o.order_date >= ? AND $valid GROUP BY o.payment_method", [$since]);

$cancelled = (int)$q("SELECT COUNT(*) AS c FROM orders o WHERE o.order_date >= ? AND o.status = 'Cancelled'", [$since])[0]['c'];

$ratings = $q("SELECT m.name, ROUND(AVG(r.rating),1) AS avg_rating, COUNT(*) AS count FROM ratings r JOIN menu m ON m.id = r.menu_item_id
               GROUP BY m.id, m.name HAVING count >= 1 ORDER BY avg_rating DESC, count DESC LIMIT 8");

$lowStock = $q("SELECT id, name, stock FROM menu WHERE is_active = 1 AND stock <= 5 ORDER BY stock");

$pendingUsers = (int)$q("SELECT COUNT(*) AS c FROM users WHERE status = 'pending'")[0]['c'];

json_out([
    'days' => $days,
    'revenue' => (float)$totals['revenue'],
    'orders' => (int)$totals['orders'],
    'avgOrderValue' => $totals['orders'] ? round($totals['revenue'] / $totals['orders'], 2) : 0,
    'todayRevenue' => (float)$today['revenue'],
    'todayOrders' => (int)$today['orders'],
    'cancelled' => $cancelled,
    'pendingUsers' => $pendingUsers,
    'daily' => $dailyFull,
    'topItems' => array_map(fn($r) => ['id' => (int)$r['id'], 'name' => $r['name'], 'qty' => (int)$r['qty'], 'revenue' => (float)$r['revenue']], $topItems),
    'slots' => array_map(fn($r) => ['slot' => $r['slot'], 'orders' => (int)$r['orders'], 'avgPerDay' => (float)$r['avg_per_day'], 'capacity' => (int)$r['capacity']], $slots),
    'payments' => array_map(fn($r) => ['method' => $r['method'], 'orders' => (int)$r['orders'], 'revenue' => (float)$r['revenue']], $payments),
    'ratings' => array_map(fn($r) => ['name' => $r['name'], 'avgRating' => (float)$r['avg_rating'], 'count' => (int)$r['count']], $ratings),
    'lowStock' => array_map(fn($r) => ['id' => (int)$r['id'], 'name' => $r['name'], 'stock' => (int)$r['stock']], $lowStock),
]);
