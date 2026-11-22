// Required environment variables, checked at request time so a misconfigured
// deployment shows a clear message instead of a generic server error.

const REQUIRED = ["APP_PASSWORD", "INGEST_TOKEN", "SUPABASE_URL", "SUPABASE_SECRET_KEY"] as const;

export function missingEnvVars(): string[] {
  return REQUIRED.filter((name) => {
    // In development, Supabase is optional (in-memory demo store).
    if (name.startsWith("SUPABASE_") && process.env.NODE_ENV !== "production") return false;
    return !process.env[name];
  });
}
