/*
# Security Hardening & Function Fixes
1. Enables Row Level Security (RLS) on all application tables.
2. Creates strict policies for data access.
3. Fixes 'search_path' security warning in the test function.

## Query Description:
This migration secures the database by enforcing RLS and defining who can access what. It also patches a security vulnerability in the helper function.

## Metadata:
- Schema-Category: "Security"
- Impact-Level: "High"
- Requires-Backup: false
- Reversible: true

## Structure Details:
- Tables affected: delivery_drivers, orders, establishments, customers, delivery_tracking
- Functions modified: assign_test_delivery
*/

-- 1. Fix Function Security (Search Path)
CREATE OR REPLACE FUNCTION public.assign_test_delivery()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public -- Fixes "Function Search Path Mutable" warning
AS $$
DECLARE
  v_driver_id UUID;
  v_order_id UUID;
  v_tracking_id UUID;
  v_est_id UUID;
  v_cust_id UUID;
  v_user_id UUID;
BEGIN
  -- Get current user ID
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Get driver ID for current user
  SELECT id INTO v_driver_id FROM delivery_drivers WHERE user_id = v_user_id;
  
  IF v_driver_id IS NULL THEN
    -- Auto-create driver profile if missing (for testing convenience)
    INSERT INTO delivery_drivers (user_id, name, vehicle_type, is_active, is_available)
    VALUES (v_user_id, 'Entregador Teste', 'Moto', true, true)
    RETURNING id INTO v_driver_id;
  END IF;

  -- Create dummy establishment
  INSERT INTO establishments (name, address, lat, lng)
  VALUES ('Pizzaria do João ' || floor(random() * 1000)::text, 'Rua das Flores, 123', -23.55052, -46.633308)
  RETURNING id INTO v_est_id;

  -- Create dummy customer
  INSERT INTO customers (name, address, phone, lat, lng)
  VALUES ('Maria Silva ' || floor(random() * 1000)::text, 'Av. Paulista, 1000', '(11) 99999-9999', -23.561414, -46.655881)
  RETURNING id INTO v_cust_id;

  -- Create dummy order
  INSERT INTO orders (establishment_id, customer_id, total_amount, status, payment_method)
  VALUES (v_est_id, v_cust_id, (random() * 100)::numeric(10,2), 'ready', 'PIX')
  RETURNING id INTO v_order_id;

  -- Assign to driver
  INSERT INTO delivery_tracking (order_id, driver_id, status, distance_km, estimated_minutes)
  VALUES (v_order_id, v_driver_id, 'assigned', 3.5, 15)
  RETURNING id INTO v_tracking_id;

  RETURN json_build_object('tracking_id', v_tracking_id);
END;
$$;

-- 2. Enable RLS on ALL tables
ALTER TABLE public.delivery_drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.establishments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_tracking ENABLE ROW LEVEL SECURITY;

-- 3. Drop existing policies to ensure clean slate
DROP POLICY IF EXISTS "Drivers can view own profile" ON public.delivery_drivers;
DROP POLICY IF EXISTS "Drivers can update own profile" ON public.delivery_drivers;
DROP POLICY IF EXISTS "Drivers can view assigned deliveries" ON public.delivery_tracking;
DROP POLICY IF EXISTS "Drivers can update assigned deliveries" ON public.delivery_tracking;
DROP POLICY IF EXISTS "Drivers can view orders" ON public.orders;
DROP POLICY IF EXISTS "Authenticated users can view establishments" ON public.establishments;
DROP POLICY IF EXISTS "Authenticated users can view customers" ON public.customers;

-- 4. Create New Policies

-- Delivery Drivers: View/Update own profile
CREATE POLICY "Drivers can view own profile" 
ON public.delivery_drivers FOR SELECT 
TO authenticated 
USING (auth.uid() = user_id);

CREATE POLICY "Drivers can update own profile" 
ON public.delivery_drivers FOR UPDATE 
TO authenticated 
USING (auth.uid() = user_id);

-- Establishments & Customers: Visible to all authenticated drivers (Directory data)
CREATE POLICY "Authenticated users can view establishments" 
ON public.establishments FOR SELECT 
TO authenticated 
USING (true);

CREATE POLICY "Authenticated users can view customers" 
ON public.customers FOR SELECT 
TO authenticated 
USING (true);

-- Delivery Tracking: Drivers can only see rows assigned to them
CREATE POLICY "Drivers can view assigned deliveries" 
ON public.delivery_tracking FOR SELECT 
TO authenticated 
USING (
  driver_id IN (
    SELECT id FROM delivery_drivers WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Drivers can update assigned deliveries" 
ON public.delivery_tracking FOR UPDATE 
TO authenticated 
USING (
  driver_id IN (
    SELECT id FROM delivery_drivers WHERE user_id = auth.uid()
  )
);

-- Orders: Drivers can view orders linked to their tracking
-- Note: This uses a join which can be performance heavy, but is secure.
CREATE POLICY "Drivers can view assigned orders" 
ON public.orders FOR SELECT 
TO authenticated 
USING (
  id IN (
    SELECT order_id FROM delivery_tracking 
    WHERE driver_id IN (
      SELECT id FROM delivery_drivers WHERE user_id = auth.uid()
    )
  )
);
