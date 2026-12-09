create function public.list_feedback_with_reaction(p_service_key text, p_voter_id text)
returns table(id bigint, body text, service_key text, created_at timestamptz,
              like_count bigint, implemented_at timestamptz, liked boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if p_service_key = 'all' then
    return query
      select f.*, exists (select 1 from public.feedback_votes v
        where v.post_id = f.id and v.voter_id = p_voter_id)
      from public.list_all_feedback() f order by f.created_at desc;
  else
    return query
      select f.id, f.body, p_service_key, f.created_at, f.like_count, f.implemented_at,
        exists (select 1 from public.feedback_votes v
          where v.post_id = f.id and v.voter_id = p_voter_id)
      from public.list_feedback(p_service_key) f order by f.created_at desc;
  end if;
end;
$$;

revoke all on function public.list_feedback_with_reaction(text, text) from public, anon, authenticated;
grant execute on function public.list_feedback_with_reaction(text, text) to anon, authenticated;
