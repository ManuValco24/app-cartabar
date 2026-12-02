UPDATE `bar` SET `slug` = 'la-esquina', `created_at` = CAST(strftime('%s','now') AS INTEGER) * 1000, `status_since` = CAST(strftime('%s','now') AS INTEGER) * 1000 WHERE `id` = 'bar';
--> statement-breakpoint

INSERT INTO `plans` (`id`,`name`,`price_cents`,`period`,`max_items`,`active`,`created_at`) VALUES ('basico','Básico',1900,'month',0,1,CAST(strftime('%s','now') AS INTEGER) * 1000);
--> statement-breakpoint

UPDATE `bar` SET `plan_id` = 'basico' WHERE `id` = 'bar';
--> statement-breakpoint

INSERT INTO `platform_settings` (`key`,`value`) VALUES ('default_grace_days','15'), ('superadmin_email','asir2011vacom@gmail.com');
--> statement-breakpoint

INSERT INTO `legal_docs` (`slug`,`title`,`body`,`position`,`updated_at`) VALUES ('aviso-legal','Aviso legal','Titular del servicio: [razón social], NIF [NIF], domicilio [dirección], correo [correo de contacto]. Datos de inscripción registral: [si procede].

Este sitio ofrece un servicio de carta digital para establecimientos de hostelería. El acceso y uso de la plataforma implica la aceptación de este aviso y del resto de condiciones publicadas.

Propiedad intelectual: la plataforma, su código fuente, diseño, marcas, textos y documentación son propiedad exclusiva de su titular y están protegidos por la normativa de propiedad intelectual e industrial. Los contenidos que cada establecimiento sube (logotipo, fotos, platos, precios) siguen siendo de su titular, que concede a la plataforma el permiso necesario para mostrarlos.

Queda prohibido copiar, descompilar, revender, redistribuir o crear obras derivadas de la plataforma sin autorización escrita del titular.',0,CAST(strftime('%s','now') AS INTEGER) * 1000);
--> statement-breakpoint

INSERT INTO `legal_docs` (`slug`,`title`,`body`,`position`,`updated_at`) VALUES ('privacidad','Política de privacidad','Responsable del tratamiento: [razón social], NIF [NIF], [correo de contacto].

Datos que tratamos: de los propietarios de establecimientos, nombre, correo electrónico y datos de acceso; de los establecimientos, los contenidos de su carta; de los visitantes de la carta, solo contadores de visitas anónimos, sin datos personales.

Finalidad: prestar el servicio contratado, gestionar la suscripción, la seguridad de las cuentas y la comunicación con el cliente. Base legal: ejecución del contrato e interés legítimo en la seguridad.

Conservación: mientras dure la relación contractual y los plazos legales posteriores. Los datos no se eliminan por impago; el establecimiento puede pedir su borrado o su exportación.

Derechos: acceso, rectificación, supresión, oposición, limitación y portabilidad, escribiendo a [correo de contacto]. Puede reclamar ante la Agencia Española de Protección de Datos.',1,CAST(strftime('%s','now') AS INTEGER) * 1000);
--> statement-breakpoint

INSERT INTO `legal_docs` (`slug`,`title`,`body`,`position`,`updated_at`) VALUES ('condiciones-de-uso','Condiciones de uso','Estas condiciones regulan el uso de la plataforma por parte de los establecimientos invitados. El acceso es solo por invitación del titular de la plataforma; no se puede crear una cuenta ni publicar una carta sin autorización.

El cliente es responsable de que sus contenidos (precios, alérgenos, fotos, textos) sean veraces y no vulneren derechos de terceros, y de custodiar sus credenciales. Cada cuenta es personal y no puede compartirse ni cederse sin autorización.

El titular puede suspender el acceso de edición cuando exista incumplimiento de estas condiciones o impago, sin eliminar los datos del cliente.

El servicio se presta tal cual, con esfuerzo razonable de disponibilidad; las traducciones automáticas deben ser revisadas por el cliente antes de publicarse.',2,CAST(strftime('%s','now') AS INTEGER) * 1000);
--> statement-breakpoint

INSERT INTO `legal_docs` (`slug`,`title`,`body`,`position`,`updated_at`) VALUES ('condiciones-de-suscripcion','Condiciones de suscripción','El cliente contrata un derecho de uso del servicio durante el periodo del plan elegido, con el precio y límites del plan indicados en su alta.

Impago: si la suscripción no se renueva, el establecimiento pasa a estado «pendiente de pago» y dispone de un periodo de gracia, configurable por el titular, en el que puede seguir editando. Pasado ese periodo, o si la cuenta se suspende o cancela, se desactivan las funciones de edición. Los datos del cliente no se eliminan por impago y la cuenta puede reactivarse en cualquier momento al regularizar el pago.

Los cambios de precio de los planes se comunicarán con antelación razonable. Los cambios de estado de la suscripción quedan registrados.',3,CAST(strftime('%s','now') AS INTEGER) * 1000);
--> statement-breakpoint

INSERT INTO `legal_docs` (`slug`,`title`,`body`,`position`,`updated_at`) VALUES ('cancelaciones','Política de cancelaciones','El cliente puede solicitar la cancelación de su suscripción en cualquier momento escribiendo a [correo de contacto]. La cancelación será efectiva al final del periodo ya pagado; no se emiten reembolsos parciales salvo obligación legal.

Tras la cancelación, el establecimiento conserva sus datos durante [plazo] para poder reactivarse y puede solicitar una copia o su borrado definitivo.',4,CAST(strftime('%s','now') AS INTEGER) * 1000);
--> statement-breakpoint

INSERT INTO `legal_docs` (`slug`,`title`,`body`,`position`,`updated_at`) VALUES ('licencia','Licencia de uso de la plataforma','El cliente contrata un derecho de uso del servicio, no la propiedad del software. El titular concede una licencia limitada, personal, no exclusiva, intransferible y revocable para usar la plataforma mientras la suscripción esté vigente.

El cliente no adquiere ningún derecho sobre el código, el diseño ni la marca, y no está autorizado a copiar, modificar, descompilar, sublicenciar, revender, alquilar ni redistribuir la plataforma, total o parcialmente, ni a darla a terceros.

El incumplimiento de esta licencia permite al titular suspender o resolver el servicio y reclamar los daños que correspondan.',5,CAST(strftime('%s','now') AS INTEGER) * 1000);
--> statement-breakpoint

CREATE TRIGGER users_invite_only BEFORE INSERT ON users
FOR EACH ROW WHEN NOT (EXISTS (SELECT 1 FROM invitations i WHERE i.email = lower(NEW.email) AND i.used_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > CAST(strftime('%s','now') AS INTEGER) * 1000)
      OR lower(NEW.email) IN (SELECT lower(value) FROM platform_settings WHERE key = 'superadmin_email'))
BEGIN SELECT RAISE(ABORT, 'registro_solo_por_invitacion'); END;
--> statement-breakpoint

CREATE TRIGGER users_invite_consume AFTER INSERT ON users
FOR EACH ROW WHEN EXISTS (SELECT 1 FROM invitations i WHERE i.email = lower(NEW.email) AND i.used_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > CAST(strftime('%s','now') AS INTEGER) * 1000)
BEGIN
  INSERT INTO venue_members (id, venue_id, user_id, role, created_at)
    SELECT lower(hex(randomblob(8))), i.venue_id, NEW.id, 'owner', CAST(strftime('%s','now') AS INTEGER) * 1000 FROM invitations i WHERE i.id = (SELECT i.id FROM invitations i WHERE i.email = lower(NEW.email) AND i.used_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > CAST(strftime('%s','now') AS INTEGER) * 1000 ORDER BY i.created_at DESC LIMIT 1);
  UPDATE invitations SET used_at = CAST(strftime('%s','now') AS INTEGER) * 1000 WHERE id = (SELECT i.id FROM invitations i WHERE i.email = lower(NEW.email) AND i.used_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > CAST(strftime('%s','now') AS INTEGER) * 1000 ORDER BY i.created_at DESC LIMIT 1);
END;
--> statement-breakpoint

CREATE TRIGGER items_venue_immutable BEFORE UPDATE OF venue_id ON items
FOR EACH ROW WHEN NEW.venue_id <> OLD.venue_id
BEGIN SELECT RAISE(ABORT, 'establecimiento_inmutable'); END;
--> statement-breakpoint

CREATE TRIGGER categories_venue_immutable BEFORE UPDATE OF venue_id ON categories
FOR EACH ROW WHEN NEW.venue_id <> OLD.venue_id
BEGIN SELECT RAISE(ABORT, 'establecimiento_inmutable'); END;
--> statement-breakpoint

CREATE TRIGGER translations_venue_immutable BEFORE UPDATE OF venue_id ON translations
FOR EACH ROW WHEN NEW.venue_id <> OLD.venue_id
BEGIN SELECT RAISE(ABORT, 'establecimiento_inmutable'); END;
--> statement-breakpoint

CREATE TRIGGER visit_stats_venue_immutable BEFORE UPDATE OF venue_id ON visit_stats
FOR EACH ROW WHEN NEW.venue_id <> OLD.venue_id
BEGIN SELECT RAISE(ABORT, 'establecimiento_inmutable'); END;
--> statement-breakpoint

CREATE TRIGGER items_same_venue_insert BEFORE INSERT ON items
FOR EACH ROW WHEN COALESCE((SELECT venue_id FROM categories WHERE id = NEW.category_id), '') <> NEW.venue_id
BEGIN SELECT RAISE(ABORT, 'categoria_de_otro_establecimiento'); END;
--> statement-breakpoint

CREATE TRIGGER items_same_venue_update BEFORE UPDATE OF category_id, venue_id ON items
FOR EACH ROW WHEN COALESCE((SELECT venue_id FROM categories WHERE id = NEW.category_id), '') <> NEW.venue_id
BEGIN SELECT RAISE(ABORT, 'categoria_de_otro_establecimiento'); END;
--> statement-breakpoint

CREATE TRIGGER subscription_events_append_only_update BEFORE UPDATE ON subscription_events
BEGIN SELECT RAISE(ABORT, 'registro_solo_anadir'); END;
--> statement-breakpoint

CREATE TRIGGER subscription_events_append_only_delete BEFORE DELETE ON subscription_events
BEGIN SELECT RAISE(ABORT, 'registro_solo_anadir'); END;
