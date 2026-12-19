export const origin = new URL(
  process.env.SITE_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    "https://elifphotos.onrender.com",
).origin;
export const preview = process.env.DEMO_PREVIEW === "true";
