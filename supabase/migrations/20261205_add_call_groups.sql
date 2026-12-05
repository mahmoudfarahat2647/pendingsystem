-- Call List customizable customer groups (issue #364).
-- Reached only through authenticated /api/call-groups routes with the service
-- role: RLS is enabled with no anon/authenticated policies, matching todos.

CREATE TABLE IF NOT EXISTS public.call_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 40),
  color text NOT NULL CHECK (color IN ('red', 'orange', 'amber', 'green', 'teal', 'blue', 'indigo', 'purple', 'pink', 'slate')),
  sort_order integer NOT NULL CHECK (sort_order >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS call_groups_name_lower_uidx
  ON public.call_groups (lower(btrim(name)));

CREATE INDEX IF NOT EXISTS call_groups_sort_order_idx
  ON public.call_groups (sort_order ASC, created_at ASC, id ASC);

ALTER TABLE public.call_groups ENABLE ROW LEVEL SECURITY;

-- Atomically assign next sort_order under advisory lock so concurrent inserts
-- cannot collide or drift out of order.
CREATE OR REPLACE FUNCTION public.create_call_group(
  p_name text,
  p_color text
)
RETURNS public.call_groups
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_next_order integer;
  v_row public.call_groups;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('public.call_groups'));

  SELECT COALESCE(MAX(sort_order) + 1, 0)
  INTO v_next_order
  FROM public.call_groups;

  INSERT INTO public.call_groups (name, color, sort_order)
  VALUES (btrim(p_name), p_color, v_next_order)
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- Atomically swap sort_order with the adjacent group and normalize contiguous indices.
CREATE OR REPLACE FUNCTION public.reorder_call_group(
  p_id uuid,
  p_direction text
)
RETURNS SETOF public.call_groups
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_ids uuid[];
  v_idx integer;
  v_swap_idx integer;
  v_tmp uuid;
  v_pos integer;
BEGIN
  IF p_direction NOT IN ('up', 'down') THEN
    RAISE EXCEPTION 'Invalid reorder direction: %', p_direction USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('public.call_groups'));

  SELECT array_agg(id ORDER BY sort_order ASC, created_at ASC, id ASC)
  INTO v_ids
  FROM public.call_groups;

  IF v_ids IS NULL THEN
    RETURN;
  END IF;

  v_idx := array_position(v_ids, p_id);
  IF v_idx IS NULL THEN
    RETURN;
  END IF;

  v_swap_idx := CASE WHEN p_direction = 'up' THEN v_idx - 1 ELSE v_idx + 1 END;

  IF v_swap_idx >= 1 AND v_swap_idx <= array_length(v_ids, 1) THEN
    v_tmp := v_ids[v_idx];
    v_ids[v_idx] := v_ids[v_swap_idx];
    v_ids[v_swap_idx] := v_tmp;

    FOR v_pos IN 1..array_length(v_ids, 1) LOOP
      UPDATE public.call_groups
      SET sort_order = v_pos - 1,
          updated_at = now()
      WHERE id = v_ids[v_pos]
        AND sort_order IS DISTINCT FROM (v_pos - 1);
    END LOOP;
  END IF;

  RETURN QUERY
  SELECT *
  FROM public.call_groups
  ORDER BY sort_order ASC, created_at ASC, id ASC;
END;
$$;

-- Atomically clear persisted callGroupId across all stages (call + freeze)
-- and delete the group row without deleting any order rows.
CREATE OR REPLACE FUNCTION public.delete_call_group(
  p_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('public.call_groups'));

  UPDATE public.orders
  SET metadata = jsonb_set(COALESCE(metadata, '{}'::jsonb), '{callGroupId}', 'null'::jsonb, true)
  WHERE metadata->>'callGroupId' = p_id::text;

  DELETE FROM public.call_groups
  WHERE id = p_id;

  RETURN FOUND;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_call_group(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_call_group(text, text) TO service_role;

REVOKE EXECUTE ON FUNCTION public.reorder_call_group(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reorder_call_group(uuid, text) TO service_role;

REVOKE EXECUTE ON FUNCTION public.delete_call_group(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_call_group(uuid) TO service_role;

-- Centralized DB-level invariant: clear metadata.callGroupId on any stage change
-- except call <-> freeze.
CREATE OR REPLACE FUNCTION public.clear_call_group_on_stage_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.stage IS DISTINCT FROM OLD.stage
    AND NOT (OLD.stage = 'call' AND NEW.stage = 'freeze')
    AND NOT (OLD.stage = 'freeze' AND NEW.stage = 'call')
    AND (NEW.metadata ? 'callGroupId')
    AND (NEW.metadata->>'callGroupId') IS NOT NULL
  THEN
    NEW.metadata := jsonb_set(COALESCE(NEW.metadata, '{}'::jsonb), '{callGroupId}', 'null'::jsonb, true);
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER orders_clear_call_group_on_stage_change
  BEFORE UPDATE OF stage ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.clear_call_group_on_stage_change();
