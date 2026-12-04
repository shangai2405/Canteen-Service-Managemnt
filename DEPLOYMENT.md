# Deploying SmartCanteen

The app is one folder you upload to any host that runs **PHP 8.1+ and MySQL/MariaDB**:
the built React files plus the `api/` folder, on the same domain. Shared hosting (Hostinger, cPanel,
most Indian student hosting plans) works, and so does a small VPS.

You need **HTTPS** (free on almost every host). The counter's QR scanner needs it to open the camera.

---

## 1. Build the upload folder (on your computer)

```bash
npm install
npm run package
```

This creates `release/public_html/` containing `index.html`, `assets/`, the PWA files and `api/`.

## 2. Create the database (on your host)

1. In your hosting panel, open **MySQL Databases** and create a database and a user. Give the user all privileges on it. Note the host, database name, user and password.
2. Open **phpMyAdmin**, select the new database, click **Import** and upload `database/schema.sql` from this project.

## 3. Upload the files

1. Open the **File Manager** (or connect with FileZilla over FTP).
2. Go to `public_html/` (or the folder for your domain/subdomain).
3. Upload **everything inside** `release/public_html/` there, so that `public_html/index.html` and `public_html/api/` exist.

## 4. Add your settings

1. In `public_html/api/`, copy `config.example.php` to **`config.local.php`**.
2. Edit `config.local.php`:
   - `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`: from step 2 (on cPanel `DB_HOST` is usually `localhost`).
   - `GEMINI_API_KEY`: optional, turns on Nutri-Bot. Create a key at https://aistudio.google.com/apikey
   - `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`: optional, turns on UPI/card payments. Use **test keys** first from the Razorpay dashboard.
   - `TWILIO_*`: optional, sends SMS when an order is approved or ready.
   - `MAIL_FROM`: optional, emails students when their account is approved (e.g. `noreply@yourdomain.com`).
3. Leave `APP_DEBUG` at `'0'`.

Never commit `config.local.php` to GitHub. It is already in `.gitignore`.

## 5. Turn on HTTPS

In the hosting panel, enable the free SSL / Let's Encrypt certificate for your domain and turn on "Force HTTPS" if offered.

## 6. Create the staff accounts

Open **https://your-domain/api/setup.php**, choose the admin username and password (and optionally a counter account), and submit.
The page switches itself off once an admin exists. You can delete `api/setup.php` afterwards.

## 7. Test before telling students

Use two devices (for example your phone and a laptop):

- [ ] Register a student on the phone, approve it as admin on the laptop.
- [ ] Admin > Students: add ₹200 to that student's wallet.
- [ ] Admin > Slots: check the pickup and cutoff times are right for your canteen.
- [ ] Student places an order. It appears on the counter board within a few seconds.
- [ ] Counter: Approve, Cook, Done. The student's screen updates and shows "ready".
- [ ] Student shows the Pickup QR, counter scans it, order becomes Collected.
- [ ] Admin > Reports shows the sale. Export CSV works.
- [ ] If Razorpay is set up: pay with a test card/UPI in test mode.

When everything works, switch Razorpay to **live keys** in `config.local.php`.

---

## Updating the live site later

Make your changes, then `npm run package` and upload `release/public_html/` again (overwrite).
Your `api/config.local.php` on the server is not in that folder, so it stays as it is.
If a future change adds tables, run the new SQL in phpMyAdmin.

### Optional: one-click deploys from GitHub

`.github/workflows/deploy.yml` can upload for you over FTP.
In your GitHub repository go to **Settings > Secrets and variables > Actions** and add
`FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD` (and `FTP_SERVER_DIR` if your folder is not `/public_html/`).
Then open the **Actions** tab, choose **Deploy**, and click **Run workflow**.
`.github/workflows/ci.yml` also checks every push builds cleanly.

## Backups

Turn on the host's automatic daily backups, or export the database from phpMyAdmin weekly.
On a VPS, a nightly cron job works:

```bash
0 2 * * * mysqldump -u USER -pPASS smart_canteen | gzip > ~/backups/canteen-$(date +\%F).sql.gz
```

## Using a VPS instead (Ubuntu, Nginx)

```bash
sudo apt install nginx mariadb-server php-fpm php-mysql php-curl
sudo mysql -e "CREATE DATABASE smart_canteen; CREATE USER 'canteen'@'localhost' IDENTIFIED BY 'CHANGE_ME'; GRANT ALL ON smart_canteen.* TO 'canteen'@'localhost';"
sudo mysql smart_canteen < database/schema.sql
sudo mkdir -p /var/www/canteen && sudo cp -r release/public_html/* /var/www/canteen/
sudo cp /var/www/canteen/api/config.example.php /var/www/canteen/api/config.local.php   # then edit it
```

Nginx server block (adjust the PHP socket version):

```nginx
server {
    server_name canteen.example.com;
    root /var/www/canteen;
    index index.html;

    location ~ ^/api/(_.*|config\..*)\.php$ { deny all; }
    location ~ \.php$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:/run/php/php8.3-fpm.sock;
    }
    location / { try_files $uri $uri/ /index.html; }
}
```

Then `sudo certbot --nginx -d canteen.example.com` for HTTPS.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Database unavailable" | Check the DB values in `api/config.local.php`. Temporarily set `APP_DEBUG` to `'1'` to see the exact error, then set it back. |
| Login works but you're logged out on refresh | Make sure the site and `api/` are on the same domain and HTTPS is on. |
| QR scanner says camera blocked | The site must be on HTTPS, and the browser must be allowed to use the camera. |
| Nutri-Bot button missing | `GEMINI_API_KEY` is empty. |
| Only "Wallet" and "Pay at counter" offered | Razorpay keys are empty. That is fine if you don't want online payments. |
| Slots all say "Closed" | Cutoff times have passed for today, or `APP_TIMEZONE` is wrong. |
