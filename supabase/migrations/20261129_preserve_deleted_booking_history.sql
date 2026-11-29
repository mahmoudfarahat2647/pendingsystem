-- Preserve only the fields Booking Inquiry needs. There is deliberately no
-- foreign key back to orders, which can still be permanently deleted.
CREATE TABLE public.deleted_booking_history (
  id uuid PRIMARY KEY,
  booking_date text NOT NULL CHECK (booking_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  customer_name text NOT NULL,
  vin text NOT NULL,
  model text NOT NULL,
  part_number text NOT NULL,
  description text NOT NULL,
  parts jsonb NOT NULL
);

ALTER TABLE public.deleted_booking_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.deleted_booking_history FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.preserve_deleted_booking_history()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- The AFTER DELETE trigger writes in the same transaction as the delete,
  -- including bulk deletes. A failed insert rolls the deletion back.
  INSERT INTO public.deleted_booking_history (
    id, booking_date, customer_name, vin, model, part_number, description, parts
  )
  VALUES (
    OLD.id,
    OLD.metadata->>'bookingDate',
    coalesce(nullif(OLD.customer_name, ''), OLD.metadata->>'customerName', ''),
    coalesce(nullif(OLD.vin, ''), OLD.metadata->>'vin', ''),
    coalesce(OLD.metadata->'model'->>0, OLD.metadata->>'model', ''),
    coalesce(OLD.metadata->>'partNumber', ''),
    coalesce(OLD.metadata->>'description', ''),
    CASE WHEN jsonb_typeof(OLD.metadata->'parts') = 'array'
      THEN OLD.metadata->'parts' ELSE '[]'::jsonb END
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.preserve_deleted_booking_history() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER preserve_deleted_booking_history
AFTER DELETE ON public.orders
FOR EACH ROW
WHEN (OLD.stage IN ('booking', 'archive')
  AND OLD.metadata->>'bookingDate' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
EXECUTE FUNCTION public.preserve_deleted_booking_history();
