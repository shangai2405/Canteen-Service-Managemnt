<?php
declare(strict_types=1);

const MENU_SELECT = "SELECT m.*, COALESCE(r.avg_rating, 0) AS avg_rating, COALESCE(r.cnt, 0) AS rating_count
    FROM menu m
    LEFT JOIN (SELECT menu_item_id, AVG(rating) AS avg_rating, COUNT(*) AS cnt FROM ratings GROUP BY menu_item_id) r
      ON r.menu_item_id = m.id";

function menu_row(array $m): array
{
    return [
        'id' => (int)$m['id'],
        'name' => $m['name'],
        'category' => $m['category'],
        'price' => (float)$m['price'],
        'calories' => (int)$m['calories'],
        'protein' => $m['protein'],
        'image' => $m['image'],
        'description' => (string)$m['description'],
        'popularity' => (int)$m['popularity'],
        'stock' => (int)$m['stock'],
        'isVeg' => (bool)$m['is_veg'],
        'allergens' => $m['allergens'],
        'isSpecial' => (bool)$m['is_special'],
        'isActive' => (bool)$m['is_active'],
        'avgRating' => round((float)$m['avg_rating'], 1),
        'ratingCount' => (int)$m['rating_count'],
    ];
}
