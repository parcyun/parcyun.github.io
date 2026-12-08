# TenTen Cross cloud runtime

Dedicated Cloud Run service `tenten-cross` in `parcyun`, `asia-northeast3`. Provides the room API/SSE for the Pages frontend at https://parcyun.github.io/tentencross/. Browser profile/authentication stay on Pages with the other services. Exact-Origin CORS permits Pages; arbitrary origins are rejected.

Deploy from this directory: `gcloud run deploy tenten-cross --source=. --project=parcyun --region=asia-northeast3 --service-account=tenten-cross@parcyun.iam.gserviceaccount.com --allow-unauthenticated --min-instances=0 --max-instances=1 --concurrency=1000 --timeout=3600 --memory=512Mi --cpu=1 --set-env-vars=TENTEN_PORT=8080,GOOGLE_CLOUD_PROJECT=parcyun`.

Firestore private collection `tentenCrossRuntime` checkpoints rooms, chunking large avatars. Successful API responses await persistence. TTL field `expiresAt` is configured; application rejects rooms older than two hours. New runtime account has datastore.user only. Local mode uses `.runtime/rooms.json`; do not upload this directory or test credentials.

Current limitation: single instance room authority; keep max-instances=1. Multi-instance deployment needs transactional room engine and cross-instance events. Canonical frontend profiles/authentication/local rankings share the Pages origin. Earlier Cloud-origin local storage is not automatically migrated. SSE reconnects after replacement; room state restores from Firestore.

SSE uses response-close cleanup, ends completed-room streams and reconnects after55seconds; concurrency1000 keeps50-player streams from blocking API preflight. Ranking publication uses explicit consent and server-only completed-round receipts. Older unverified local history cannot be published.

Rooms include at most50players including the host. Answer actions accept positional `cells` arrays (empty strings preserve holes). Super Summit accepts at least one completed letter without individual grading; only `submitAll` grades a fully filled board. Cross Check still grades each answer and never awards a solved word twice.

Completed rounds keep private participant receipts in room checkpoints. `POST /api/ranking-receipt` exchanges a room token for that participant's ranking-only receipt. `POST /api/rankings` requires the receipt and `consent:true`; `GET /api/rankings?mode=instant&content=korean&level=easy` returns sanitized top100records ordered by score/time across board sizes. Public records persist in the private `tentenCrossRankings/{mode_content_level}/entries` Firestore path. Receipts are available during the existing two-hour room lifetime and for the latest20rounds. No room credential is included in public responses.
