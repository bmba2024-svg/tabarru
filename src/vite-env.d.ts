/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_TABARRU_SUPABASE_URL?: string;
  readonly VITE_TABARRU_SUPABASE_ANON_KEY?: string;
}
interface ImportMeta { readonly env: ImportMetaEnv }
