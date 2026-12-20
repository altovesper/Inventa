-- Tenant isolation is enforced by the database, not by application code.
-- The app connects as inventa_app (no BYPASSRLS) and sets app.tenant_id,
-- app.user_id and app.role per transaction. Without a tenant, every
-- tenant table reads as empty.

CREATE ROLE inventa_app NOLOGIN NOSUPERUSER NOBYPASSRLS;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO inventa_app;
--> statement-breakpoint
CREATE FUNCTION app_tenant_id() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.tenant_id', true), '')::uuid
$$;
--> statement-breakpoint
CREATE FUNCTION app_role() RETURNS text LANGUAGE sql STABLE AS $$
  SELECT coalesce(nullif(current_setting('app.role', true), ''), 'viewer')
$$;
--> statement-breakpoint
DO $$
DECLARE
  t text;
  tenant_tables text[] := ARRAY[
    'memberships', 'warehouses', 'categories', 'suppliers', 'products', 'product_units',
    'batches', 'purchase_orders', 'purchase_order_lines', 'movements', 'movement_lines',
    'stocktakes', 'stocktake_lines', 'forecast_snapshots', 'inbound_documents',
    'inbound_document_lines', 'task_snoozes', 'audit_logs'
  ];
  catalog_tables text[] := ARRAY['warehouses', 'categories', 'suppliers', 'products', 'product_units'];
BEGIN
  FOREACH t IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO inventa_app', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (tenant_id = app_tenant_id()) WITH CHECK (tenant_id = app_tenant_id())', t);

    -- Viewers can read and export, nothing else.
    EXECUTE format('CREATE POLICY viewer_insert ON %I AS RESTRICTIVE FOR INSERT WITH CHECK (app_role() <> ''viewer'')', t);
    EXECUTE format('CREATE POLICY viewer_update ON %I AS RESTRICTIVE FOR UPDATE USING (app_role() <> ''viewer'')', t);
    EXECUTE format('CREATE POLICY viewer_delete ON %I AS RESTRICTIVE FOR DELETE USING (app_role() <> ''viewer'')', t);
  END LOOP;

  -- Warehouse staff record stock but do not change the catalog.
  FOREACH t IN ARRAY catalog_tables LOOP
    EXECUTE format('CREATE POLICY catalog_insert ON %I AS RESTRICTIVE FOR INSERT WITH CHECK (app_role() IN (''owner'', ''manager''))', t);
    EXECUTE format('CREATE POLICY catalog_update ON %I AS RESTRICTIVE FOR UPDATE USING (app_role() IN (''owner'', ''manager''))', t);
    EXECUTE format('CREATE POLICY catalog_delete ON %I AS RESTRICTIVE FOR DELETE USING (app_role() IN (''owner'', ''manager''))', t);
  END LOOP;
END $$;
--> statement-breakpoint
-- Only owners manage who has access.
CREATE POLICY members_owner_insert ON memberships AS RESTRICTIVE FOR INSERT WITH CHECK (app_role() = 'owner');
--> statement-breakpoint
CREATE POLICY members_owner_update ON memberships AS RESTRICTIVE FOR UPDATE USING (app_role() = 'owner');
--> statement-breakpoint
CREATE POLICY members_owner_delete ON memberships AS RESTRICTIVE FOR DELETE USING (app_role() = 'owner');
--> statement-breakpoint
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
GRANT SELECT ON tenants TO inventa_app;
--> statement-breakpoint
CREATE POLICY tenant_self ON tenants FOR SELECT USING (id = app_tenant_id());
--> statement-breakpoint
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE users FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
GRANT SELECT ON users TO inventa_app;
--> statement-breakpoint
-- A user is visible only to people in a tenant they both belong to.
-- memberships is itself filtered by tenant, so this cannot leak.
CREATE POLICY users_in_tenant ON users FOR SELECT
  USING (EXISTS (SELECT 1 FROM memberships m WHERE m.user_id = users.id));
--> statement-breakpoint
-- The tenant switcher needs every business the signed-in user belongs to,
-- which RLS on memberships deliberately hides. This is the only way across.
CREATE FUNCTION my_tenants()
RETURNS TABLE (id uuid, name text, slug text, accent_color text, business_type business_type, role member_role)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t.id, t.name, t.slug, t.accent_color, t.business_type, m.role
  FROM memberships m JOIN tenants t ON t.id = m.tenant_id
  WHERE m.user_id = nullif(current_setting('app.user_id', true), '')::uuid
    AND m.status = 'active' AND t.archived_at IS NULL
  ORDER BY t.name
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION my_tenants() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION my_tenants() TO inventa_app;
--> statement-breakpoint
-- The ledger is append-only. No role may rewrite history, the owner included;
-- a mistake is fixed by posting a reversal.
REVOKE UPDATE, DELETE ON movements, movement_lines FROM inventa_app;
--> statement-breakpoint
CREATE FUNCTION forbid_ledger_rewrite() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Mutasi stok tidak bisa diubah atau dihapus. Catat koreksi sebagai mutasi baru.'
    USING ERRCODE = 'restrict_violation';
END $$;
--> statement-breakpoint
CREATE TRIGGER movements_append_only BEFORE UPDATE OR DELETE ON movements
  FOR EACH ROW EXECUTE FUNCTION forbid_ledger_rewrite();
--> statement-breakpoint
CREATE TRIGGER movement_lines_append_only BEFORE UPDATE OR DELETE ON movement_lines
  FOR EACH ROW EXECUTE FUNCTION forbid_ledger_rewrite();
--> statement-breakpoint
-- Derived views. security_invoker makes them obey the caller's RLS.
CREATE VIEW stock_balances WITH (security_invoker = true) AS
  SELECT tenant_id, product_id, batch_id, warehouse_id, sum(qty_delta)::numeric(14, 3) AS qty
  FROM movement_lines
  GROUP BY tenant_id, product_id, batch_id, warehouse_id
  HAVING sum(qty_delta) <> 0;
--> statement-breakpoint
CREATE VIEW daily_demand WITH (security_invoker = true) AS
  SELECT l.tenant_id, l.product_id,
         (m.occurred_at AT TIME ZONE 'Asia/Jakarta')::date AS day,
         (-sum(l.qty_delta))::numeric(14, 3) AS qty_out
  FROM movement_lines l
  JOIN movements m ON m.tenant_id = l.tenant_id AND m.id = l.movement_id
  WHERE m.type = 'issue' AND m.issue_reason IN ('sale', 'usage')
  GROUP BY l.tenant_id, l.product_id, (m.occurred_at AT TIME ZONE 'Asia/Jakarta')::date;
--> statement-breakpoint
-- Moving-average purchase cost per product, from receipts.
CREATE VIEW product_costs WITH (security_invoker = true) AS
  SELECT l.tenant_id, l.product_id,
         (sum(l.qty_delta * l.unit_cost) / nullif(sum(l.qty_delta), 0))::numeric(14, 2) AS avg_cost
  FROM movement_lines l
  JOIN movements m ON m.tenant_id = l.tenant_id AND m.id = l.movement_id
  WHERE m.type = 'receipt'
  GROUP BY l.tenant_id, l.product_id;
--> statement-breakpoint
GRANT SELECT ON stock_balances, daily_demand, product_costs TO inventa_app;
