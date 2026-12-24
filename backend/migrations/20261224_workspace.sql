-- Only the authenticated learner can operate on their own records.
grant usage on schema evo_private to authenticated;
grant select, insert, update, delete on evo_private.profiles, evo_private.tasks to authenticated;
create policy evo_own_profiles on evo_private.profiles for all to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy evo_own_tasks on evo_private.tasks for all to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.evo_workspace(action text, payload jsonb default '{}')
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  learner uuid := auth.uid();
  item text;
  goal_text text := btrim(coalesce(payload->>'goal',''));
  result jsonb;
begin
  if learner is null then raise exception 'Sign in required'; end if;
  if action = 'GET /overview' then
    null;
  elsif action = 'PUT /students/me' then
    if length(payload->>'name') > 60 or length(goal_text)>240
      or length(payload->>'subjects')>240 or length(payload->>'language')>40
      or length(payload->>'pace')>40 or length(payload->>'style')>40
      or payload->>'level' not in ('','School','College','Independent learner','Exam preparation')
    then raise exception 'Invalid profile'; end if;
    insert into evo_private.profiles(user_id,name,level,goal,subjects,language,pace,style)
    values (learner,btrim(payload->>'name'),payload->>'level',goal_text,
      btrim(payload->>'subjects'),btrim(payload->>'language'),btrim(payload->>'pace'),btrim(payload->>'style'))
    on conflict(user_id) do update set name=excluded.name,level=excluded.level,goal=excluded.goal,
      subjects=excluded.subjects,language=excluded.language,pace=excluded.pace,style=excluded.style;
  elsif action in ('POST /plans','POST /tasks') then
    if action='POST /plans' then
      if length(goal_text) not between 1 and 240 or coalesce(jsonb_array_length(payload->'steps'),0) not between 1 and 8
      then raise exception 'Invalid plan'; end if;
      insert into evo_private.profiles(user_id,goal) values (learner,goal_text)
      on conflict(user_id) do update set goal=excluded.goal;
    end if;
    for item in select btrim(value->>'title') from jsonb_array_elements(
      case when action='POST /plans' then payload->'steps' else jsonb_build_array(payload) end)
    loop
      if item is null or length(item) not between 1 and 180 then raise exception 'Invalid task'; end if;
      if action='POST /tasks' or not exists(select 1 from evo_private.tasks where user_id=learner and title=item) then
        insert into evo_private.tasks(id,user_id,title,done,created_at)
        values(gen_random_uuid(),learner,item,false,clock_timestamp());
      end if;
    end loop;
  elsif action='PATCH /tasks' and jsonb_typeof(payload->'done')='boolean' then
    update evo_private.tasks set done=(payload->>'done')::boolean where id=(payload->>'id')::uuid and user_id=learner;
    if not found then raise exception 'Task unavailable'; end if;
  elsif action='DELETE /tasks' then
    delete from evo_private.tasks where id=(payload->>'id')::uuid and user_id=learner;
  elsif action='DELETE /workspace' then
    delete from evo_private.tasks where user_id=learner;
    delete from evo_private.profiles where user_id=learner;
  else raise exception 'Unknown workspace action';
  end if;
  select jsonb_build_object('profile',coalesce((select to_jsonb(p)-'user_id' from evo_private.profiles p where user_id=learner),
      '{"name":"","goal":"","level":""}'::jsonb),
    'tasks',coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'done',done) order by created_at,id)
      from evo_private.tasks where user_id=learner),'[]'::jsonb)) into result;
  return result;
end $$;
revoke all on function public.evo_workspace(text,jsonb) from public, anon;
grant execute on function public.evo_workspace(text,jsonb) to authenticated;
