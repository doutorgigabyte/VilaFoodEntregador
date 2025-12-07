/*
  # Fix RLS and Security Policies
  Enables Row Level Security on all core tables and adds policies to ensure data isolation.

  ## Query Description:
  1. Enables RLS on delivery_drivers, orders, establishments, customers, and delivery_tracking.
  2. Adds policies so drivers can only:
     - View their own profile.
     - View/Update delivery_tracking records assigned to them.
     - View orders, customers, and establishments related to their assigned deliveries.

  ## Metadata:
  - Schema-Category: "Security"
  - Impact-Level: "High"
  - Requires-Backup: false
  - Reversible: true
  
  ## Security Implications:
  - RLS Status: Enabled for all public tables.
  - Policy Changes: Yes, restrictive policies added.
*/

-- Enable RLS on all tables
ALTER TABLE public.delivery_drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.establishments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_tracking ENABLE ROW LEVEL SECURITY;

-- 1. DRIVERS: Can view only their own profile
CREATE POLICY "Drivers can view own profile" ON public.delivery_drivers
FOR SELECT USING (auth.uid() = user_id);

-- 2. TRACKING: Can view/update tracking if assigned to them
CREATE POLICY "Drivers can view own tracking" ON public.delivery_tracking
FOR SELECT USING (
  driver_id IN (SELECT id FROM public.delivery_drivers WHERE user_id = auth.uid())
);

CREATE POLICY "Drivers can update own tracking" ON public.delivery_tracking
FOR UPDATE USING (
  driver_id IN (SELECT id FROM public.delivery_drivers WHERE user_id = auth.uid())
);

-- 3. ORDERS: Can view orders linked to their tracking
CREATE POLICY "Drivers can view assigned orders" ON public.orders
FOR SELECT USING (
  id IN (
    SELECT order_id FROM public.delivery_tracking 
    WHERE driver_id IN (SELECT id FROM public.delivery_drivers WHERE user_id = auth.uid())
  )
);

-- 4. CUSTOMERS: Can view customers linked to their assigned orders
CREATE POLICY "Drivers can view assigned customers" ON public.customers
FOR SELECT USING (
  id IN (
    SELECT customer_id FROM public.orders
    WHERE id IN (
      SELECT order_id FROM public.delivery_tracking 
      WHERE driver_id IN (SELECT id FROM public.delivery_drivers WHERE user_id = auth.uid())
    )
  )
);

-- 5. ESTABLISHMENTS: Authenticated users can view establishments (needed for pickup info)
CREATE POLICY "Authenticated can view establishments" ON public.establishments
FOR SELECT TO authenticated USING (true);
