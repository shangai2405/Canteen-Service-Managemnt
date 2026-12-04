<?php
/**
 * Copy this file to api/config.local.php and fill in your values.
 * Environment variables with the same names override anything set here.
 * Leave a value empty ('') to disable that integration.
 */
return [
    // --- Database (required) ---
    'DB_HOST' => 'localhost',
    'DB_PORT' => '3306',
    'DB_NAME' => 'smart_canteen',
    'DB_USER' => 'root',
    'DB_PASS' => '',

    // --- App ---
    'APP_TIMEZONE' => 'Asia/Kolkata',
    'APP_DEBUG' => '0',          // '1' shows raw server errors in API responses. Never enable in production.
    'CORS_ORIGIN' => '',         // Only needed if the frontend is on a different domain, e.g. 'https://canteen.example.com'

    // --- Nutri-Bot (Google Gemini). Get a key at https://aistudio.google.com/apikey ---
    'GEMINI_API_KEY' => '',
    'GEMINI_MODEL' => 'gemini-2.5-flash',

    // --- Online payments (Razorpay). Leave empty to offer only "Pay at counter" and "Canteen wallet". ---
    'RAZORPAY_KEY_ID' => '',
    'RAZORPAY_KEY_SECRET' => '',

    // --- SMS order alerts (Twilio). Leave empty to disable SMS. ---
    'TWILIO_ACCOUNT_SID' => '',
    'TWILIO_AUTH_TOKEN' => '',
    'TWILIO_FROM_NUMBER' => '',

    // --- Email (account approval notices). Uses PHP mail(); leave empty to disable. ---
    'MAIL_FROM' => '',
];
