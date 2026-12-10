-- Run once in the chosen Supabase PostgreSQL project. Seed confirmed inventory separately.
create table public.aurelian_inventory(product_id text not null, size text not null, remaining integer not null check(remaining>=0), primary key(product_id,size));
create table public.aurelian_orders(reference uuid primary key default gen_random_uuid(), request_key uuid unique not null, payload jsonb not null, bucket text not null, placed_at timestamptz not null default now());
create index on public.aurelian_orders(bucket,placed_at);
alter table public.aurelian_inventory enable row level security;
alter table public.aurelian_orders enable row level security;
revoke all on public.aurelian_inventory,public.aurelian_orders from public,anon,authenticated;
create function public.accept_aurelian_order(request_key uuid,payload jsonb,bucket text) returns jsonb
language plpgsql security invoker set search_path=public as $$
declare previous public.aurelian_orders; line jsonb; ref uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended($1::text,0));
 select o.* into previous from aurelian_orders o where o.request_key=$1;
 if found then
   if (previous.payload-'items') is distinct from ($2-'items') or
      (select jsonb_agg(x-'stock') from jsonb_array_elements(previous.payload->'items') x) is distinct from
      (select jsonb_agg(x-'stock') from jsonb_array_elements($2->'items') x) then raise exception 'Checkout changed'; end if;
   return jsonb_build_object('reference',previous.reference,'created',false);
 end if;
 perform pg_advisory_xact_lock(hashtextextended($3,1));
 if (select count(*) from aurelian_orders o where o.bucket=$3 and placed_at>now()-interval '10 minutes')>=5 then raise exception 'Order limit'; end if;
 for line in select value from jsonb_array_elements($2->'items') order by value->>'id',value->>'size' loop
   update aurelian_inventory set remaining=remaining-(line->>'quantity')::integer
   where product_id=line->>'id' and size=line->>'size' and remaining>=(line->>'quantity')::integer and (line->>'quantity')::integer>0;
   if not found then raise exception 'Unavailable'; end if;
 end loop;
 insert into aurelian_orders(request_key,payload,bucket) values ($1,$2,$3) returning reference into ref;
 return jsonb_build_object('reference',ref,'created',true);
end $$;
revoke all on function public.accept_aurelian_order(uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.accept_aurelian_order(uuid,jsonb,text) to service_role;
grant select, insert on public.aurelian_orders to service_role;
grant select, update on public.aurelian_inventory to service_role;
