"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  expectedSessionToken,
  isValidPassword,
  isValidSessionToken,
} from "@/lib/auth";
import { saveSettings, upsertEntry } from "@/lib/db";
import { parseEntryInput } from "@/lib/entry-input";

export type FormState = { status: "idle" | "success" | "error"; message?: string };

async function requireSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!(await isValidSessionToken(token))) redirect("/login");
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!process.env.APP_PASSWORD) {
    return {
      status: "error",
      message: "APP_PASSWORD n’est pas défini sur le serveur (Vercel → Settings → Environment Variables), puis redéploie.",
    };
  }
  const password = String(formData.get("password") ?? "");
  if (!(await isValidPassword(password))) {
    return { status: "error", message: "Mot de passe incorrect" };
  }
  (await cookies()).set(SESSION_COOKIE, await expectedSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

export async function saveEntry(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSession();
  const result = parseEntryInput(Object.fromEntries(formData));
  if (!result.ok) {
    return { status: "error", message: "Valeur invalide : vérifie les champs" };
  }
  if (Object.keys(result.patch).length === 1) {
    return { status: "error", message: "Renseigne au moins une valeur" };
  }
  try {
    await upsertEntry(result.patch);
  } catch (error) {
    console.error(error);
    return { status: "error", message: "Erreur d'enregistrement" };
  }
  refresh();
  return { status: "success", message: "Enregistré" };
}

const SETTING_FIELDS = ["target_kcal", "protein_g", "fat_g", "carbs_g", "weekly_tolerance_kcal"] as const;

export async function updateSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSession();
  const values = SETTING_FIELDS.map((field) => Number(String(formData.get(field) ?? "").replace(",", ".")));
  if (values.some((value) => !Number.isFinite(value) || value < 0 || value > 10000)) {
    return { status: "error", message: "Valeur invalide" };
  }
  const [target_kcal, protein_g, fat_g, carbs_g, weekly_tolerance_kcal] = values;
  try {
    await saveSettings({ target_kcal, protein_g, fat_g, carbs_g, weekly_tolerance_kcal });
  } catch (error) {
    console.error(error);
    return { status: "error", message: "Erreur d'enregistrement" };
  }
  refresh();
  return { status: "success", message: "Réglages enregistrés" };
}
