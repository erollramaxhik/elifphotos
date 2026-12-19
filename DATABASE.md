app/db.ts initializes SQLite tables for photos, likes, sessions, attempts and settings. A composite photo and visitor key prevents repeat likes per cookie. Clearing cookies allows another like. Collection names are comma-separated settings with one category per photo. Renaming requires manual reassignment. Public queries select Published rows only. Sample assets are always public by design.

Stop the app before copying the entire data directory to encrypted offline storage. Restore the directory together on a stopped host, clear sessions, check SQLite integrity and verify private media access before reopening. Backups have not been tested.

## Supabase

Apply supabase/migrations in order to a fresh project. The cloud adapter uses public.photos, public.settings, private.likes and private.studio_admins. The latter holds lowercase verified email addresses. Anonymous read policies limit photos to Published. Only authenticated users matching the verified admin allowlist may manage photos, settings and studio storage. Active music is readable when enabled. Raw originals lack a public policy. Bundled sample images are always public.

The security definer like functions expose aggregate information and anonymous votes. Direct RPC callers can bypass app rate limits, so add database-level throttling before production. Arrange separate database and private object backups.
