begin;
insert into auth.users(id) values('cf7bf29f-ff99-426a-97e9-cfde3cbac931'),('cf7bf29f-ff99-426a-97e9-cfde3cbac932');
set local role authenticated;
set local request.jwt.claim.sub='cf7bf29f-ff99-426a-97e9-cfde3cbac931';
do $$ declare v jsonb; begin
v:=public.evo_history('PUT /history','{"chats":[{"id":"sample"}]}');
if jsonb_array_length(public.evo_history('GET /history')->'chats')<>1 then raise exception 'write failed'; end if;
begin
 perform public.evo_history('PUT /history','{"chats":[]}');
 raise exception 'stale write accepted';
exception when sqlstate 'PT409' then null; end;
end $$;
set local request.jwt.claim.sub='cf7bf29f-ff99-426a-97e9-cfde3cbac932';
do $$ begin
 if exists(select from evo_private.history) then raise exception 'history leak'; end if;
end $$;
set local request.jwt.claim.sub='cf7bf29f-ff99-426a-97e9-cfde3cbac931';
do $$ begin
 perform public.evo_history('DELETE /workspace');
 if exists(select from evo_private.history) then raise exception 'reset failed'; end if;
end $$;
rollback;
