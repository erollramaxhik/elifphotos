Local preview only. Follow README.md on a persistent disk. Do not deploy this SQLite and filesystem build to serverless functions. No hosting or billing was enabled.

Before a public release migrate to PostgreSQL with RLS, managed authentication, signed private storage and a trusted rate limiter. Confirm current eligibility and quotas for [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Supabase](https://supabase.com/pricing) and [Cloudinary](https://cloudinary.com/pricing) against the actual library. Consider R2 or a persistent self-hosted server. Require owner approval for public deployment.

## Render demonstration

Create a Blueprint using render.yaml on main. Use the free Node service only. DEMO_PREVIEW=true must be present during build and runtime. Leave ADMIN_PASSWORD unset. The demo disables administration and asks crawlers to skip indexing. Anyone with the URL can view it. Uploaded files and database changes do not persist on this plan. Likes can reset after sleep or deployment. Automatic deployments are disabled. Use a manual deploy for subsequent revisions.
