import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  buildDedupKey,
  computeCounts,
  type ParticipantPayload,
  type ParticipantRecord,
  type ParticipantsResponse,
  type RecordParticipantResponse,
} from "@/lib/participants";
import type { TwibbonRole } from "@/lib/twibbon";

export class StorageConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageConfigError";
  }
}

interface DbRow {
  id: string;
  role: string;
  nama: string;
  kelas: string;
  organisasi: string;
  kelompok: string;
  created_at: string;
  updated_at: string;
}

const MAX_LIST_LIMIT = 500;

function mapRow(row: DbRow): ParticipantRecord {
  const role: TwibbonRole = row.role === "panitia" ? "panitia" : "peserta";
  return {
    id: row.id,
    role,
    nama: row.nama,
    kelas: row.kelas,
    organisasi: row.organisasi,
    kelompok: row.kelompok,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getSupabaseCredentials(): { url: string; key: string } | null {
  const url =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    "";
  const key =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";

  if (!url || !key) {
    return null;
  }

  return { url, key };
}

function createSupabaseServerClient(url: string, key: string): SupabaseClient {
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

const globalForSqlite = globalThis as typeof globalThis & {
  __twibbonSqliteDb?: DatabaseSync;
};

async function getSqliteDatabase(): Promise<DatabaseSync> {
  if (globalForSqlite.__twibbonSqliteDb) {
    return globalForSqlite.__twibbonSqliteDb;
  }

  if (process.env.VERCEL === "1") {
    throw new StorageConfigError(
      "Database Supabase belum dikonfigurasi pada environment deployment."
    );
  }

  const dataDir = path.join(process.cwd(), "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, "twibbon.sqlite");

  const { DatabaseSync: SqliteDatabaseSync } = await import("node:sqlite");
  const db = new SqliteDatabaseSync(dbPath, { timeout: 5000 });

  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS twibbon_participants (
      id TEXT PRIMARY KEY,
      dedup_key TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL CHECK (role IN ('peserta', 'panitia')),
      nama TEXT NOT NULL,
      kelas TEXT NOT NULL,
      organisasi TEXT NOT NULL,
      kelompok TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_twibbon_participants_updated_at
      ON twibbon_participants (updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_twibbon_participants_role
      ON twibbon_participants (role);
  `);

  globalForSqlite.__twibbonSqliteDb = db;
  return db;
}

export async function listParticipants(): Promise<ParticipantsResponse> {
  const supabaseCreds = getSupabaseCredentials();

  if (supabaseCreds) {
    const supabase = createSupabaseServerClient(
      supabaseCreds.url,
      supabaseCreds.key
    );
    const { data, error } = await supabase
      .from("twibbon_participants")
      .select(
        "id, role, nama, kelas, organisasi, kelompok, created_at, updated_at"
      )
      .order("updated_at", { ascending: false })
      .limit(MAX_LIST_LIMIT);

    if (error) {
      throw new Error(`Gagal memuat data Supabase: ${error.message}`);
    }

    const participants = ((data ?? []) as DbRow[]).map(mapRow);
    return {
      participants,
      counts: computeCounts(participants),
      storage: "supabase",
    };
  }

  const db = await getSqliteDatabase();
  const rows = db
    .prepare(
      `
      SELECT id, role, nama, kelas, organisasi, kelompok, created_at, updated_at
      FROM twibbon_participants
      ORDER BY updated_at DESC
      LIMIT ?
    `
    )
    .all(MAX_LIST_LIMIT) as unknown as DbRow[];

  const participants = rows.map(mapRow);
  return {
    participants,
    counts: computeCounts(participants),
    storage: "sqlite",
  };
}

export async function recordParticipant(
  payload: ParticipantPayload
): Promise<RecordParticipantResponse> {
  const dedupKey = buildDedupKey(payload);
  const nowIso = new Date().toISOString();
  const supabaseCreds = getSupabaseCredentials();

  if (supabaseCreds) {
    const supabase = createSupabaseServerClient(
      supabaseCreds.url,
      supabaseCreds.key
    );
    const { data, error } = await supabase
      .from("twibbon_participants")
      .upsert(
        {
          dedup_key: dedupKey,
          role: payload.role,
          nama: payload.nama,
          kelas: payload.kelas,
          organisasi: payload.organisasi,
          kelompok: payload.kelompok,
          updated_at: nowIso,
        },
        { onConflict: "dedup_key" }
      )
      .select(
        "id, role, nama, kelas, organisasi, kelompok, created_at, updated_at"
      )
      .single();

    if (error || !data) {
      throw new Error(
        `Gagal menyimpan partisipan ke Supabase: ${error?.message ?? "tidak ada data"}`
      );
    }

    return {
      participant: mapRow(data as DbRow),
      storage: "supabase",
    };
  }

  const db = await getSqliteDatabase();
  const row = db
    .prepare(
      `
      INSERT INTO twibbon_participants (
        id, dedup_key, role, nama, kelas, organisasi, kelompok, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(dedup_key) DO UPDATE SET
        role = excluded.role,
        nama = excluded.nama,
        kelas = excluded.kelas,
        organisasi = excluded.organisasi,
        kelompok = excluded.kelompok,
        updated_at = excluded.updated_at
      RETURNING id, role, nama, kelas, organisasi, kelompok, created_at, updated_at
    `
    )
    .get(
      randomUUID(),
      dedupKey,
      payload.role,
      payload.nama,
      payload.kelas,
      payload.organisasi,
      payload.kelompok,
      nowIso,
      nowIso
    ) as unknown as DbRow;

  return {
    participant: mapRow(row),
    storage: "sqlite",
  };
}
