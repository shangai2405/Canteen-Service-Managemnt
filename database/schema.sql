-- SmartCanteen database schema (MySQL 8 / MariaDB 10.5+)
-- Import with:  mysql -u <user> -p <database> < database/schema.sql
-- Then create staff accounts with:  php scripts/create_user.php admin <username> <password> "<Full Name>"

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  name            VARCHAR(120) NOT NULL,
  username        VARCHAR(60)  NOT NULL UNIQUE,
  email           VARCHAR(190) NOT NULL,
  phone           VARCHAR(30)  NOT NULL DEFAULT '',
  password_hash   VARCHAR(255) NOT NULL,
  role            ENUM('student','counter','admin') NOT NULL DEFAULT 'student',
  status          ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  wallet_balance  DECIMAL(10,2) NOT NULL DEFAULT 0,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS menu (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(120) NOT NULL,
  category     VARCHAR(60)  NOT NULL,
  price        DECIMAL(10,2) NOT NULL,
  calories     INT NOT NULL DEFAULT 0,
  protein      VARCHAR(20) NOT NULL DEFAULT '0g',
  image        VARCHAR(500) NOT NULL DEFAULT '',
  description  TEXT,
  popularity   INT NOT NULL DEFAULT 0,
  stock        INT NOT NULL DEFAULT 0,
  is_veg       TINYINT(1) NOT NULL DEFAULT 1,
  allergens    VARCHAR(200) NOT NULL DEFAULT '',
  is_special   TINYINT(1) NOT NULL DEFAULT 0,
  is_active    TINYINT(1) NOT NULL DEFAULT 1,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS time_slots (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  slot_time    TIME NOT NULL,
  cutoff_time  TIME NOT NULL,
  capacity     INT NOT NULL DEFAULT 20,
  is_active    TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS orders (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  user_id           INT NOT NULL,
  slot_id           INT NOT NULL,
  order_date        DATE NOT NULL,
  total             DECIMAL(10,2) NOT NULL,
  status            ENUM('Placed','Approved','Preparing','Ready','Collected','Cancelled') NOT NULL DEFAULT 'Placed',
  prep_time         INT NULL,
  approved_at       DATETIME NULL,
  payment_method    ENUM('counter','wallet','razorpay') NOT NULL,
  payment_status    ENUM('Success','Pending','Failed') NOT NULL DEFAULT 'Pending',
  payment_id        VARCHAR(100) NULL,
  gateway_order_id  VARCHAR(100) NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_orders_user (user_id),
  INDEX idx_orders_slot_date (slot_id, order_date),
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_orders_slot FOREIGN KEY (slot_id) REFERENCES time_slots(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS order_items (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  order_id      INT NOT NULL,
  menu_item_id  INT NOT NULL,
  quantity      INT NOT NULL,
  unit_price    DECIMAL(10,2) NOT NULL,
  INDEX idx_items_order (order_id),
  INDEX idx_items_menu (menu_item_id),
  CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_items_menu FOREIGN KEY (menu_item_id) REFERENCES menu(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS favourites (
  user_id       INT NOT NULL,
  menu_item_id  INT NOT NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, menu_item_id),
  CONSTRAINT fk_fav_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_fav_menu FOREIGN KEY (menu_item_id) REFERENCES menu(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ratings (
  user_id       INT NOT NULL,
  menu_item_id  INT NOT NULL,
  rating        TINYINT NOT NULL,
  comment       VARCHAR(500) NOT NULL DEFAULT '',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, menu_item_id),
  CONSTRAINT fk_rating_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_rating_menu FOREIGN KEY (menu_item_id) REFERENCES menu(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  amount      DECIMAL(10,2) NOT NULL,          -- positive = top-up / refund, negative = spend
  type        ENUM('topup','order','refund') NOT NULL,
  reference   VARCHAR(100) NOT NULL DEFAULT '',
  created_by  INT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_wallet_user (user_id),
  CONSTRAINT fk_wallet_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------------
-- Seed data (safe to edit or delete later from the Admin > Menu screen)
-- ---------------------------------------------------------------------------

INSERT INTO time_slots (slot_time, cutoff_time, capacity) VALUES
  ('12:00:00', '11:00:00', 20),
  ('12:15:00', '11:15:00', 20),
  ('12:30:00', '11:30:00', 20),
  ('13:00:00', '12:00:00', 20),
  ('13:30:00', '12:30:00', 20);

INSERT INTO menu (name, category, price, calories, protein, image, description, popularity, stock, is_veg, allergens, is_special) VALUES
  ('Plain Dosa', 'South Indian', 60, 180, '4g', 'https://images.unsplash.com/photo-1668236543090-52ee3d351d14?auto=format&fit=crop&q=80&w=600', 'Traditional crispy rice and lentil crepe served with sambar and chutney.', 85, 40, 1, '', 0),
  ('Masala Dosa', 'South Indian', 90, 310, '6g', 'https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&q=80&w=600', 'Crispy dosa stuffed with a spicy tempered potato filling.', 250, 35, 1, '', 1),
  ('Chicken Biriyani', 'Mains', 220, 580, '24g', 'https://images.unsplash.com/photo-1563379091339-03b21ef4a4f8?auto=format&fit=crop&q=80&w=600', 'Aromatic basmati rice cooked with premium chicken and spices.', 300, 25, 0, '', 0),
  ('Paneer Butter Masala', 'Mains', 180, 450, '12g', 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&q=80&w=600', 'Rich and creamy cottage cheese curry with tomato-based gravy.', 210, 20, 1, 'dairy', 0),
  ('Veg Thali', 'Mains', 150, 650, '18g', 'https://images.unsplash.com/photo-1626777552726-4a6b547b4e5d?auto=format&fit=crop&q=80&w=600', 'A wholesome meal with dal, two veg curries, rice, and roti.', 180, 30, 1, 'gluten', 0),
  ('Grilled Chicken Salad', 'Healthy', 160, 280, '30g', 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=600', 'Fresh greens topped with grilled chicken breast and vinaigrette.', 120, 15, 0, '', 0),
  ('Fruit Platter', 'Healthy', 80, 120, '2g', 'https://images.unsplash.com/photo-1519996529931-28324d5a630e?auto=format&fit=crop&q=80&w=600', 'Selection of seasonal fresh fruits served chilled.', 90, 25, 1, '', 0),
  ('Veg Hakka Noodles', 'Mains', 110, 420, '8g', 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&q=80&w=600', 'Stir-fried noodles with crisp vegetables and oriental spices.', 240, 40, 1, 'gluten, soy', 0),
  ('Gulab Jamun (2 pcs)', 'Desserts', 50, 300, '4g', 'https://images.unsplash.com/photo-1593560708920-61dd98c46a4e?auto=format&fit=crop&q=80&w=600', 'Soft milk solids dumplings dipped in warm sugar syrup.', 280, 50, 1, 'dairy, gluten', 0),
  ('Chocolate Brownie', 'Desserts', 70, 350, '5g', 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&q=80&w=600', 'Fudgy chocolate brownie with a gooey center.', 170, 20, 1, 'dairy, gluten, egg', 0),
  ('Butter Chicken', 'Mains', 240, 520, '28g', 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&q=80&w=600', 'Tender chicken in a velvety, spice-infused tomato butter sauce.', 320, 20, 0, 'dairy', 0),
  ('Masala Papad', 'South Indian', 30, 45, '2g', 'https://images.unsplash.com/photo-1601050638917-3f90dfad9227?auto=format&fit=crop&q=80&w=600', 'Crispy lentil wafer topped with spicy onion and tomato salsa.', 110, 80, 1, '', 0),
  ('Mango Lassi', 'Beverages', 60, 210, '5g', 'https://images.unsplash.com/photo-1571006682881-8012678687ba?auto=format&fit=crop&q=80&w=600', 'Thick, chilled yogurt drink blended with sweet Alphonso mangoes.', 260, 40, 1, 'dairy', 0),
  ('Quinoa Bowl', 'Healthy', 190, 310, '12g', 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&q=80&w=600', 'Protein-packed quinoa with roasted chickpeas and kale.', 145, 15, 1, '', 0),
  ('Rasmalai', 'Desserts', 80, 250, '6g', 'https://images.unsplash.com/photo-1605197509751-62ad29802871?auto=format&fit=crop&q=80&w=600', 'Soft cheese patties soaked in saffron-flavored sweetened milk.', 215, 25, 1, 'dairy, nuts', 0),
  ('Masala Tea', 'Beverages', 25, 60, '1g', 'https://images.unsplash.com/photo-1561336313-0bd5e0b27ec8?auto=format&fit=crop&q=80&w=600', 'Hand-brewed tea with milk, ginger, and cardamom.', 350, 100, 1, 'dairy', 0),
  ('Cold Coffee', 'Beverages', 80, 220, '4g', 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&q=80&w=600', 'Blended chilled coffee topped with chocolate syrup.', 190, 50, 1, 'dairy', 0),
  ('Fresh Lime Soda', 'Beverages', 40, 45, '0g', 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=600', 'Refreshing sweet and salty lemon soda.', 220, 60, 1, '', 0);
