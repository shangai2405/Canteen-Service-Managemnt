<?php
/**
 * Favourites and ratings for students.
 *   GET  feedback.php                                     -> { favourites: [menuId], ratings: {menuId: rating} }
 *   POST feedback.php {action:'favourite', menuItemId, on: bool}
 *   POST feedback.php {action:'rate', menuItemId, rating: 1-5, comment?}  (only for items you have collected)
 */

declare(strict_types=1);
require_once __DIR__ . '/_bootstrap.php';

$user = require_user('student');
$pdo = db();

if (method() === 'GET') {
    $f = $pdo->prepare('SELECT menu_item_id FROM favourites WHERE user_id = ?');
    $f->execute([$user['id']]);
    $r = $pdo->prepare('SELECT menu_item_id, rating FROM ratings WHERE user_id = ?');
    $r->execute([$user['id']]);
    $ratings = [];
    foreach ($r->fetchAll() as $row) $ratings[(string)$row['menu_item_id']] = (int)$row['rating'];
    json_out([
        'favourites' => array_map('intval', $f->fetchAll(PDO::FETCH_COLUMN)),
        'ratings' => (object)$ratings,
    ]);
}

if (method() !== 'POST') throw new ApiError('Method not allowed', 405);
$in = body();
$menuId = int_param($in, 'menuItemId');
$action = $in['action'] ?? '';

if ($action === 'favourite') {
    if (!empty($in['on'])) {
        $pdo->prepare('INSERT IGNORE INTO favourites (user_id, menu_item_id) VALUES (?, ?)')->execute([$user['id'], $menuId]);
    } else {
        $pdo->prepare('DELETE FROM favourites WHERE user_id = ? AND menu_item_id = ?')->execute([$user['id'], $menuId]);
    }
    json_out(['success' => true]);
}

if ($action === 'rate') {
    $rating = int_param($in, 'rating');
    if ($rating < 1 || $rating > 5) throw new ApiError('Rating must be 1 to 5 stars.');
    $comment = str_param($in, 'comment', 500, false);

    $check = $pdo->prepare(
        "SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id = o.id
         WHERE o.user_id = ? AND oi.menu_item_id = ? AND o.status = 'Collected' LIMIT 1"
    );
    $check->execute([$user['id'], $menuId]);
    if (!$check->fetch()) throw new ApiError('You can rate an item after you have collected it.', 403);

    $pdo->prepare(
        'INSERT INTO ratings (user_id, menu_item_id, rating, comment) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE rating = VALUES(rating), comment = VALUES(comment)'
    )->execute([$user['id'], $menuId, $rating, $comment]);
    json_out(['success' => true]);
}

throw new ApiError('Unknown action');
