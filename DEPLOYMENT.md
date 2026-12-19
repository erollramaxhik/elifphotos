Local preview only. Follow README.md on a persistent disk. Do not deploy this SQLite and filesystem build to serverless functions. No hosting or billing was enabled.

Before a public release migrate to PostgreSQL with RLS, managed authentication, signed private storage and a trusted rate limiter. Confirm current eligibility and quotas for [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Supabase](https://supabase.com/pricing) and [Cloudinary](https://cloudinary.com/pricing) against the actual library. Consider R2 or a persistent self-hosted server. Require owner approval for public deployment.

## Render demonstration

Create a Blueprint using render.yaml on main. Use the free Node service only. DEMO_PREVIEW=true must be present during build and runtime. Leave ADMIN_PASSWORD unset. The demo disables administration and asks crawlers to skip indexing. Anyone with the URL can view it. Uploaded files and database changes do not persist on this plan. Likes can reset after sleep or deployment. Automatic deployments are disabled. Use a manual deploy for subsequent revisions.

## Cloud configuration

Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in the server environment. Never use a service role key here. Without these settings the local adapter remains active. The selected Supabase project must have all migrations applied. Disable public signups, provision an admin in Supabase Auth and allowlist only the verified owner email in private.studio_admins. Provision a private studio bucket or let the first authorized upload create it. Confirm upload and private media tests before enabling public administration. Cloud sessions use the access token lifetime and require fresh login on expiry.

Keep DEMO_PREVIEW=true for the current preview. Changing it requires an intentional rebuild and deployment. Local content is not synchronized. The app still uses SQLite for short-lived throttling.
When Supabase is configured, DEMO_PREVIEW keeps noindex headers and permits authenticated studio access. Without Supabase the preview still blocks administration.

## Search visibility

Keep DEMO_PREVIEW=true during preview. Both the HTML robots directive and the build-time X-Robots-Tag discourage indexing. Crawling is allowed so that search engines can see noindex. The preview does not advertise the sitemap. /sitemap.xml lists public content from the current catalog, excludes demo IDs and skips empty collections and unconfigured Contact. Archiving photos removes them from the public catalog and sitemap. The numbered sample files remain bundled for Studio and local tests.

After the owner approves launch on the final domain, set SITE_URL to its HTTPS origin, disable DEMO_PREVIEW for production and rebuild. Verify the canonical origin, robots.txt sitemap link, public page headers, Studio noindex and sitemap URLs before submitting to search engines. Keep separate preview deployments in preview mode.
