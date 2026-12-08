-- Dedicated TenTen Cross scope; existing records and moderation/auth rules stay intact.
alter table public.reviews drop constraint if exists reviews_service_key_check;
alter table public.reviews add constraint reviews_service_key_check
 check (service_key in ('home','spell-drill','atlas-gears','geoweb','works','tentencross','other','unclassified'));
alter table public.feedback_posts drop constraint if exists feedback_posts_service_key_check;
alter table public.feedback_posts add constraint feedback_posts_service_key_check
 check (service_key in ('home','spell-drill','atlas-gears','geoweb','works','tentencross','other','unclassified'));

do $$
declare f record; definition text;
begin
 for f in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname in ('submit_review','list_reviews','submit_feedback','list_feedback','admin_set_review_service','admin_set_feedback_service')
 and pg_get_functiondef(p.oid) ~ '''works'''
 loop
  definition:=pg_get_functiondef(f.oid);
  if position('''tentencross''' in definition)=0 then
   definition:=regexp_replace(definition,'''geoweb''\s*,\s*''works''','''geoweb'',''works'',''tentencross''','g');
   if position('''tentencross''' in definition)=0 then raise exception 'Unrecognized service allow-list: %',f.oid::regprocedure; end if;
   execute definition;
  end if;
 end loop;
 select pg_get_functiondef('public.service_key_for_source_path(text)'::regprocedure) into definition;
 if position('when ''/tentencross''' in definition)=0 then
  definition:=replace(definition,'when ''/world-map'' then ''geoweb''','when ''/world-map'' then ''geoweb'' when ''/tentencross'' then ''tentencross'' when ''/tenten-cross'' then ''tentencross''');
  definition:=replace(definition,'geoweb|works|other','geoweb|works|tentencross|other');
  execute definition;
 end if;
end $$;
