-- Hayye Market v10.1.0 — 3 Seviyeli Stok Durumu & Notu
ALTER TABLE offers ADD COLUMN stock_status TEXT NOT NULL DEFAULT 'in_stock';
ALTER TABLE offers ADD COLUMN stock_note TEXT NOT NULL DEFAULT '';
