INSERT INTO branches (id, name, address, opening_hours, latitude, longitude)
VALUES
  (1, 'SIMOBILE Demo - Surabaya Pusat', 'Area Tunjungan, Surabaya', 'Setiap hari, 08.00–20.00 WIB', -7.257600, 112.737100),
  (2, 'SIMOBILE Demo - Surabaya Timur', 'Area Rungkut, Surabaya', 'Setiap hari, 09.00–21.00 WIB', -7.328400, 112.777700)
ON DUPLICATE KEY UPDATE id = branches.id;

INSERT INTO products (id, name, category, purchase_price, selling_price, stock, sold)
VALUES
  (1, 'Beras Ramos 5 kg', 'Sembako', 68000, 75000, 14, 18),
  (2, 'Minyak Goreng 1 L', 'Sembako', 15500, 18000, 22, 25),
  (3, 'Gula Pasir 1 kg', 'Sembako', 16000, 18500, 20, 11),
  (4, 'Mi Instan Goreng', 'Makanan', 2800, 3500, 48, 34),
  (5, 'Teh Celup Melati', 'Minuman', 6500, 8000, 10, 9),
  (6, 'Kopi Sachet', 'Minuman', 1700, 2500, 0, 28),
  (7, 'Susu UHT Cokelat', 'Minuman', 5200, 7000, 19, 15),
  (8, 'Biskuit Kelapa', 'Makanan', 7500, 9500, 8, 12),
  (9, 'Sabun Mandi', 'Kebersihan', 3400, 5000, 27, 11),
  (10, 'Pasta Gigi', 'Kebersihan', 8200, 11000, 13, 7),
  (11, 'Air Mineral 600 ml', 'Minuman', 2200, 3000, 36, 31),
  (12, 'Telur Ayam 1 kg', 'Sembako', 26000, 30000, 6, 16)
ON DUPLICATE KEY UPDATE id = products.id;
