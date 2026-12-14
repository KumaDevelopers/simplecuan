SELECT to_regclass('public.sc_doku_orders') IS NOT NULL AS orders,
 to_regclass('public.sc_doku_rate') IS NOT NULL AS rate_limit,
 to_regclass('public.sc_doku_slot_reserved') IS NOT NULL AS reservations,
 to_regprocedure('public.sc_doku_reserve(text,text,text,integer,text,text,text,text,text,text)') IS NOT NULL AS reserve_function,
 to_regprocedure('public.sc_doku_paid(text,text,integer)') IS NOT NULL AS payment_function,
 to_regprocedure('public.sc_doku_claim(text,text,text,text,text)') IS NOT NULL AS account_function,
 EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sc_members' AND column_name='customer_email') AS customer_details;
