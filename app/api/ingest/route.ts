import { isValidIngestToken } from "@/lib/auth";
import { upsertEntry } from "@/lib/db";
import { parseEntryInput } from "@/lib/entry-input";

// POST /api/ingest
// Authorization: Bearer <INGEST_TOKEN>
// Body: { date, weight_kg?, kcal?, protein_g?, fat_g?, carbs_g?, steps? }
export async function POST(request: Request) {
  if (!isValidIngestToken(request.headers.get("authorization"))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "body must be valid JSON" }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return Response.json({ error: "body must be a JSON object" }, { status: 400 });
  }

  const result = parseEntryInput(body as Record<string, unknown>);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 400 });
  }

  try {
    await upsertEntry(result.patch);
  } catch (error) {
    console.error("ingest failed", error);
    return Response.json({ error: "database error" }, { status: 500 });
  }
  return Response.json({ ok: true, saved: result.patch });
}
