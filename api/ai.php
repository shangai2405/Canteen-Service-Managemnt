<?php
/**
 * Nutri-Bot: proxies chat to Google Gemini so the API key never reaches the browser.
 *   POST ai.php {message, history?: [{role:'user'|'bot', text}]}  -> { reply }
 */

declare(strict_types=1);
require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/_menu.php';

require_user();
if (method() !== 'POST') throw new ApiError('Method not allowed', 405);

$key = config('GEMINI_API_KEY');
if (!$key) throw new ApiError('Nutri-Bot is not set up yet (missing GEMINI_API_KEY).', 503);

// Simple per-session rate limit: 20 messages per 10 minutes.
start_session();
$now = time();
$_SESSION['ai_calls'] = array_values(array_filter($_SESSION['ai_calls'] ?? [], fn($t) => $t > $now - 600));
if (count($_SESSION['ai_calls']) >= 20) throw new ApiError('Nutri-Bot needs a short break. Try again in a few minutes.', 429);
$_SESSION['ai_calls'][] = $now;
session_write_close();

$in = body();
$message = str_param($in, 'message', 1000);

$menuLines = array_map(function ($row) {
    $m = menu_row($row);
    return sprintf(
        '%s (%s, %s): ₹%s, %d kcal, protein %s%s%s',
        $m['name'], $m['category'], $m['isVeg'] ? 'veg' : 'non-veg', $m['price'], $m['calories'], $m['protein'],
        $m['allergens'] ? ', allergens: ' . $m['allergens'] : '',
        $m['stock'] > 0 ? '' : ' [SOLD OUT]'
    );
}, db()->query(MENU_SELECT . ' WHERE m.is_active = 1')->fetchAll());

$system = "You are the SmartCanteen Nutri-Bot. Help students make healthy food choices from the canteen menu.\n"
    . "Current menu:\n" . implode("\n", $menuLines) . "\n\nGuidelines:\n"
    . "1. Be friendly, concise and practical (under 120 words unless asked for more).\n"
    . "2. Recommend items ONLY from the menu above, and never sold-out items.\n"
    . "3. For calorie or budget goals (e.g. under 500 kcal or under ₹150), suggest the best combination and show the totals.\n"
    . "4. Highlight high-protein options for fitness questions and respect veg/non-veg and allergy needs.\n"
    . "5. Use plain text, no markdown tables.";

$contents = [];
foreach (array_slice(is_array($in['history'] ?? null) ? $in['history'] : [], -10) as $h) {
    $text = mb_substr(trim((string)($h['text'] ?? '')), 0, 1000);
    if ($text === '') continue;
    $contents[] = ['role' => ($h['role'] ?? '') === 'bot' ? 'model' : 'user', 'parts' => [['text' => $text]]];
}
$contents[] = ['role' => 'user', 'parts' => [['text' => $message]]];

$model = config('GEMINI_MODEL', 'gemini-flash-latest');
$ch = curl_init("https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent");
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 30,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json', "x-goog-api-key: $key"],
    CURLOPT_POSTFIELDS => json_encode([
        'system_instruction' => ['parts' => [['text' => $system]]],
        'contents' => $contents,
    ]),
]);
$res = curl_exec($ch);
$code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

$data = $res ? json_decode($res, true) : null;
$reply = $data['candidates'][0]['content']['parts'][0]['text'] ?? null;
if ($code >= 300 || !$reply) {
    error_log("[SmartCanteen] Gemini error (HTTP $code): " . substr((string)$res, 0, 500));
    throw new ApiError('Nutri-Bot could not answer right now. Please try again.', 502);
}
json_out(['reply' => trim($reply)]);
