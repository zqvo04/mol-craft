-- 단축 링크 2단계: 함수를 쓰는 새 앱이 배포된 뒤에 적용한다. 먼저 적용하면 이전 앱의 단축 링크가 끊긴다.
begin;

drop policy "anon read visible" on public.shared_structures;
drop policy "anon insert" on public.shared_structures;
revoke all on public.shared_structures from anon, authenticated;

-- 카탈로그는 읽기만 한다.
revoke all on public.molecule_catalog from anon, authenticated;
grant select on public.molecule_catalog to anon, authenticated;
revoke all on sequence public.molecule_catalog_id_seq from anon, authenticated;

-- 즐겨찾기 표는 로그인 사용자용으로 만들어 두었고 지금은 쓰지 않는다.
revoke all on public.molecule_favorites from anon;

commit;
