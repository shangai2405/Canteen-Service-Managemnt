<?php
/**
 * Authentication.
 *   GET  auth.php                     -> { user } current session user, or { user: null }
 *   POST auth.php {action:'login', username, password}
 *   POST auth.php {action:'register', name, username, email, phone, password}  -> pending admin approval
 *   POST auth.php {action:'logout'}
 */

declare(strict_types=1);
require_once __DIR__ . '/_bootstrap.php';

if (method() === 'GET') {
    json_out(['user' => current_user()]);
}

if (method() !== 'POST') throw new ApiError('Method not allowed', 405);

$in = body();
$action = $in['action'] ?? '';

if ($action === 'login') {
    start_session();
    // Basic brute-force throttle per session.
    $_SESSION['fails'] = $_SESSION['fails'] ?? 0;
    if ($_SESSION['fails'] >= 5 && time() - ($_SESSION['last_fail'] ?? 0) < 300) {
        throw new ApiError('Too many failed attempts. Try again in 5 minutes.', 429);
    }

    $username = strtolower(str_param($in, 'username', 60));
    $password = (string)($in['password'] ?? '');

    $stmt = db()->prepare('SELECT * FROM users WHERE LOWER(username) = ?');
    $stmt->execute([$username]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password_hash'])) {
        $_SESSION['fails']++;
        $_SESSION['last_fail'] = time();
        throw new ApiError('Invalid username or password.', 401);
    }
    if ($user['status'] === 'pending') throw new ApiError('Your account is still waiting for admin approval.', 403);
    if ($user['status'] === 'rejected') throw new ApiError('Your registration was not approved. Please contact the canteen.', 403);

    session_regenerate_id(true);
    $_SESSION['uid'] = (int)$user['id'];
    $_SESSION['fails'] = 0;
    json_out(['user' => public_user($user)]);
}

if ($action === 'register') {
    $name = str_param($in, 'name', 120);
    $username = strtolower(str_param($in, 'username', 60));
    $email = str_param($in, 'email', 190);
    $phone = str_param($in, 'phone', 30);
    $password = (string)($in['password'] ?? '');

    if (!preg_match('/^[a-z0-9_.]{3,60}$/', $username)) {
        throw new ApiError('Username must be 3+ characters: letters, numbers, dot or underscore.');
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) throw new ApiError('Please enter a valid email address.');
    if (strlen($password) < 6) throw new ApiError('Password must be at least 6 characters long.');

    $exists = db()->prepare('SELECT 1 FROM users WHERE LOWER(username) = ?');
    $exists->execute([$username]);
    if ($exists->fetch()) throw new ApiError('That username is already taken.', 409);

    $stmt = db()->prepare(
        "INSERT INTO users (name, username, email, phone, password_hash, role, status) VALUES (?, ?, ?, ?, ?, 'student', 'pending')"
    );
    $stmt->execute([$name, $username, $email, $phone, password_hash($password, PASSWORD_DEFAULT)]);
    json_out(['success' => true]);
}

if ($action === 'logout') {
    start_session();
    $_SESSION = [];
    session_destroy();
    json_out(['success' => true]);
}

throw new ApiError('Unknown action');
