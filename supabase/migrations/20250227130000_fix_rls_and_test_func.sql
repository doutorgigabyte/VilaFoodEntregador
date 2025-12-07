/*
  # Fix RLS Policies and Add Test Function
  
  ## Query Description:
  1. Safely drops existing policies to fix "policy already exists" errors.
  2. Enables Row Level Security (RLS) on all tables.
  3. Creates strict policies so drivers can only see their own data.
  4. Adds a 'assign_test_delivery' function to help you test the app.

  ## Metadata:
  - Schema-Category: "Safe"
  - Impact-Level: "Medium"
  - Requires-Backup: false
  - Reversible: true
*/

-- 1. Enable RLS on all tables
ALTER TABLE delivery_drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE establishments ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;

-- 2. Drop ALL existing policies to ensure a clean slate (Fixes 42710 error)
DROP POLICY IF EXISTS "Drivers can view own profile" ON delivery_drivers;
DROP POLICY IF EXISTS "Drivers can update own availability" ON delivery_drivers;
DROP POLICY IF EXISTS "Drivers can view assigned tracking" ON delivery_tracking;
DROP POLICY IF EXISTS "Drivers can update assigned tracking" ON delivery_tracking;
DROP POLICY IF EXISTS "Drivers can view assigned orders" ON orders;
DROP POLICY IF EXISTS "Authenticated users can view establishments" ON establishments;
DROP POLICY IF EXISTS "Drivers can view assigned customers" ON customers;

-- 3. Re-create Policies

-- DELIVERY DRIVERS
CREATE POLICY "Drivers can view own profile"
ON delivery_drivers FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Drivers can update own availability"
ON delivery_drivers FOR UPDATE
USING (auth.uid() = user_id);

-- DELIVERY TRACKING
-- Drivers can see tracking where they are the assigned driver
CREATE POLICY "Drivers can view assigned tracking"
ON delivery_tracking FOR SELECT
USING (
  driver_id IN (
    SELECT id FROM delivery_drivers WHERE user_id = auth.uid()
  )
);

-- Drivers can update tracking (status, location) where they are the assigned driver
CREATE POLICY "Drivers can update assigned tracking"
ON delivery_tracking FOR UPDATE
USING (
  driver_id IN (
    SELECT id FROM delivery_drivers WHERE user_id = auth.uid()
  )
);

-- ORDERS
-- Drivers can view orders that are linked to their tracking records
CREATE POLICY "Drivers can view assigned orders"
ON orders FOR SELECT
USING (
  id IN (
    SELECT order_id FROM delivery_tracking
    WHERE driver_id IN (
      SELECT id FROM delivery_drivers WHERE user_id = auth.uid()
    )
  )
);

-- ESTABLISHMENTS
-- Allow authenticated users to view establishments (needed to show restaurant info)
CREATE POLICY "Authenticated users can view establishments"
ON establishments FOR SELECT
TO authenticated
USING (true);

-- CUSTOMERS
-- Drivers can ONLY view customers linked to their assigned orders
CREATE POLICY "Drivers can view assigned customers"
ON customers FOR SELECT
USING (
  id IN (
    SELECT customer_id FROM orders
    WHERE id IN (
      SELECT order_id FROM delivery_tracking
      WHERE driver_id IN (
        SELECT id FROM delivery_drivers WHERE user_id = auth.uid()
      )
    )
  )
);

-- 4. Create Helper Function for Testing
-- This function allows a logged-in driver to assign themselves a fake order for testing
CREATE OR REPLACE FUNCTION assign_test_delivery()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_driver_id UUID;
  v_est_id UUID;
  v_cust_id UUID;
  v_order_id UUID;
  v_tracking_id UUID;
BEGIN
  -- Get the driver ID for the current user
  SELECT id INTO v_driver_id FROM delivery_drivers WHERE user_id = auth.uid();
  
  -- Auto-create driver profile if missing (for smoother dev experience)
  IF v_driver_id IS NULL THEN
    INSERT INTO delivery_drivers (user_id, name, vehicle_type, is_active, is_available)
    VALUES (auth.uid(), 'Driver Teste', 'Moto', true, true)
    RETURNING id INTO v_driver_id;
  END IF;

  -- Get or create a dummy establishment
  INSERT INTO establishments (name, address, lat, lng)
  VALUES ('Pizzaria do Dev', 'Rua dos Bugs, 404', -23.550520, -46.633308)
  ON CONFLICT DO NOTHING;
  
  SELECT id INTO v_est_id FROM establishments WHERE name = 'Pizzaria do Dev' LIMIT 1;

  -- Get or create a dummy customer
  INSERT INTO customers (name, address, phone, lat, lng)
  VALUES ('Cliente Feliz', 'Av. da Produção, 200', '11999999999', -23.559616, -46.640926)
  ON CONFLICT DO NOTHING;
  
  SELECT id INTO v_cust_id FROM customers WHERE name = 'Cliente Feliz' LIMIT 1;

  -- Create order
  INSERT INTO orders (establishment_id, customer_id, total_amount, status)
  VALUES (v_est_id, v_cust_id, 89.90, 'ready')
  RETURNING id INTO v_order_id;

  -- Create tracking
  INSERT INTO delivery_tracking (order_id, driver_id, status, distance_km, estimated_minutes)
  VALUES (v_order_id, v_driver_id, 'assigned', 3.5, 15)
  RETURNING id INTO v_tracking_id;

  RETURN json_build_object('tracking_id', v_tracking_id);
END;
$$;
