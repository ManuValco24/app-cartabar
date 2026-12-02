INSERT INTO bar (id, name, logo_url, logo_key, updated_at) VALUES ('bar', 'Bar La Esquina', '/logo-default.svg', NULL, 0) ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO categories (id, name, position) VALUES ('cat-picar', 'Para picar', 1), ('cat-platos', 'Platos', 2), ('cat-bebidas', 'Bebidas', 3) ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO items (id, category_id, name, description, price_cents, position, allergens, status) VALUES
('item-croquetas', 'cat-picar', 'Croquetas de jamón', 'Caseras, cremosas, ración de seis unidades', 650, 1, 'gluten,lacteos,huevos', 'visible'),
('item-bravas', 'cat-picar', 'Patatas bravas', 'Con salsa brava picante y alioli', 500, 2, 'huevos', 'visible'),
('item-entrecot', 'cat-platos', 'Entrecot a la brasa', 'Con patatas panaderas y pimientos del piquillo', 1600, 1, '', 'visible'),
('item-ensalada', 'cat-platos', 'Ensalada mixta', 'Lechuga, tomate, cebolla, atún y aceitunas', 750, 2, 'pescado', 'visible'),
('item-cana', 'cat-bebidas', 'Caña', 'Cerveza de barril', 180, 1, 'gluten', 'visible'),
('item-agua', 'cat-bebidas', 'Agua mineral', 'Botella de 50 cl', 150, 2, '', 'visible'),
('item-cafe', 'cat-bebidas', 'Café solo', 'Espresso de tueste natural', 130, 3, '', 'visible')
ON CONFLICT DO NOTHING;
