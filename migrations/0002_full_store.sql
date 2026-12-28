-- Version 2: full catalog, coupons, reviews, settings, order history and tracking.
CREATE TABLE products_v2 (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, price INTEGER NOT NULL CHECK (price > 0),
  was INTEGER NOT NULL DEFAULT 0, stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0), hidden INTEGER NOT NULL DEFAULT 0,
  blurb TEXT NOT NULL DEFAULT '', fabric TEXT NOT NULL DEFAULT '', size TEXT NOT NULL DEFAULT '',
  photos TEXT NOT NULL DEFAULT '[]', sort INTEGER NOT NULL DEFAULT 100, created INTEGER NOT NULL DEFAULT 0);
INSERT INTO products_v2(id,name,category,price,stock,hidden,blurb,fabric,size,photos,sort) SELECT id,'Noor Pashmina','Pashmina',price,stock,hidden,'Featherlight, soft against the skin, warm without weight. Hand-finished edges.','Pashmina blend','70 x 200 cm','["/shawls/noor-pashmina.jpg"]',0 FROM products WHERE id='noor-pashmina';
INSERT INTO products_v2(id,name,category,price,stock,hidden,blurb,fabric,size,photos,sort) SELECT id,'Shehzadi Zari Wrap','Wedding',price,stock,hidden,'Gold zari border on deep ruby. Made for the walk to the stage.','Silk wool, zari','90 x 220 cm','["/shawls/shehzadi-wedding.jpg"]',1 FROM products WHERE id='shehzadi-wedding';
INSERT INTO products_v2(id,name,category,price,stock,hidden,blurb,fabric,size,photos,sort) SELECT id,'Chinar Kashmiri Embroidery','Embroidered',price,stock,hidden,'Fine needle chinar leaves worked by hand along the whole border.','Fine wool','80 x 200 cm','["/shawls/chinar-kashmiri.jpg"]',2 FROM products WHERE id='chinar-kashmiri';
INSERT INTO products_v2(id,name,category,price,stock,hidden,blurb,fabric,size,photos,sort) SELECT id,'Midnight Jamawar','Pashmina',price,stock,hidden,'Dense woven paisley in midnight blue and antique gold.','Jamawar weave','75 x 200 cm','["/shawls/midnight-jamawar.jpg"]',3 FROM products WHERE id='midnight-jamawar';
INSERT INTO products_v2(id,name,category,price,stock,hidden,blurb,fabric,size,photos,sort) SELECT id,'Saffron Phulkari','Embroidered',price,stock,hidden,'Bright geometric phulkari stitching. Happy on a grey winter day.','Cotton wool','85 x 210 cm','["/shawls/saffron-phulkari.jpg"]',4 FROM products WHERE id='saffron-phulkari';
INSERT INTO products_v2(id,name,category,price,stock,hidden,blurb,fabric,size,photos,sort) SELECT id,'Ivory Bridal Wrap','Wedding',price,stock,hidden,'Ivory with soft gold jaali work. Light enough to wear all evening.','Silk blend','90 x 220 cm','["/shawls/ivory-bridal.jpg"]',5 FROM products WHERE id='ivory-bridal';
INSERT INTO products_v2(id,name,category,price,stock,hidden,blurb,fabric,size,photos,sort) SELECT id,'Sage Everyday Wool','Everyday Wool',price,stock,hidden,'A plain sage wool shawl with a woven border. Throw it on and go.','Merino wool','80 x 200 cm','["/shawls/sage-everyday.jpg"]',6 FROM products WHERE id='sage-everyday';
INSERT INTO products_v2(id,name,category,price,stock,hidden,blurb,fabric,size,photos,sort) SELECT id,'Charcoal Gents Shawl','Gents',price,stock,hidden,'Heavy charcoal wool with a simple tonal stripe. Warm at the mosque and the office.','Heavy wool','100 x 230 cm','["/shawls/charcoal-gents.jpg"]',7 FROM products WHERE id='charcoal-gents';
INSERT INTO products_v2(id,name,category,price,stock,hidden,blurb,fabric,size,photos,sort) SELECT id,'Rose Kani Weave','Pashmina',price,stock,hidden,'Slow kani weaving in dusty rose. One shawl takes weeks to make.','Kani weave','70 x 200 cm','["/shawls/rose-kani.jpg"]',8 FROM products WHERE id='rose-kani';
INSERT INTO products_v2(id,name,category,price,stock,hidden,blurb,fabric,size,photos,sort) SELECT id,'Indigo Block Print','Everyday Wool',price,stock,hidden,'Hand block printed florals on soft indigo wool.','Printed wool','80 x 200 cm','["/shawls/indigo-block.jpg"]',9 FROM products WHERE id='indigo-block';
INSERT INTO products_v2(id,name,category,price,stock,hidden,blurb,fabric,size,photos,sort) SELECT id,'Camel Wool Gents Wrap','Gents',price,stock,hidden,'Classic camel with a woven check border. Gifts well.','Heavy wool','100 x 230 cm','["/shawls/camel-gents.jpg"]',10 FROM products WHERE id='camel-gents';
INSERT INTO products_v2(id,name,category,price,stock,hidden,blurb,fabric,size,photos,sort) SELECT id,'Peacock Sozni','Embroidered',price,stock,hidden,'Teal sozni embroidery in thread colours that catch the light.','Fine wool','80 x 200 cm','["/shawls/peacock-sozni.jpg"]',11 FROM products WHERE id='peacock-sozni';
DROP TABLE products;
ALTER TABLE products_v2 RENAME TO products;

ALTER TABLE orders ADD COLUMN token TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN idem TEXT;
ALTER TABLE orders ADD COLUMN coupon TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN discount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN courier TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN tracking TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN paid INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX orders_idem ON orders(idem);

CREATE TABLE order_events (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL, status TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX order_events_order ON order_events(order_id);
CREATE TABLE coupons (code TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('percent','fixed')), value INTEGER NOT NULL CHECK (value > 0),
  min_total INTEGER NOT NULL DEFAULT 0, max_uses INTEGER NOT NULL DEFAULT 0, used INTEGER NOT NULL DEFAULT 0, expires INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1,
  CHECK (max_uses = 0 OR used <= max_uses));
CREATE TABLE reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id TEXT NOT NULL, order_id TEXT NOT NULL, name TEXT NOT NULL, rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  text TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL, approved INTEGER NOT NULL DEFAULT 0, UNIQUE (product_id, order_id));
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE photos (key TEXT PRIMARY KEY, type TEXT NOT NULL, data BLOB NOT NULL);
CREATE TABLE hits (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL);
