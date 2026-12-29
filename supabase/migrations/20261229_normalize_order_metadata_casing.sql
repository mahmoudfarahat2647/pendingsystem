-- #406: give each case-duplicated value in orders.metadata one spelling
-- (the majority variant). Data-only, no schema change, safe to re-run.

UPDATE public.orders
SET metadata = jsonb_set(metadata, '{model}', '"DUSTER III"')
WHERE metadata->>'model' = 'Duster III';

UPDATE public.orders
SET metadata = jsonb_set(metadata, '{repairSystem}', '"cash"')
WHERE metadata->>'repairSystem' = 'Cash';

UPDATE public.orders
SET metadata = jsonb_set(metadata, '{status}', '"Pending"')
WHERE metadata->>'status' = 'PENDING';

UPDATE public.orders
SET metadata = jsonb_set(metadata, '{requester}', '"n/a"')
WHERE metadata->>'requester' = 'N/A';
