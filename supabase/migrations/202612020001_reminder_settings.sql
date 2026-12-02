-- Measuring Instrument System — Global Email Reminder Settings
-- Stores single system-wide reminder lead time (1..90 days, default 7) configurable from Admin UI.

CREATE TABLE IF NOT EXISTS public.app_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  reminder_days_before integer NOT NULL DEFAULT 7
    CHECK (reminder_days_before >= 1 AND reminder_days_before <= 90),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

COMMENT ON TABLE public.app_settings IS 'Singleton system-wide configuration (id = 1) managed exclusively by app_admins.';
COMMENT ON COLUMN public.app_settings.reminder_days_before IS 'Days before expiry_date to send the single automated GAS email reminder (1..90).';

INSERT INTO public.app_settings (id, reminder_days_before)
VALUES (1, 7)
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.fn_app_settings_before_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  IF auth.uid() IS NOT NULL THEN
    NEW.updated_by := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_app_settings_before_update ON public.app_settings;
CREATE TRIGGER trg_app_settings_before_update
  BEFORE UPDATE ON public.app_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_app_settings_before_update();

-- Allow 'scheduled' alongside legacy '7_day' and 'catch_up' in reminder_logs
ALTER TABLE public.reminder_logs
  DROP CONSTRAINT IF EXISTS reminder_logs_reminder_type_check;

ALTER TABLE public.reminder_logs
  ADD CONSTRAINT reminder_logs_reminder_type_check
  CHECK (reminder_type IN ('7_day', 'scheduled', 'catch_up'));

-- Least-privilege grants & strict RLS on app_settings
REVOKE ALL ON TABLE public.app_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON TABLE public.app_settings TO authenticated;
GRANT ALL ON TABLE public.app_settings TO service_role;

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS app_settings_admin_select ON public.app_settings;
CREATE POLICY app_settings_admin_select
  ON public.app_settings
  FOR SELECT
  TO authenticated
  USING (public.is_app_admin());

DROP POLICY IF EXISTS app_settings_admin_update ON public.app_settings;
CREATE POLICY app_settings_admin_update
  ON public.app_settings
  FOR UPDATE
  TO authenticated
  USING (public.is_app_admin())
  WITH CHECK (public.is_app_admin());

NOTIFY pgrst, 'reload schema';
