"use client";

import { useActionState } from "react";
import { login, type FormState } from "@/app/actions";
import { SubmitRow } from "@/components/SubmitRow";

export function LoginForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(login, { status: "idle" });

  return (
    <form action={action} className="card mt-8 space-y-6">
      <label className="block">
        <span className="label">Mot de passe</span>
        <input type="password" name="password" required autoFocus autoComplete="current-password" className="field" />
      </label>
      <SubmitRow label="Entrer" pending={pending} state={state} primary />
    </form>
  );
}
