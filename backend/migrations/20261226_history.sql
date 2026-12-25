create table evo_private.history (
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision uuid not null default gen_random_uuid(),
 chats jsonb not null check(jsonb_typeof(chats)='array' and jsonb_array_length(chats)<=100 and octet_length(chats::text)<=1048576)
);
alter table evo_private.history enable row level security;
create policy own_history on evo_private.history for all to authenticated
 using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
grant select,insert,update,delete on evo_private.history to authenticated;

create function public.evo_history(action text, payload jsonb default '{}')
returns jsonb language plpgsql security invoker set search_path='' as $$
declare learner uuid:=auth.uid(); current_revision uuid; data jsonb;
begin
 if learner is null then raise exception 'Sign in required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(learner::text,0));
 select revision,chats into current_revision,data from evo_private.history where user_id=learner;
 if action='DELETE /workspace' then
   delete from evo_private.history where user_id=learner;
   return public.evo_workspace(action,payload);
 elsif action='GET /history' then null;
 elsif action in ('PUT /history','DELETE /history') then
   if current_revision is distinct from (payload->>'revision')::uuid then
     raise sqlstate 'PT409' using message='Conversation history changed';
   end if;
   if action='DELETE /history' then
     delete from evo_private.history where user_id=learner;
     return jsonb_build_object('revision',null,'chats','[]'::jsonb);
   end if;
   insert into evo_private.history(user_id,chats) values(learner,payload->'chats')
     on conflict(user_id) do update set chats=excluded.chats,revision=gen_random_uuid()
     returning revision into current_revision;
   return jsonb_build_object('revision',current_revision);
 else raise exception 'Unknown action';
 end if;
 return jsonb_build_object('revision',current_revision,'chats',coalesce(data,'[]'::jsonb));
end $$;
revoke all on function public.evo_history(text,jsonb) from public,anon;
grant execute on function public.evo_history(text,jsonb) to authenticated;
