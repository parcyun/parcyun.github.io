-- Emergency source-mode reversion only. Do not run after switching to Seoul
-- unless the reverse stream has drained and the authoritative writer is source again.
do $restore$
declare
  p record; definition text; prefix text; function_name text;
begin
  perform pg_advisory_xact_lock(5107946,120904);
  if (select writer from studio_route.control where singleton) is distinct from 'source' then
    raise exception 'Source is not the authoritative writer';
  end if;
  for p in select oid,proname from pg_proc where pronamespace='studio_route'::regnamespace and starts_with(proname,'local_') loop
    function_name:=substr(p.proname,7);
    prefix:='CREATE OR REPLACE FUNCTION studio_route.'||p.proname;
    definition:=pg_get_functiondef(p.oid);
    if not starts_with(definition,prefix||'(') then raise exception 'Unexpected local backup definition'; end if;
    execute 'CREATE OR REPLACE FUNCTION public.'||function_name||substr(definition,length(prefix)+1);
  end loop;
end $restore$;
