-- Live-compatible integration verification. The inner subtransaction ALWAYS rolls
-- back fixtures; existing submissions and admin authentication are never changed.
do $$
declare review_id bigint; feedback_id bigint; result jsonb; blocked boolean; actor text:='tenten-disposable-'||gen_random_uuid()::text;
begin
 begin
  result:=public.submit_review(5,'[일회성 검증] TenTen 리뷰 분류', 'tentencross', actor);
  if not coalesce((result->>'ok')::boolean,false) then raise exception 'Review submission failed'; end if;
  review_id:=(result->>'id')::bigint;
  result:=public.submit_feedback('[일회성 검증] TenTen 개선 요청 분류','/tentencross/',actor,'tentencross');
  feedback_id:=(result->>'id')::bigint;
  if not exists(select 1 from public.reviews where id=review_id and service_key='tentencross' and status='pending') then raise exception 'Review scope/pending mismatch'; end if;
  if not exists(select 1 from public.feedback_posts where id=feedback_id and service_key='tentencross' and status='pending') then raise exception 'Feedback scope/pending mismatch'; end if;
  if exists(select 1 from public.list_reviews('tentencross',actor) where id=review_id) or exists(select 1 from public.list_feedback('tentencross') where id=feedback_id) then raise exception 'Pending leaked publicly'; end if;
  -- Verify database moderation lifecycle without impersonating an authenticated
  -- administrator: valid-password admin UI/RPC requires a separate real login.
  update public.reviews set status='published',reviewed_at=now() where id=review_id;
  update public.feedback_posts set status='published',reviewed_at=now() where id=feedback_id;
  if not exists(select 1 from public.list_reviews('tentencross',actor) where id=review_id) or not exists(select 1 from public.list_feedback('tentencross') where id=feedback_id) then raise exception 'Published scope read failed'; end if;
  if exists(select 1 from public.list_reviews('atlas-gears',actor) where id=review_id) or exists(select 1 from public.list_feedback('atlas-gears') where id=feedback_id) then raise exception 'Cross-service leak'; end if;
  blocked:=false;begin perform public.submit_feedback('검증 경로 불일치','/world-map/',actor,'tentencross');exception when others then if sqlerrm='요청 경로와 서비스가 일치하지 않습니다.' then blocked:=true;else raise;end if;end;
  if not blocked then raise exception 'Mismatched path accepted';end if;
  blocked:=false;begin perform public.admin_list_reviews('invalid-tenten-disposable-password');exception when others then if sqlerrm='관리자 인증이 필요합니다.' then blocked:=true;else raise;end if;end;
  if not blocked then raise exception 'Review admin read bypass';end if;
  blocked:=false;begin perform public.admin_list_feedback('invalid-tenten-disposable-password');exception when others then if sqlerrm='인증 실패' then blocked:=true;else raise;end if;end;
  if not blocked then raise exception 'Feedback admin read bypass';end if;
  blocked:=false;begin perform public.admin_set_review_service('invalid-tenten-disposable-password',review_id,'home');exception when others then if sqlerrm='관리자 인증이 필요합니다.' then blocked:=true;else raise;end if;end;
  if not blocked then raise exception 'Review admin write bypass';end if;
  blocked:=false;begin perform public.admin_set_feedback_service('invalid-tenten-disposable-password',feedback_id,'home');exception when others then if sqlerrm='인증 실패' then blocked:=true;else raise;end if;end;
  if not blocked then raise exception 'Feedback admin write bypass';end if;
  raise exception using errcode='Z0001',message='Rollback disposable fixtures after successful checks';
 exception when sqlstate 'Z0001' then null;
 end;
 if exists(select 1 from public.reviews where id=review_id) or exists(select 1 from public.feedback_posts where id=feedback_id) then raise exception 'Disposable fixture persisted';end if;
end $$;
select jsonb_build_object('submission_scope',true,'pending_private',true,'published_scope_read',true,'cross_service_isolation',true,'path_mismatch_blocked',true,'wrong_password_admin_read_write_blocked',true,'fixtures_rolled_back',true) as verified;
