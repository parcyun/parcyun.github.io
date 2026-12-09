set local lock_timeout='750ms'; set local statement_timeout='12s';
-- Install in source-authoritative mode; no outbound traffic or change of data owner.
-- Contract placeholder with the checked-in legacy-write-contract.json.
create schema studio_route;
revoke all on schema studio_route from public, anon, authenticated;
create table studio_route.control (
  singleton boolean primary key check(singleton),
  writer text not null check(writer in ('source','seoul')),
  epoch bigint not null check(epoch>=0),
  endpoint text,
  signing_key text,
  check (writer='source' or (endpoint is not null and signing_key is not null))
);
insert into studio_route.control values(true,'source',0,null,null);

create function studio_route.source_writer() returns boolean
language plpgsql volatile security definer set search_path='' as $$
declare selected text;
begin
  perform pg_advisory_xact_lock_shared(5107946,120904);
  select writer into strict selected from studio_route.control where singleton;
  return selected='source';
end;
$$;

create function studio_route.forward_rpc(rpc text,args jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare
  endpoint_url text; key text; stamp text; payload text; sig text;
  status_code integer; response_body text; answer jsonb; req uuid:=gen_random_uuid();
  attempt int;
begin
  select endpoint,signing_key into strict endpoint_url,key
    from studio_route.control where singleton and writer='seoul';
  if endpoint_url !~ '^https://studio-legacy-bridge-[a-z0-9-]+\.[a-z0-9.-]*run\.app/bridge$' or key !~ '^[a-f0-9]{64}$' then
    raise exception 'Writer bridge not configured';
  end if;
  payload:=jsonb_build_object('rpc',rpc,'requestId',req,'args',args)::text;
  perform set_config('http.curlopt_connecttimeout_ms','700',true);
  perform set_config('http.curlopt_timeout_ms','1000',true);
  for attempt in 1..2 loop
    stamp:=floor(extract(epoch from clock_timestamp()))::bigint::text;
    sig:=encode(extensions.hmac(stamp||'.'||payload,key,'sha256'),'hex');
    begin
      execute $http$
        select status,content from extensions.http(
          row('POST',$1,array[extensions.http_header('X-Studio-Timestamp',$2),
          extensions.http_header('X-Studio-Signature',$3)],'application/json',$4)::extensions.http_request)
      $http$ into status_code,response_body using endpoint_url,stamp,sig,payload;
      exit when status_code<500;
    exception when others then
      status_code:=null;
    end;
  end loop;
  if status_code=204 then return null; end if;
  if status_code=200 then return response_body::jsonb; end if;
  if status_code=400 then
    answer:=response_body::jsonb;
    raise exception using message=coalesce(answer->>'message','Invalid write request');
  end if;
  -- A transport failure can follow a committed remote operation. Never write locally as fallback.
  raise exception using errcode='58000',message='Writer temporarily unreachable';
end;
$$;

revoke all on function studio_route.source_writer(),studio_route.forward_rpc(text,jsonb) from public,anon,authenticated;
do $install$
declare
  spec jsonb; rpc text; proc_identity regprocedure; proc pg_proc%rowtype;
  sig text; args text; res text; original text; params text; fields text;
  local_call text; remote_call text; logic text;
begin
  for spec in select value from jsonb_array_elements($contract$[["admin_apply_component_design",["p_pw","p_component_key","p_reset_properties","p_values"],["text","text","text[]","jsonb"],true],["admin_delete_career_item",["p_pw","p_id"],["text","text"],true],["admin_delete_career_section",["p_pw","p_id"],["text","text"],true],["admin_delete_component_design",["p_pw","p_component_key"],["text","text"],false],["admin_delete_component_design_property",["p_pw","p_component_key","p_property"],["text","text","text"],true],["admin_delete_content",["p_pw","p_key"],["text","text"],true],["admin_delete_feedback",["p_pw","p_id"],["text","bigint"],false],["admin_delete_resource",["p_pw","p_id"],["text","text"],true],["admin_delete_review",["p_pw","p_id"],["text","bigint"],false],["admin_delete_site_design",["p_pw","p_key"],["text","text"],true],["admin_delete_site_design_keys",["p_pw","p_keys"],["text","text[]"],true],["admin_delete_work",["p_pw","p_num"],["text","text"],true],["admin_mark_feedback_implemented",["p_pw","p_id"],["text","bigint"],false],["admin_save_career_item",["p_pw","p_row"],["text","jsonb"],true],["admin_save_career_section",["p_pw","p_row"],["text","jsonb"],true],["admin_save_component_design",["p_pw","p_component_key","p_values"],["text","text","jsonb"],false],["admin_save_content",["p_pw","p_key","p_value"],["text","text","text"],true],["admin_save_resource",["p_pw","p_row"],["text","jsonb"],true],["admin_save_site_design",["p_pw","p_key","p_value"],["text","text","jsonb"],true],["admin_save_site_design_migrating",["p_pw","p_key","p_legacy_key","p_value"],["text","text","text","jsonb"],true],["admin_save_work",["p_pw","p_row"],["text","jsonb"],true],["admin_set_feedback_service",["p_pw","p_id","p_service_key"],["text","bigint","text"],false],["admin_set_feedback_status",["p_pw","p_id","p_status"],["text","bigint","text"],true],["admin_set_review_service",["p_pw","p_id","p_service_key"],["text","bigint","text"],false],["admin_set_review_status",["p_pw","p_id","p_status"],["text","bigint","text"],false],["bump_resource",["p_resource_id","p_kind"],["text","text"],true],["bump_visit",["p_path"],["text"],false],["submit_feedback",["p_body","p_source_path","p_author_id"],["text","text","text"],false],["submit_feedback",["p_body","p_source_path","p_author_id","p_service_key"],["text","text","text","text"],false],["submit_review",["p_rating","p_body"],["integer","text"],false],["submit_review",["p_rating","p_body","p_service_key","p_voter_id"],["integer","text","text","text"],false],["toggle_feedback_like",["p_post_id","p_voter_id"],["bigint","text"],false],["toggle_review_like",["p_review_id","p_voter_id"],["bigint","text"],false]]$contract$::jsonb) loop
    rpc:=spec->>0;
    select string_agg(value,', ' order by ordinality) into sig
      from jsonb_array_elements_text(spec->2) with ordinality;
    proc_identity:=to_regprocedure(format('public.%I(%s)',rpc,coalesce(sig,'')));
    if proc_identity is null then raise exception 'Missing live write signature: %',rpc; end if;
    select * into strict proc from pg_proc where pg_proc.oid=proc_identity::oid;
    if not proc.prosecdef or proc.proretset or proc.pronargdefaults<>0 or
       pg_get_userbyid(proc.proowner)<>current_user or
       to_jsonb(proc.proargnames[1:proc.pronargs]) is distinct from spec->1 then
      raise exception 'Unsupported live function: %',rpc;
    end if;
    args:=pg_get_function_arguments(proc_identity::oid);
    res:=pg_get_function_result(proc_identity::oid);
    if res not in ('json','jsonb','void') then raise exception 'Unsupported response type: %',rpc; end if;
    original:=pg_get_functiondef(proc_identity::oid);
    if not starts_with(original,'CREATE OR REPLACE FUNCTION public.'||rpc||'(') then
      raise exception 'Unexpected function definition: %',rpc;
    end if;
    execute 'CREATE FUNCTION studio_route.local_'||rpc||substr(original,length('CREATE OR REPLACE FUNCTION public.'||rpc)+1);
    execute format('revoke all on function studio_route.local_%s(%s) from public,anon,authenticated',rpc,sig);
    select string_agg('$'||ordinality,',' order by ordinality),
           string_agg(format('%L,$%s',value,ordinality),',' order by ordinality)
      into params,fields from jsonb_array_elements_text(spec->1) with ordinality;
    local_call:=format('studio_route.local_%s(%s)',rpc,params);
    remote_call:=format('studio_route.forward_rpc(%L,jsonb_build_object(%s))',rpc,fields);
    logic:=case when res='void'
      then format('begin if studio_route.source_writer() then perform %s; else perform %s; end if; return; end;',local_call,remote_call)
      else format('begin if studio_route.source_writer() then return %s; else return (%s)::%s; end if; end;',local_call,remote_call,res)
    end;
    execute format('create or replace function public.%I(%s) returns %s language plpgsql volatile security definer set search_path='''' as %L',rpc,args,res,logic);
  end loop;
end $install$;
