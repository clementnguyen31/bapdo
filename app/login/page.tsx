import { BrandTile } from "@/components/Brand";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 pb-24">
      <BrandTile size={64} />
      <h1 className="figure mt-5 text-[32px] leading-9 text-accent">Bapdo</h1>
      <p className="mt-2 text-muted">Entre le mot de passe pour continuer.</p>
      <LoginForm />
    </main>
  );
}
