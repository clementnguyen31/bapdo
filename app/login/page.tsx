import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 pb-24">
      <h1 className="text-3xl font-semibold tracking-tight">Lean bulk</h1>
      <p className="mt-2 text-muted">Entre le mot de passe pour continuer.</p>
      <LoginForm />
    </main>
  );
}
