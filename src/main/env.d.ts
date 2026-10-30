// electron-vite bakes VITE_* values from .env into the main bundle at build time.
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
  readonly VITE_PATCHY_SITE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
