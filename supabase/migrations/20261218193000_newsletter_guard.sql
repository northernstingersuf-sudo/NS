drop policy if exists anon_subscribe on public.newsletter_subscribers;
alter table public.newsletter_subscribers enable row level security;
revoke insert, update, delete, truncate on public.newsletter_subscribers from public, anon, authenticated;
revoke select on public.newsletter_subscribers from public, anon;

-- One expiring bucket per reservation gives a rolling window, including at
-- window boundaries. Keys derive only from independent server HMACs.
create function private.newsletter_slot(seed text, capacity integer, seconds integer)
returns integer language plpgsql set search_path = '' as $$
declare
  prefix text := left(seed,60);
  used integer := 0;
  available text;
begin
  if seed is null or seed !~ '^[a-f0-9]{64}$' or capacity is null or capacity not between 1 and 1000 then
    raise exception 'invalid newsletter limit';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(seed, 0));
  -- Count all outstanding slots even when an operator lowers the budget.
  select count(*) into used from private.rate_limit_buckets
    where bucket_key between prefix || '0000' and prefix || 'ffff'
      and expires_at > clock_timestamp();
  if used >= capacity then return 0; end if;
  select prefix || lpad(to_hex(i),4,'0') into available
    from generate_series(1,capacity) i
    where not exists (select from private.rate_limit_buckets
      where bucket_key=prefix || lpad(to_hex(i),4,'0') and expires_at>clock_timestamp())
    limit 1;
  if public.consume_rate_limit(available,1,seconds) then return used+1; end if;
  return 0;
end;
$$;
revoke all on function private.newsletter_slot from public, anon, authenticated;

create function public.reserve_newsletter(p_keys text[], p_hour integer, p_day integer,
  p_email text, p_token uuid, p_version text, p_consent text)
returns text language plpgsql security definer set search_path = '' as $$
declare hourly integer;
begin
  if private.newsletter_slot(p_keys[1],3,600)=0 or
     private.newsletter_slot(p_keys[2],10,86400)=0 then return 'ip'; end if;
  -- Roll back partial mail reservations on denial, retaining IP attempts.
  begin
    if private.newsletter_slot(p_keys[3],1,1800)=0 or
       private.newsletter_slot(p_keys[4],3,86400)=0 then raise exception 'email'; end if;
    insert into public.newsletter_subscribers as s
      (email,confirmation_token,consented_at,consent_source,consent_version,consent_text)
    values (p_email,p_token,clock_timestamp(),'footer',p_version,p_consent)
    on conflict(email) do update set
      confirmation_token=p_token, consented_at=excluded.consented_at, consent_source='footer',
      consent_version=p_version, consent_text=p_consent, unsubscribe_token=gen_random_uuid(), unsubscribed_at=null
    where s.confirmed_at is null
      and (s.unsubscribed_at is not null or s.consented_at <= clock_timestamp()-interval '30 minutes');
    if not found then raise exception 'existing'; end if;
    hourly := private.newsletter_slot(p_keys[5],p_hour,3600);
    if hourly=0 or private.newsletter_slot(p_keys[6],p_day,86400)=0 then raise exception 'budget'; end if;
    if hourly >= ceil(p_hour*0.75) and public.consume_rate_limit(p_keys[7],1,3600) then return 'alert'; end if;
    return 'send';
  exception when raise_exception then
    if sqlerrm in ('email','existing','budget') then return sqlerrm; end if;
    raise;
  end;
end;
$$;
revoke all on function public.reserve_newsletter from public, anon, authenticated;
grant execute on function public.reserve_newsletter to service_role;
select cron.schedule('newsletter-expiry','17 * * * *',
  $$delete from public.newsletter_subscribers where confirmed_at is null and consented_at < now()-interval '48 hours'$$);
notify pgrst, 'reload schema';
