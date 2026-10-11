-- Warehouse voucher per sale (0034). One new column only; nothing existing changes.
--  sales.stock_move = 1 (default, as before): the invoice issues an exit voucher (a return: an entry voucher) and moves stock;
--  0 = the sale is recorded without moving stock (e.g. goods already delivered, or a service-only invoice).
ALTER TABLE sales ADD COLUMN IF NOT EXISTS stock_move TINYINT(1) NOT NULL DEFAULT 1;
