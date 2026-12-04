<?php
/**
 * Pickup time slots. Capacity is counted per day.
 *   GET  slots.php                                         -> slots with today's order count and whether they are still open
 *   POST slots.php {action:'save', slot:{id?, time, cutoffTime, capacity}}    [admin]
 *   POST slots.php {action:'delete', id}                                       [admin]
 */

declare(strict_types=1);
require_once __DIR__ . '/_bootstrap.php';

function slot_rows(): array
{
    $stmt = db()->prepare(
        "SELECT s.*, COUNT(o.id) AS current_orders
         FROM time_slots s
         LEFT JOIN orders o ON o.slot_id = s.id AND o.order_date = CURDATE() AND o.status <> 'Cancelled'
         WHERE s.is_active = 1
         GROUP BY s.id ORDER BY s.slot_time"
    );
    $stmt->execute();
    $now = date('H:i:s');
    return array_map(fn($s) => [
        'id' => (string)$s['id'],
        'time' => date('h:i A', strtotime($s['slot_time'])),
        'cutoffTime' => date('h:i A', strtotime($s['cutoff_time'])),
        'rawTime' => substr($s['slot_time'], 0, 5),
        'rawCutoff' => substr($s['cutoff_time'], 0, 5),
        'capacity' => (int)$s['capacity'],
        'currentOrders' => (int)$s['current_orders'],
        'isOpen' => $now <= $s['cutoff_time'],
    ], $stmt->fetchAll());
}

if (method() === 'GET') {
    require_user();
    json_out(slot_rows());
}

if (method() !== 'POST') throw new ApiError('Method not allowed', 405);
require_user('admin');
$in = body();
$action = $in['action'] ?? '';

if ($action === 'save') {
    $slot = $in['slot'] ?? [];
    $time = str_param($slot, 'time', 8);
    $cutoff = str_param($slot, 'cutoffTime', 8);
    foreach ([$time, $cutoff] as $t) {
        if (!preg_match('/^\d{2}:\d{2}$/', $t)) throw new ApiError('Times must be in HH:MM (24-hour) format.');
    }
    if ($cutoff > $time) throw new ApiError('Cutoff time must be before the pickup time.');
    $capacity = max(1, int_param($slot, 'capacity', 20));

    if (!empty($slot['id'])) {
        db()->prepare('UPDATE time_slots SET slot_time = ?, cutoff_time = ?, capacity = ? WHERE id = ?')
            ->execute([$time, $cutoff, $capacity, (int)$slot['id']]);
    } else {
        db()->prepare('INSERT INTO time_slots (slot_time, cutoff_time, capacity) VALUES (?, ?, ?)')
            ->execute([$time, $cutoff, $capacity]);
    }
    json_out(slot_rows());
}

if ($action === 'delete') {
    // Soft delete so past orders keep their slot.
    db()->prepare('UPDATE time_slots SET is_active = 0 WHERE id = ?')->execute([int_param($in, 'id')]);
    json_out(slot_rows());
}

throw new ApiError('Unknown action');
