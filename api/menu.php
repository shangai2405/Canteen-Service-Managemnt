<?php
/**
 * Menu.
 *   GET  menu.php                         -> active items (admin/counter also get hidden items)
 *   POST menu.php {action:'save', item}   -> create (no id) or update (with id)      [admin]
 *   POST menu.php {action:'stock', id, stock}                                         [admin, counter]
 */

declare(strict_types=1);
require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/_menu.php';

if (method() === 'GET') {
    $user = require_user();
    $sql = MENU_SELECT . ($user['role'] === 'student' ? ' WHERE m.is_active = 1' : '') . ' ORDER BY m.is_special DESC, m.popularity DESC';
    json_out(array_map('menu_row', db()->query($sql)->fetchAll()));
}

if (method() !== 'POST') throw new ApiError('Method not allowed', 405);
$in = body();
$action = $in['action'] ?? '';

if ($action === 'stock') {
    require_user('admin', 'counter');
    $stock = max(0, int_param($in, 'stock'));
    db()->prepare('UPDATE menu SET stock = ? WHERE id = ?')->execute([$stock, int_param($in, 'id')]);
    json_out(['success' => true]);
}

if ($action === 'save') {
    require_user('admin');
    $item = $in['item'] ?? [];
    if (!is_array($item)) throw new ApiError('Invalid item');

    $price = (float)($item['price'] ?? 0);
    if ($price <= 0) throw new ApiError('Price must be greater than zero.');

    $fields = [
        'name' => str_param($item, 'name', 120),
        'category' => str_param($item, 'category', 60),
        'price' => $price,
        'calories' => max(0, int_param($item, 'calories', 0)),
        'protein' => str_param($item, 'protein', 20, false) ?: '0g',
        'image' => str_param($item, 'image', 500, false),
        'description' => str_param($item, 'description', 2000, false),
        'stock' => max(0, int_param($item, 'stock', 0)),
        'is_veg' => !empty($item['isVeg']) ? 1 : 0,
        'allergens' => str_param($item, 'allergens', 200, false),
        'is_special' => !empty($item['isSpecial']) ? 1 : 0,
        'is_active' => array_key_exists('isActive', $item) ? (!empty($item['isActive']) ? 1 : 0) : 1,
    ];

    if (!empty($item['id'])) {
        $sets = implode(', ', array_map(fn($k) => "$k = :$k", array_keys($fields)));
        $stmt = db()->prepare("UPDATE menu SET $sets WHERE id = :id");
        $stmt->execute($fields + ['id' => (int)$item['id']]);
        $id = (int)$item['id'];
    } else {
        $cols = implode(', ', array_keys($fields));
        $vals = implode(', ', array_map(fn($k) => ":$k", array_keys($fields)));
        db()->prepare("INSERT INTO menu ($cols) VALUES ($vals)")->execute($fields);
        $id = (int)db()->lastInsertId();
    }

    $stmt = db()->prepare(MENU_SELECT . ' WHERE m.id = ?');
    $stmt->execute([$id]);
    json_out(menu_row($stmt->fetch()));
}

throw new ApiError('Unknown action');
