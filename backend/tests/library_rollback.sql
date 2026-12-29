-- Isolated temporary subjects. All records and settings roll back.
begin;
select set_config('evo.test_a',gen_random_uuid()::text,true);
select set_config('evo.test_b',gen_random_uuid()::text,true);
insert into auth.users(id) values(current_setting('evo.test_a')::uuid),(current_setting('evo.test_b')::uuid);
set local role authenticated;
do $$
declare saved jsonb;
begin
 perform set_config('request.jwt.claim.sub',current_setting('evo.test_a'),true);
 saved:=public.evo_library('PUT /library','{"entries":[{"title":"Ecology"}]}');
 if saved->>'revision' is null then raise exception 'Missing revision'; end if;
 begin
   perform public.evo_library('PUT /library','{"entries":[]}');
   raise exception 'Stale write accepted';
 exception when sqlstate 'PT409' then null;
 end;
 perform set_config('request.jwt.claim.sub',current_setting('evo.test_b'),true);
 if public.evo_library('GET /library')->'entries'<>'[]'::jsonb
   or exists(select from evo_private.study_library)
 then raise exception 'Isolation failed'; end if;
 perform set_config('request.jwt.claim.sub',current_setting('evo.test_a'),true);
 if public.evo_library('GET /library')#>>'{entries,0,title}' is distinct from 'Ecology' then raise exception 'Read failed'; end if;
 perform public.evo_workspace('POST /plans','{"goal":"Ecology","steps":[{"title":"Read"}]}');
 perform public.evo_history('DELETE /workspace');
 if public.evo_library('GET /library')->'entries'<>'[]'::jsonb then raise exception 'Clear failed'; end if;
end $$;
select 'isolation, conflict, read, plan and reset passed' as result;
rollback;
