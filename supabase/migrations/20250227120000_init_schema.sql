/*
  # Initial Schema Setup for VilaFood Entregador

  ## Query Description:
  This migration sets up the necessary tables for the delivery app. 
  It includes checks to create base tables (drivers, orders, etc.) if they don't exist, 
  ensuring the foreign keys in 'delivery_tracking' work correctly.

  ## Metadata:
  - Schema-Category: "Structural"
  - Impact-Level: "Medium"
  - Requires-Backup: false
  - Reversible: true

  ## Structure Details:
  - Tables: establishments, customers, delivery_drivers, orders, delivery_tracking
  - RLS: Enabled on all tables
*/

-- Create Establishments table if it doesn't exist
CREATE TABLE IF NOT EXISTS establishments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  phone TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create Customers table if it doesn't exist
CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  phone TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create Delivery Drivers table if it doesn't exist
CREATE TABLE IF NOT EXISTS delivery_drivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  name TEXT NOT NULL,
  vehicle_type TEXT, -- moto, bike, car
  is_active BOOLEAN DEFAULT true,
  is_available BOOLEAN DEFAULT false,
  phone TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create Orders table if it doesn't exist
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  establishment_id UUID REFERENCES establishments(id),
  customer_id UUID REFERENCES customers(id),
  status TEXT DEFAULT 'pending', -- pending, assigned, picked_up, delivered, cancelled
  total_amount NUMERIC,
  items JSONB, -- Array of items
  payment_method TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create Delivery Tracking table (The requested new table)
CREATE TABLE IF NOT EXISTS delivery_tracking (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id),
  driver_id UUID REFERENCES delivery_drivers(id),
  status TEXT DEFAULT 'assigned', -- assigned, picked_up, in_transit, delivered
  current_lat NUMERIC,
  current_lng NUMERIC,
  picked_up_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  distance_km NUMERIC,
  estimated_minutes INTEGER,
  route_polyline TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE establishments ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_tracking ENABLE ROW LEVEL SECURITY;

-- Basic Policies (Adjust as needed for production)
CREATE POLICY "Public read access" ON establishments FOR SELECT USING (true);
CREATE POLICY "Drivers can view their own data" ON delivery_drivers FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Drivers can update their own status" ON delivery_drivers FOR UPDATE USING (auth.uid() = user_id);

-- Insert some dummy data for testing if tables are empty
DO $$
DECLARE
  v_est_id UUID;
  v_cust_id UUID;
  v_order_id UUID;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM establishments) THEN
    INSERT INTO establishments (name, address, phone) VALUES ('Pizzaria do João', 'Rua das Flores, 123', '(81) 99999-0000') RETURNING id INTO v_est_id;
    INSERT INTO customers (name, address, phone) VALUES ('Maria Silva', 'Rua do Sol, 456, Apt 302', '(81) 98888-0000') RETURNING id INTO v_cust_id;
    
    INSERT INTO orders (establishment_id, customer_id, status, total_amount, items, payment_method) 
    VALUES (
      v_est_id, 
      v_cust_id, 
      'assigned', 
      100.00, 
      '[{"name": "Pizza Grande Calabresa", "quantity": 2}, {"name": "Refrigerante 2L", "quantity": 1}]', 
      'PIX'
    );
  END IF;
END $$;
