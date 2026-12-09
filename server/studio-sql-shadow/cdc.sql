-- Staging only. Use a dedicated non-public replication login.
begin;
create schema studio_cdc;
revoke all on schema studio_cdc from public;
create table studio_cdc.applied (
  direction text not null check (direction in ('forward','reverse')),
  commit_lsn pg_lsn not null,
  primary key(direction,commit_lsn)
);
create table studio_cdc.allowed_relations (
  relation regclass primary key,
  source_table text unique
);

create function studio_cdc.apply_envelope(p_direction text,p_lsn pg_lsn,p_data jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare
  ev jsonb; rel regclass; col_list text; values_list text; set_list text;
  key_names text[]; supplied_keys text[]; predicates text;
  row_data jsonb; old_data jsonb; changed bigint;
begin
  if jsonb_typeof(p_data->'change') is distinct from 'array' then
    raise exception 'Invalid WAL transaction';
  end if;
  insert into studio_cdc.applied values (p_direction,p_lsn) on conflict do nothing;
  if not found then return false; end if;
  for ev in select value from jsonb_array_elements(p_data->'change') loop
    -- Non-public provider or checkpoint schemas are always outside this migration.
    if ev->>'schema' is distinct from 'public' then continue; end if;
    select a.relation into rel from studio_cdc.allowed_relations a
    where (a.source_table=ev->>'table' or
      (a.source_table is null and a.relation=to_regclass(format('%I.%I',ev->>'schema',ev->>'table'))));
    if rel is null then
      raise exception 'Unmapped public relation in WAL transaction';
    end if;
    if ev->>'kind' is null or ev->>'kind' not in ('insert','update','delete') then
      raise exception 'Unsupported WAL operation';
    end if;
    if ev->>'kind' <> 'delete' then
      if jsonb_typeof(ev->'columnnames') is distinct from 'array' or
         jsonb_typeof(ev->'columnvalues') is distinct from 'array' or exists(
           select 1 from jsonb_array_elements_text(ev->'columnnames') as n(name)
           where not exists (
             select 1 from pg_attribute a where a.attrelid=rel and a.attname=n.name and a.attnum>0 and not a.attisdropped
           )
         ) then raise exception 'Unknown WAL column'; end if;
      select jsonb_object_agg(k,v), string_agg(format('%I',k),',' order by k),
             string_agg(format('n.%I',k),',' order by k),
             string_agg(format('%I=n.%I',k,k),',' order by k)
               filter (where a.attidentity <> 'a')
        into row_data,col_list,values_list,set_list
      from rows from (jsonb_array_elements_text(ev->'columnnames'),jsonb_array_elements(ev->'columnvalues')) as t(k,v)
      join pg_attribute a on a.attrelid=rel and a.attname=t.k
      where a.attnum>0 and not a.attisdropped and a.attgenerated='';
      if row_data is null or jsonb_array_length(ev->'columnnames') <> jsonb_array_length(ev->'columnvalues') then
        raise exception 'Incomplete WAL row';
      end if;
    end if;
    if ev->>'kind' = 'insert' then
      execute format('insert into %s(%s) overriding system value select %s from jsonb_populate_record(null::%s,$1) n',
        rel,col_list,values_list,rel) using row_data;
    else
      select array_agg(a.attname::text order by a.attname::text) into key_names
      from pg_index i join pg_attribute a on a.attrelid=i.indrelid and a.attnum=any(i.indkey)
      where i.indrelid=rel and i.indisprimary;
      select array_agg(k order by k), jsonb_object_agg(k,v),
             string_agg(format('t.%I is not distinct from o.%I',k,k),' and ' order by k)
        into supplied_keys,old_data,predicates
      from rows from (jsonb_array_elements_text(ev->'oldkeys'->'keynames'),jsonb_array_elements(ev->'oldkeys'->'keyvalues')) as t(k,v);
      if key_names is null or supplied_keys is distinct from key_names or
         jsonb_array_length(ev->'oldkeys'->'keynames') <> jsonb_array_length(ev->'oldkeys'->'keyvalues') then
        raise exception 'Missing exact primary-key identity';
      end if;
      if ev->>'kind' = 'update' then
        if set_list is null or exists (
          select 1 from pg_attribute a where a.attrelid=rel and a.attidentity='a' and
            row_data ? a.attname::text and
            (row_data->a.attname::text) is distinct from (old_data->a.attname::text)
        ) then raise exception 'Unsupported identity mutation'; end if;
        execute format('update %s t set %s from jsonb_populate_record(null::%s,$1) n,jsonb_populate_record(null::%s,$2) o where %s',
          rel,set_list,rel,rel,predicates) using row_data,old_data;
      else
        execute format('delete from %s t using jsonb_populate_record(null::%s,$1) o where %s',
          rel,rel,predicates) using old_data;
      end if;
      get diagnostics changed = row_count;
      if changed <> 1 then raise exception 'Destination drift: WAL row was not updated exactly once'; end if;
    end if;
  end loop;
  return true;
end;
$$;
revoke all on function studio_cdc.apply_envelope(text,pg_lsn,jsonb) from public;
commit;
