/*
  # Fix Row Level Security (RLS)
  Enables RLS on all tables and adds policies for the Driver App.

  ## Query Description:
  1. Enables RLS on delivery_drivers, orders, establishments, customers, and delivery_tracking.
  2. Adds policies to ensure drivers can only access data related to them.
  3. Essential for security and to resolve Supabase advisories.

  ## Metadata:
  - Schema-Category: "Security"
  - Impact-Level: "High"
  - Requires-Backup: false
  - Reversible: true

  ## Structure Details:
  - Tables affected: delivery_drivers, orders, establishments, customers, delivery_tracking
  - Policies added for SELECT and UPDATE operations.

  ## Security Implications:
  - RLS Status: Enabled on all public tables.
  - Auth Requirements: Policies rely on auth.uid().
*/

-- 1. Delivery Drivers (Profile)
ALTER TABLE public.delivery_drivers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Drivers can view own profile" 
ON public.delivery_drivers FOR SELECT 
TO authenticated 
USING (auth.uid() = user_id);

CREATE POLICY "Drivers can update own availability" 
ON public.delivery_drivers FOR UPDATE 
TO authenticated 
USING (auth.uid() = user_id);

-- 2. Delivery Tracking (The core link)
ALTER TABLE public.delivery_tracking ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Drivers can view assigned tracking" 
ON public.delivery_tracking FOR SELECT 
TO authenticated 
USING (
  driver_id IN (
    SELECT id FROM public.delivery_drivers WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Drivers can update assigned tracking" 
ON public.delivery_tracking FOR UPDATE 
TO authenticated 
USING (
  driver_id IN (
    SELECT id FROM public.delivery_drivers WHERE user_id = auth.uid()
  )
);

-- 3. Orders (View only if assigned)
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Drivers can view assigned orders" 
ON public.orders FOR SELECT 
TO authenticated 
USING (
  id IN (
    SELECT order_id FROM public.delivery_tracking 
    WHERE driver_id IN (
      SELECT id FROM public.delivery_drivers WHERE user_id = auth.uid()
    )
  )
);

-- 4. Establishments (View all authenticated - needed for pickup info)
ALTER TABLE public.establishments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view establishments" 
ON public.establishments FOR SELECT 
TO authenticated 
USING (true);

-- 5. Customers (View only if assigned via order)
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Drivers can view assigned customers" 
ON public.customers FOR SELECT 
TO authenticated 
USING (
  id IN (
    SELECT customer_id FROM public.orders 
    WHERE id IN (
      SELECT order_id FROM public.delivery_tracking 
      WHERE driver_id IN (
        SELECT id FROM public.delivery_drivers WHERE user_id = auth.uid()
      )
    )
  )
);
