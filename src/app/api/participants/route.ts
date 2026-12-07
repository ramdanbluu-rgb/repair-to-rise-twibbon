import { validateParticipantPayload } from "@/lib/participants";
import {
  listParticipants,
  recordParticipant,
  StorageConfigError,
} from "@/lib/participants-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await listParticipants();
    return Response.json(data, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof StorageConfigError) {
      return Response.json({ error: err.message }, { status: 503 });
    }
    console.error("GET /api/participants failed:", err);
    return Response.json(
      { error: "Gagal memuat daftar partisipan. Silakan coba lagi." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Body permintaan harus berupa JSON yang valid." },
      { status: 400 }
    );
  }

  const validation = validateParticipantPayload(body);
  if (!validation.ok) {
    return Response.json(
      { error: validation.error, fieldErrors: validation.fieldErrors },
      { status: 400 }
    );
  }

  try {
    const saved = await recordParticipant(validation.data);
    return Response.json(saved, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof StorageConfigError) {
      return Response.json({ error: err.message }, { status: 503 });
    }
    console.error("POST /api/participants failed:", err);
    return Response.json(
      { error: "Gagal mencatat partisipan ke database. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
