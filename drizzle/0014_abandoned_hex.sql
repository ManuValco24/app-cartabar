CREATE TABLE `promotions` (
	`id` text PRIMARY KEY NOT NULL,
	`venue_id` text NOT NULL,
	`kind` text DEFAULT 'promo' NOT NULL,
	`title` text NOT NULL,
	`body` text DEFAULT '' NOT NULL,
	`visible` integer DEFAULT true NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`venue_id`) REFERENCES `bar`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `promotions_venue_idx` ON `promotions` (`venue_id`,`position`);
--> statement-breakpoint
INSERT INTO plans (id,name,price_cents,period,max_items,active,created_at,description,price_year_cents,features,trial_enabled,sort_order) VALUES ('basico','Básico',1490,'month',0,1,1796247910000,'Todo lo esencial para tener tu carta digital con código QR.',0,'Carta digital mediante código QR' || char(10) || 'Nombre y logotipo personalizado del establecimiento' || char(10) || 'Categorías ilimitadas' || char(10) || 'Productos ilimitados' || char(10) || 'Nombre, descripción y precios de los productos' || char(10) || 'Gestión de precios de tapa, media ración y ración' || char(10) || 'Panel de administración para gestionar la carta' || char(10) || 'Activar y desactivar productos' || char(10) || 'Modificar, añadir y eliminar categorías y productos',1,1) ON CONFLICT(id) DO UPDATE SET name=excluded.name,price_cents=excluded.price_cents,description=excluded.description,price_year_cents=0,features=excluded.features,sort_order=excluded.sort_order,max_items=0
--> statement-breakpoint
INSERT INTO plans (id,name,price_cents,period,max_items,active,created_at,description,price_year_cents,features,trial_enabled,sort_order) VALUES ('profesional','Profesional',1990,'month',0,1,1796247910000,'Todo lo del plan Básico y además menú del día y promociones.',0,'Todas las funcionalidades del plan Básico' || char(10) || 'Menú del día editable desde el administrador' || char(10) || 'Activar y desactivar la visualización del menú del día' || char(10) || 'Nombre, descripción y precio del menú' || char(10) || 'Varios platos o apartados en el menú' || char(10) || 'Fotografías de los platos' || char(10) || 'Apartado de promociones y novedades' || char(10) || 'Personalización avanzada de la carta' || char(10) || 'Gestión de los contenidos desde el panel de administración',1,2) ON CONFLICT(id) DO UPDATE SET name=excluded.name,price_cents=excluded.price_cents,description=excluded.description,price_year_cents=0,features=excluded.features,sort_order=excluded.sort_order,max_items=0
--> statement-breakpoint
INSERT INTO plans (id,name,price_cents,period,max_items,active,created_at,description,price_year_cents,features,trial_enabled,sort_order) VALUES ('premium','Premium',2990,'month',0,1,1796247910000,'Todo lo del plan Profesional y además estadísticas reales y soporte prioritario.',0,'Todas las funcionalidades del plan Profesional' || char(10) || 'Estadísticas de visitas a la carta digital' || char(10) || 'Número de visitas y consultas' || char(10) || 'Secciones especiales para promociones' || char(10) || 'Personalización avanzada de la presentación del establecimiento' || char(10) || 'Soporte prioritario',1,3) ON CONFLICT(id) DO UPDATE SET name=excluded.name,price_cents=excluded.price_cents,description=excluded.description,price_year_cents=0,features=excluded.features,sort_order=excluded.sort_order,max_items=0;
