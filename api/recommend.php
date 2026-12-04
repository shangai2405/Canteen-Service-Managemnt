<?php
/**
 * Smart recommendations for students. Plain SQL scoring, no ML needed.
 *   GET recommend.php               -> "Suggested for you" (up to 6 items, each with a short reason)
 *   GET recommend.php?cart=1,4,9    -> "Goes well with your basket" (up to 3 items often ordered together)
 */

declare(strict_types=1);
require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/_menu.php';

$user = require_user('student');
$pdo = db();

$menu = [];
foreach ($pdo->query(MENU_SELECT . ' WHERE m.is_active = 1 AND m.stock > 0')->fetchAll() as $row) {
    $menu[(int)$row['id']] = menu_row($row);
}
if (!$menu) json_out([]);

// ---------- Cart upsell: items most often bought together with what's in the basket ----------
if (isset($_GET['cart'])) {
    $cartIds = array_values(array_filter(array_map('intval', explode(',', (string)$_GET['cart']))));
    if (!$cartIds) json_out([]);
    $in = implode(',', array_fill(0, count($cartIds), '?'));
    $stmt = $pdo->prepare(
        "SELECT b.menu_item_id AS id, COUNT(DISTINCT b.order_id) AS together
         FROM order_items a JOIN order_items b ON a.order_id = b.order_id AND b.menu_item_id <> a.menu_item_id
         WHERE a.menu_item_id IN ($in) AND b.menu_item_id NOT IN ($in)
         GROUP BY b.menu_item_id ORDER BY together DESC LIMIT 10"
    );
    $stmt->execute(array_merge($cartIds, $cartIds));
    $out = [];
    foreach ($stmt->fetchAll() as $r) {
        if (isset($menu[(int)$r['id']])) {
            $out[] = $menu[(int)$r['id']] + ['reason' => 'Often ordered together'];
        }
        if (count($out) >= 3) break;
    }
    // Fallback: suggest a drink or dessert if the basket has none.
    if (count($out) < 3) {
        $cartCats = array_map(fn($id) => $menu[$id]['category'] ?? '', $cartIds);
        foreach (['Beverages' => 'Add a drink?', 'Desserts' => 'Something sweet?'] as $cat => $reason) {
            if (in_array($cat, $cartCats, true)) continue;
            $pick = array_filter($menu, fn($m) => $m['category'] === $cat && !in_array($m['id'], $cartIds, true)
                && !in_array($m['id'], array_column($out, 'id'), true));
            usort($pick, fn($a, $b) => $b['popularity'] <=> $a['popularity']);
            if ($pick) $out[] = $pick[0] + ['reason' => $reason];
            if (count($out) >= 3) break;
        }
    }
    json_out(array_slice($out, 0, 3));
}

// ---------- "Suggested for you" ----------
$history = [];
$stmt = $pdo->prepare(
    "SELECT oi.menu_item_id AS id, COUNT(DISTINCT oi.order_id) AS times
     FROM order_items oi JOIN orders o ON o.id = oi.order_id
     WHERE o.user_id = ? AND o.status <> 'Cancelled' GROUP BY oi.menu_item_id"
);
$stmt->execute([$user['id']]);
foreach ($stmt->fetchAll() as $r) $history[(int)$r['id']] = (int)$r['times'];

$favs = [];
$stmt = $pdo->prepare('SELECT menu_item_id FROM favourites WHERE user_id = ?');
$stmt->execute([$user['id']]);
foreach ($stmt->fetchAll(PDO::FETCH_COLUMN) as $id) $favs[(int)$id] = true;

$hour = (int)date('G');
if ($hour < 11) {
    $timeCats = ['Beverages', 'South Indian'];
    $timeLabel = 'Great for the morning';
} elseif ($hour < 15) {
    $timeCats = ['Mains', 'Healthy'];
    $timeLabel = 'Popular at lunch';
} elseif ($hour < 18) {
    $timeCats = ['Beverages', 'Desserts', 'South Indian'];
    $timeLabel = 'Evening snack pick';
} else {
    $timeCats = ['Mains', 'Desserts'];
    $timeLabel = 'Dinner favourite';
}

$maxPop = max(array_column($menu, 'popularity')) ?: 1;
$scored = [];
foreach ($menu as $id => $m) {
    $reasons = [];
    $score = 2.0 * $m['popularity'] / $maxPop;

    if (!empty($history[$id])) {
        $score += min(6, 2 * $history[$id]);
        $reasons[] = [min(6, 2 * $history[$id]), $history[$id] > 1 ? "You've ordered this {$history[$id]} times" : 'You liked this before'];
    }
    if (!empty($favs[$id])) {
        $score += 2.5;
        $reasons[] = [2.5, 'In your favourites'];
    }
    if (in_array($m['category'], $timeCats, true)) {
        $score += 1.5;
        $reasons[] = [1.5, $timeLabel];
    }
    if ($m['isSpecial']) {
        $score += 1.8;
        $reasons[] = [1.8, "Today's special"];
    }
    if ($m['ratingCount'] > 0) {
        $score += ($m['avgRating'] - 3) * 0.6;
        if ($m['avgRating'] >= 4.3) $reasons[] = [1.2, "Rated {$m['avgRating']}★ by students"];
    }
    // Plenty of stock late in the day: nudge it so less food is wasted.
    if ($hour >= 14 && $m['stock'] >= 20) {
        $score += 0.8;
    }
    // Nearly sold out: don't push it.
    if ($m['stock'] <= 3) $score -= 1.5;

    usort($reasons, fn($a, $b) => $b[0] <=> $a[0]);
    $scored[] = $m + ['score' => round($score, 2), 'reason' => $reasons ? $reasons[0][1] : 'Student favourite'];
}

usort($scored, fn($a, $b) => $b['score'] <=> $a['score']);
json_out(array_slice($scored, 0, 6));
