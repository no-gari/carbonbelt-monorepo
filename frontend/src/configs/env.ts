export const ENV = {
  NODE_ENV: process.env.NODE_ENV,
  API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
  WORLD_APP_ID: process.env.NEXT_PUBLIC_WORLD_APP_ID,
  LANDING_URL:
    process.env.NEXT_PUBLIC_LANDING_URL ||
    'https://github.com/no-gari/carbonbelt',
} as const
