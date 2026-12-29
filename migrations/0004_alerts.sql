-- Order alerts: the customer's email (optional) and the phones and computers that asked for notifications.
ALTER TABLE orders ADD COLUMN email TEXT NOT NULL DEFAULT '';
-- who = 'admin' for the owner's devices, or an order number for a customer's device.
CREATE TABLE pushes (endpoint TEXT NOT NULL, who TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (endpoint, who));
CREATE INDEX pushes_who ON pushes(who);
DELETE FROM settings WHERE key = 'alert_topic';
