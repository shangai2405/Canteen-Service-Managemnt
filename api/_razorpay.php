<?php
/** Minimal Razorpay Orders API client (no SDK needed). Docs: https://razorpay.com/docs/api/orders/ */

declare(strict_types=1);

function razorpay_enabled(): bool
{
    return (bool)(config('RAZORPAY_KEY_ID') && config('RAZORPAY_KEY_SECRET'));
}

/** Create a Razorpay order for an amount in rupees. Returns the Razorpay order id. */
function razorpay_create_order(float $amountRupees, string $receipt): string
{
    $ch = curl_init('https://api.razorpay.com/v1/orders');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 10,
        CURLOPT_USERPWD => config('RAZORPAY_KEY_ID') . ':' . config('RAZORPAY_KEY_SECRET'),
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode([
            'amount' => (int)round($amountRupees * 100),
            'currency' => 'INR',
            'receipt' => $receipt,
        ]),
    ]);
    $res = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $data = $res ? json_decode($res, true) : null;
    if ($code >= 300 || empty($data['id'])) {
        error_log('[SmartCanteen] Razorpay order failed: ' . $res);
        throw new ApiError('Could not start online payment. Try another payment method.', 502);
    }
    return $data['id'];
}

function razorpay_verify_signature(string $gatewayOrderId, string $paymentId, string $signature): bool
{
    $expected = hash_hmac('sha256', $gatewayOrderId . '|' . $paymentId, (string)config('RAZORPAY_KEY_SECRET'));
    return hash_equals($expected, $signature);
}
