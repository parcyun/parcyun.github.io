# TenTen Cross cloud runtime

Dedicated Cloud Run service `tenten-cross` in `parcyun`, `asia-northeast3`. Serves the complete same-origin app and room APIs. Pages `/tenten-cross/` redirects here.

Deploy from this directory: `gcloud run deploy tenten-cross --source=. --project=parcyun --region=asia-northeast3 --service-account=tenten-cross@parcyun.iam.gserviceaccount.com --allow-unauthenticated --min-instances=0 --max-instances=1 --concurrency=80 --timeout=3600 --memory=512Mi --cpu=1 --set-env-vars=TENTEN_PORT=8080,GOOGLE_CLOUD_PROJECT=parcyun`.

Firestore private collection `tentenCrossRuntime` checkpoints rooms, chunking large avatars. Successful API responses await persistence. TTL field `expiresAt` is configured; application rejects rooms older than two hours. New runtime account has datastore.user only. Local mode uses `.runtime/rooms.json`; do not upload this directory or test credentials.

Current limitation: single instance room authority; keep max-instances=1. Multi-instance deployment needs transactional room engine and cross-instance events. Browser profile and local ranking are scoped to the Cloud Run origin, separate from Pages. This does not migrate Pages account data. SSE reconnects after replacement; room state restores from Firestore.
