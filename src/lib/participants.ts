import type { TwibbonRole } from "@/lib/twibbon";

export interface ParticipantFormState {
  nama: string;
  kelas: string;
  organisasi: string;
  kelompokPeserta: string;
  divisiPanitia: string;
}

export const DEFAULT_PARTICIPANT_FORM: ParticipantFormState = {
  nama: "",
  kelas: "",
  organisasi: "",
  kelompokPeserta: "",
  divisiPanitia: "",
};

export interface ParticipantPayload {
  role: TwibbonRole;
  nama: string;
  kelas: string;
  organisasi: string;
  kelompok: string;
}

export interface ParticipantRecord extends ParticipantPayload {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export interface ParticipantCounts {
  total: number;
  peserta: number;
  panitia: number;
}

export type StorageBackend = "supabase" | "sqlite";

export interface ParticipantsResponse {
  participants: ParticipantRecord[];
  counts: ParticipantCounts;
  storage: StorageBackend;
}

export interface RecordParticipantResponse {
  participant: ParticipantRecord;
  storage: StorageBackend;
}

const FORBIDDEN_IMAGE_KEYS = new Set([
  "photo",
  "image",
  "file",
  "dataurl",
  "avatar",
  "blob",
  "base64",
]);

export function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function getActiveGroupValue(
  role: TwibbonRole,
  form: ParticipantFormState
): string {
  return role === "panitia" ? form.divisiPanitia : form.kelompokPeserta;
}

export function toParticipantPayload(
  role: TwibbonRole,
  form: ParticipantFormState
): ParticipantPayload {
  return {
    role,
    nama: normalizeText(form.nama),
    kelas: normalizeText(form.kelas),
    organisasi: normalizeText(form.organisasi),
    kelompok: normalizeText(getActiveGroupValue(role, form)),
  };
}

export function getMissingFieldLabels(
  role: TwibbonRole,
  form: ParticipantFormState
): string[] {
  const missing: string[] = [];
  const cleanName = normalizeText(form.nama);
  const cleanKelas = normalizeText(form.kelas);
  const cleanOrganisasi = normalizeText(form.organisasi);
  const cleanGroup = normalizeText(getActiveGroupValue(role, form));

  if (cleanName.length === 0) {
    missing.push("Nama Lengkap");
  } else if (cleanName.length < 2) {
    missing.push("Nama Lengkap (min. 2 huruf)");
  }

  if (cleanKelas.length === 0) {
    missing.push("Kelas");
  }

  if (cleanOrganisasi.length === 0) {
    missing.push("Organisasi");
  }

  if (cleanGroup.length === 0) {
    missing.push(role === "panitia" ? "Divisi" : "Kelompok");
  }

  return missing;
}

export type ParticipantFieldKey = "nama" | "kelas" | "organisasi" | "kelompok";

export type ValidationResult =
  | { ok: true; data: ParticipantPayload }
  | {
      ok: false;
      error: string;
      fieldErrors: Partial<Record<ParticipantFieldKey, string>>;
    };

export function validateParticipantPayload(raw: unknown): ValidationResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      ok: false,
      error: "Format data partisipan tidak valid.",
      fieldErrors: {},
    };
  }

  const record = raw as Record<string, unknown>;

  for (const key of Object.keys(record)) {
    if (FORBIDDEN_IMAGE_KEYS.has(key.toLowerCase())) {
      return {
        ok: false,
        error:
          "Foto tidak boleh dikirim ke server. Hanya data teks (nama, kelas, organisasi, kelompok) yang disimpan.",
        fieldErrors: {},
      };
    }
  }

  const roleValue = record.role;
  if (roleValue !== "peserta" && roleValue !== "panitia") {
    return {
      ok: false,
      error: "Peran harus berupa peserta atau panitia.",
      fieldErrors: {},
    };
  }

  const nama = typeof record.nama === "string" ? normalizeText(record.nama) : "";
  const kelas = typeof record.kelas === "string" ? normalizeText(record.kelas) : "";
  const organisasi =
    typeof record.organisasi === "string" ? normalizeText(record.organisasi) : "";
  const kelompok =
    typeof record.kelompok === "string" ? normalizeText(record.kelompok) : "";

  const fieldErrors: Partial<Record<ParticipantFieldKey, string>> = {};
  const groupLabel = roleValue === "panitia" ? "Divisi" : "Kelompok";

  const values: [ParticipantFieldKey, string, string, number, number][] = [
    ["nama", nama, "Nama Lengkap", 2, 80],
    ["kelas", kelas, "Kelas", 1, 40],
    ["organisasi", organisasi, "Organisasi", 1, 60],
    ["kelompok", kelompok, groupLabel, 1, 60],
  ];

  for (const [field, val, label, minLen, maxLen] of values) {
    if (/data:image\//i.test(val)) {
      fieldErrors[field] = `${label} hanya boleh berisi teks.`;
    } else if (val.length < minLen) {
      fieldErrors[field] =
        minLen > 1
          ? `${label} wajib diisi minimal ${minLen} karakter.`
          : `${label} wajib diisi.`;
    } else if (val.length > maxLen) {
      fieldErrors[field] = `${label} maksimal ${maxLen} karakter.`;
    }
  }

  const firstError = Object.values(fieldErrors)[0];
  if (firstError) {
    return {
      ok: false,
      error: firstError,
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      role: roleValue,
      nama,
      kelas,
      organisasi,
      kelompok,
    },
  };
}

export function buildDedupKey(data: ParticipantPayload): string {
  return [
    data.role,
    data.nama.toLowerCase(),
    data.kelas.toLowerCase(),
    data.organisasi.toLowerCase(),
    data.kelompok.toLowerCase(),
  ].join("|");
}

export function formatPanitiaDivision(raw: string): string {
  const trimmed = normalizeText(raw);
  if (!trimmed) return "[Divisi]";
  return /^divisi\b/i.test(trimmed) ? trimmed : `Divisi ${trimmed}`;
}

export function formatPesertaGroup(raw: string): string {
  const trimmed = normalizeText(raw);
  if (!trimmed) return "[Kelompok]";
  if (/^(kelompok|tim|gugus)\b/i.test(trimmed)) {
    return trimmed;
  }
  return /^(\d+|[a-z])$/i.test(trimmed) ? `Kelompok ${trimmed}` : trimmed;
}

export function formatRoleGroupText(role: TwibbonRole, raw: string): string {
  return role === "panitia"
    ? formatPanitiaDivision(raw)
    : formatPesertaGroup(raw);
}

export function formatClassText(raw: string): string {
  const trimmed = normalizeText(raw);
  if (!trimmed) return "[Kelas]";
  return /^kelas\b/i.test(trimmed) ? trimmed : `Kelas ${trimmed}`;
}

export function getInitials(nama: string): string {
  const clean = normalizeText(nama);
  if (!clean) return "LD";
  const parts = clean.split(" ").filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function computeCounts(
  records: readonly ParticipantRecord[]
): ParticipantCounts {
  let peserta = 0;
  let panitia = 0;

  for (const item of records) {
    if (item.role === "panitia") {
      panitia += 1;
    } else {
      peserta += 1;
    }
  }

  return {
    total: records.length,
    peserta,
    panitia,
  };
}
