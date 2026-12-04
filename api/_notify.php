<?php
/**
 * Outbound notifications: Twilio SMS and plain email. Both are optional and silently skipped
 * when not configured, so the order flow never breaks because of a notification.
 */

declare(strict_types=1);

function send_sms(string $to, string $body): bool
{
    $sid = config('TWILIO_ACCOUNT_SID');
    $token = config('TWILIO_AUTH_TOKEN');
    $from = config('TWILIO_FROM_NUMBER');
    if (!$sid || !$token || !$from || $to === '') return false;

    $ch = curl_init("https://api.twilio.com/2010-04-01/Accounts/$sid/Messages.json");
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 8,
        CURLOPT_USERPWD => "$sid:$token",
        CURLOPT_POSTFIELDS => http_build_query(['From' => $from, 'To' => $to, 'Body' => $body]),
    ]);
    $res = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($res === false || $code >= 300) {
        error_log("[SmartCanteen] SMS to $to failed (HTTP $code)");
        return false;
    }
    return true;
}

function send_email(string $to, string $subject, string $body): bool
{
    $from = config('MAIL_FROM');
    if (!$from || $to === '') return false;
    $headers = "From: SmartCanteen <$from>\r\nContent-Type: text/plain; charset=utf-8";
    return @mail($to, $subject, $body, $headers);
}

/** Send the status SMS for an order to its owner. */
function notify_order_status(int $orderId, string $status): void
{
    $stmt = db()->prepare(
        "SELECT o.id, u.name, u.phone, TIME_FORMAT(s.slot_time, '%h:%i %p') AS slot
         FROM orders o JOIN users u ON u.id = o.user_id JOIN time_slots s ON s.id = o.slot_id
         WHERE o.id = ?"
    );
    $stmt->execute([$orderId]);
    $o = $stmt->fetch();
    if (!$o || !$o['phone']) return;

    $name = $o['name'];
    $messages = [
        'Approved' => "Hi $name, your SmartCanteen order #$orderId is approved and in the queue.",
        'Preparing' => "Hi $name, order #$orderId is now being prepared.",
        'Ready' => "Good news $name! Order #$orderId is ready for pickup ({$o['slot']}). Show your QR code at the counter.",
        'Collected' => "Thanks $name! Order #$orderId was collected. Enjoy your meal!",
        'Cancelled' => "Hi $name, order #$orderId was cancelled. Any wallet payment has been refunded.",
    ];
    if (isset($messages[$status])) send_sms($o['phone'], $messages[$status]);
}
