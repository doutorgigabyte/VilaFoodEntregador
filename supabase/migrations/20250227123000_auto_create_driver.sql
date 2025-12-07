/*
  # Auto-Create Driver Profile
  
  Creates a trigger to automatically insert a row into public.delivery_drivers
  whenever a new user signs up via Supabase Auth.
  
  ## Metadata:
  - Schema-Category: "Safe"
  - Impact-Level: "Low"
  - Requires-Backup: false
  
  ## Details:
  - Function: public.handle_new_user()
  - Trigger: on_auth_user_created on auth.users
*/

-- Create the function that handles the new user insertion
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.delivery_drivers (user_id, name, vehicle_type, is_active, is_available)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'name', 'Entregador Novo'),
    'Moto', -- Default vehicle
    true,   -- Active by default for testing
    false   -- Offline by default
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop the trigger if it exists to avoid duplicates
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Create the trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
