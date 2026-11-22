// Shown instead of the dashboard when the deployment is misconfigured,
// so the cause is visible without digging into server logs.

type Props = { missingVars?: string[]; databaseError?: string };

export function SetupError({ missingVars = [], databaseError }: Props) {
  return (
    <section className="space-y-5 pt-10">
      <h1 className="text-2xl font-semibold tracking-tight">Configuration à terminer</h1>

      {missingVars.length > 0 && (
        <div className="space-y-2">
          <p>Variables d’environnement manquantes :</p>
          <ul className="space-y-1 font-mono text-sm">
            {missingVars.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
          <p className="text-sm text-muted">
            Ajoute-les dans Vercel → Settings → Environment Variables (environnement Production), puis redéploie
            (Deployments → ⋯ → Redeploy).
          </p>
        </div>
      )}

      {databaseError && (
        <div className="space-y-2">
          <p>Erreur Supabase :</p>
          <p className="break-words font-mono text-sm">{databaseError}</p>
          <p className="text-sm text-muted">
            Vérifie que la migration supabase/migrations/0001_init.sql a été exécutée dans le SQL Editor, et que
            SUPABASE_URL et SUPABASE_SECRET_KEY correspondent au même projet (clé secrète, pas la clé publique).
          </p>
        </div>
      )}
    </section>
  );
}
