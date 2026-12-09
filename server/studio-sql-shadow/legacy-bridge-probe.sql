-- Replaced by the verifier from trusted staging settings, never committed with secrets.
-- The source extension and function exist only inside the rolled-back subtransaction.
create temporary table studio_bridge_probe_result(report jsonb) on commit drop;
do $probe$
declare
  first_result jsonb; repeat_result jsonb; reject_result jsonb; undo_result jsonb;
  report jsonb;
begin
  begin
    create extension if not exists http with schema extensions;
    perform set_config('http.curlopt_timeout_ms','8000',true);
    execute $ddl$
      create function pg_temp.studio_signed_probe(p_rpc text,p_id bigint,p_voter text,p_req uuid)
      returns jsonb language plpgsql set search_path='' as $fn$
      declare
        ts text := floor(extract(epoch from clock_timestamp()))::bigint::text;
        payload text; sig text; reply extensions.http_response;
      begin
        payload := jsonb_build_object('rpc',p_rpc,'requestId',p_req,
          'args',jsonb_build_object(case when p_rpc='toggle_feedback_like' then 'p_post_id' else 'p_review_id' end,p_id,'p_voter_id',p_voter))::text;
        sig := encode(extensions.hmac(ts || '.' || payload,'__SECRET__','sha256'),'hex');
        select * into reply from extensions.http(
          row('POST','__ENDPOINT__',array[
            extensions.http_header('X-Studio-Timestamp',ts),
            extensions.http_header('X-Studio-Signature',sig)
          ],'application/json',payload)::extensions.http_request
        );
        return jsonb_build_object('status',reply.status,'payload',reply.content::jsonb);
      end;
      $fn$;
    $ddl$;
    first_result := pg_temp.studio_signed_probe('__RPC__',__TARGET_ID__,'__VOTER__','__REQUEST_ID__');
    repeat_result := pg_temp.studio_signed_probe('__RPC__',__TARGET_ID__,'__VOTER__','__REQUEST_ID__');
    reject_result := pg_temp.studio_signed_probe('__RPC__',__TARGET_ID__,'__OTHER_VOTER__','__REQUEST_ID__');
    undo_result := pg_temp.studio_signed_probe('__RPC__',__TARGET_ID__,'__VOTER__','__UNDO_ID__');
    report := jsonb_build_object(
      'first_status',first_result->'status','replay_status',repeat_result->'status',
      'collision_status',reject_result->'status','undo_status',undo_result->'status',
      'stored_response_reused',first_result=repeat_result,
      'server_delta',(first_result->'payload'->>'like_count')::bigint-(undo_result->'payload'->>'like_count')::bigint,
      'undo_unliked', undo_result->'payload'->'liked'='false'::jsonb
    );
    raise exception using errcode='ZX001',message='Discard temporary probe objects';
  exception when sqlstate 'ZX001' then
    insert into pg_temp.studio_bridge_probe_result values (report);
  end;
end;
$probe$;
select report from pg_temp.studio_bridge_probe_result;
