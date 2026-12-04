<?php
/**
 * Public app settings for the frontend (no secrets).
 *   GET app.php -> { razorpayEnabled, razorpayKeyId, aiEnabled, smsEnabled }
 */

declare(strict_types=1);
require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/_razorpay.php';

json_out([
    'razorpayEnabled' => razorpay_enabled(),
    'razorpayKeyId' => razorpay_enabled() ? config('RAZORPAY_KEY_ID') : null,
    'aiEnabled' => (bool)config('GEMINI_API_KEY'),
    'smsEnabled' => (bool)(config('TWILIO_ACCOUNT_SID') && config('TWILIO_AUTH_TOKEN') && config('TWILIO_FROM_NUMBER')),
]);
