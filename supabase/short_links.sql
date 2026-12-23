-- 단축 링크 1단계: schema.sql 다음, 새 앱을 배포하기 전에 적용한다. 기존 앱도 계속 동작한다.
-- 표를 직접 열지 않고 두 함수로만 읽고 쓰게 해, 남의 구조를 목록으로 훑을 수 없게 한다.
begin;

-- 이미 있는 링크도 적용한 날부터 1년 동안 열린다.
alter table public.shared_structures
  add column expires_at timestamptz not null default now() + interval '1 year';

create function public.get_shared(p_id text)
returns table (payload text, title text)
language sql stable security definer set search_path = ''
as $$
  select s.payload, s.title from public.shared_structures s
  where s.id = p_id and not s.hidden and s.expires_at > now();
$$;

-- 등록 횟수는 전체 합계로 제한한다. 사용자별로 세려면 IP를 저장해야 하는데, 넘쳐도 앱은 긴 링크로 대신한다.
create function public.put_shared(p_id text, p_payload text, p_title text default '')
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  -- 동시에 들어온 요청이 제한을 함께 빠져나가지 못하게 한 줄로 세운다.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('mol-craft.put_shared'));
  if (select count(*) >= 20 from public.shared_structures where created_at > now() - interval '1 minute')
     or (select count(*) >= 500 from public.shared_structures where created_at > now() - interval '1 day') then
    raise exception 'too many short links' using errcode = 'PT429'; -- PostgREST가 HTTP 429로 바꾼다.
  end if;
  if p_payload !~ '^[A-Za-z0-9_-]+$' then
    raise exception 'invalid payload' using errcode = '22023';
  end if;
  delete from public.shared_structures where expires_at <= now();
  insert into public.shared_structures (id, payload, title) values (p_id, p_payload, p_title);
end;
$$;

revoke execute on function public.get_shared(text) from public, authenticated;
revoke execute on function public.put_shared(text, text, text) from public, authenticated;
grant execute on function public.get_shared(text) to anon;
grant execute on function public.put_shared(text, text, text) to anon;

commit;
