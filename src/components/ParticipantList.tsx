"use client";

import { AlertCircle, RefreshCw, Search, Users } from "lucide-react";
import { useMemo, useState } from "react";
import {
  formatClassText,
  formatRoleGroupText,
  getInitials,
  type ParticipantCounts,
  type ParticipantRecord,
} from "@/lib/participants";
import type { TwibbonRole } from "@/lib/twibbon";

interface ParticipantListProps {
  participants: ParticipantRecord[];
  counts: ParticipantCounts;
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
}

const INITIAL_VISIBLE_COUNT = 12;

function formatRecordedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function ParticipantList({
  participants,
  counts,
  isLoading,
  error,
  onRefresh,
}: ParticipantListProps) {
  const [roleFilter, setRoleFilter] = useState<"all" | TwibbonRole>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [orgFilter, setOrgFilter] = useState("all");
  const [groupFilter, setGroupFilter] = useState("all");
  const [showAll, setShowAll] = useState(false);

  const organisasiOptions = useMemo(() => {
    return Array.from(new Set(participants.map((item) => item.organisasi))).sort(
      (a, b) => a.localeCompare(b, "id")
    );
  }, [participants]);

  const groupOptions = useMemo(() => {
    return Array.from(
      new Set(
        participants
          .filter((item) => roleFilter === "all" || item.role === roleFilter)
          .map((item) => item.kelompok)
      )
    ).sort((a, b) => a.localeCompare(b, "id"));
  }, [participants, roleFilter]);

  const effectiveOrgFilter = organisasiOptions.includes(orgFilter)
    ? orgFilter
    : "all";
  const effectiveGroupFilter = groupOptions.includes(groupFilter)
    ? groupFilter
    : "all";

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return participants.filter((item) => {
      if (roleFilter !== "all" && item.role !== roleFilter) return false;
      if (effectiveOrgFilter !== "all" && item.organisasi !== effectiveOrgFilter)
        return false;
      if (effectiveGroupFilter !== "all" && item.kelompok !== effectiveGroupFilter)
        return false;
      if (!q) return true;

      const haystack = [
        item.nama,
        item.kelas,
        item.organisasi,
        item.kelompok,
        formatRoleGroupText(item.role, item.kelompok),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [
    participants,
    roleFilter,
    effectiveOrgFilter,
    effectiveGroupFilter,
    searchQuery,
  ]);

  const hasActiveFilter =
    roleFilter !== "all" ||
    effectiveOrgFilter !== "all" ||
    effectiveGroupFilter !== "all" ||
    searchQuery.trim().length > 0;

  const resetFilters = () => {
    setRoleFilter("all");
    setOrgFilter("all");
    setGroupFilter("all");
    setSearchQuery("");
  };

  const visibleItems = showAll
    ? filtered
    : filtered.slice(0, INITIAL_VISIBLE_COUNT);

  return (
    <section
      id="daftar-partisipan"
      aria-labelledby="participants-heading"
      className="border-t border-[#E7E2DD] pt-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-baseline gap-2.5">
            <span
              aria-hidden="true"
              className="font-serif text-lg font-bold text-[#6B0000]"
            >
              03
            </span>
            <h2
              id="participants-heading"
              className="font-serif text-xl font-bold text-[#262626]"
            >
              Sudah Memakai Twibbon
            </h2>
          </div>

          <p className="mt-1 text-sm text-[#737373]">
            Pantau peserta dan panitia yang sudah membuat twibbon agar saling
            mengingatkan. Foto tidak disimpan atau ditampilkan.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[10px] border border-[#857E79] bg-white px-3 py-2 text-xs font-semibold text-[#262626] transition-colors hover:bg-[#F7F4F2] disabled:bg-[#F5F2EE] disabled:text-[#595959]"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>{isLoading ? "Memuat..." : "Muat Ulang"}</span>
        </button>
      </div>

      {/* Real factual counter sourced exclusively from persisted records */}
      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-[12px] border border-[#E7E2DD] bg-[#F7F4F2] px-3.5 py-2.5 text-sm">
        <Users className="h-4 w-4 shrink-0 text-[#6B0000]" aria-hidden="true" />
        <span className="font-bold tabular-nums text-[#262626]">
          {counts.total} tercatat
        </span>
        {counts.total > 0 && (
          <span className="text-xs font-medium text-[#595959]">
            ({counts.peserta} Peserta, {counts.panitia} Panitia)
          </span>
        )}
      </div>

      {/* Filter & search controls */}
      <div className="mt-4 space-y-3">
        <div
          role="group"
          aria-label="Filter peran partisipan"
          className="grid grid-cols-3 gap-1.5 rounded-[12px] border border-[#857E79] bg-[#F7F4F2] p-1"
        >
          {(
            [
              ["all", "Semua"],
              ["peserta", "Peserta"],
              ["panitia", "Panitia"],
            ] as const
          ).map(([value, label]) => {
            const active = roleFilter === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setRoleFilter(value)}
                className={`min-h-[44px] rounded-[9px] px-2 text-xs font-semibold transition-colors sm:text-sm ${
                  active
                    ? "bg-[#6B0000] text-white"
                    : "bg-transparent text-[#262626] hover:bg-white"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div>
          <label
            htmlFor="participant-search"
            className="mb-1 block text-xs font-semibold text-[#262626]"
          >
            Cari Partisipan
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373]"
              aria-hidden="true"
            />
            <input
              id="participant-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, kelas, organisasi, atau kelompok..."
              className="min-h-[44px] w-full rounded-[10px] border border-[#857E79] bg-white py-2 pr-3 pl-9 text-sm text-[#262626] placeholder:text-[#737373]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="filter-organisasi"
              className="mb-1 block text-xs font-semibold text-[#262626]"
            >
              Filter Organisasi
            </label>
            <select
              id="filter-organisasi"
              value={effectiveOrgFilter}
              onChange={(e) => setOrgFilter(e.target.value)}
              className="min-h-[44px] w-full rounded-[10px] border border-[#857E79] bg-white px-3 py-2 text-sm text-[#262626]"
            >
              <option value="all">Semua Organisasi</option>
              {organisasiOptions.map((org) => (
                <option key={org} value={org}>
                  {org}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-kelompok"
              className="mb-1 block text-xs font-semibold text-[#262626]"
            >
              Filter Kelompok / Divisi
            </label>
            <select
              id="filter-kelompok"
              value={effectiveGroupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="min-h-[44px] w-full rounded-[10px] border border-[#857E79] bg-white px-3 py-2 text-sm text-[#262626]"
            >
              <option value="all">Semua Kelompok / Divisi</option>
              {groupOptions.map((grp) => (
                <option key={grp} value={grp}>
                  {grp}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Explicit loading, error, empty, and populated states */}
      <div className="mt-4">
        {isLoading && participants.length === 0 ? (
          <div
            role="status"
            aria-live="polite"
            className="rounded-[12px] border border-[#E7E2DD] bg-white p-6 text-center"
          >
            <p className="text-sm font-semibold text-[#6B0000]">
              Memuat daftar partisipan...
            </p>
            <p className="mt-1 text-xs text-[#737373]">
              Mengambil data terbaru peserta dan panitia dari database.
            </p>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-[12px] border border-[#991B1B] bg-[#FEF2F2] p-4 text-sm text-[#7F1D1D]"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#991B1B]"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[#991B1B] bg-white px-4 py-2 text-xs font-semibold text-[#7F1D1D] hover:bg-[#FEE2E2]"
            >
              Coba Lagi
            </button>
          </div>
        ) : participants.length === 0 ? (
          <div className="rounded-[12px] border border-[#E7E2DD] bg-white p-6 text-center">
            <p className="text-sm font-semibold text-[#262626]">
              Belum ada yang tercatat memakai twibbon
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#737373]">
              Unggah foto, lengkapi data diri di langkah 01, lalu klik Download
              Twibbon untuk menjadi yang pertama tercatat.
            </p>
            <a
              href="#data-diri-section"
              className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[#857E79] bg-[#F7F4F2] px-4 py-2 text-xs font-semibold text-[#262626] hover:bg-[#EFE9E4]"
            >
              Isi Data & Buat Twibbon
            </a>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-[12px] border border-[#E7E2DD] bg-white p-6 text-center">
            <p className="text-sm font-semibold text-[#262626]">
              Tidak ada hasil yang cocok
            </p>
            <p className="mt-1 text-xs text-[#737373]">
              Coba ubah kata kunci pencarian atau setel ulang filter di atas.
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[#857E79] bg-[#F7F4F2] px-4 py-2 text-xs font-semibold text-[#262626] hover:bg-[#EFE9E4]"
              >
                Reset Filter
              </button>
            )}
          </div>
        ) : (
          <>
            <ul className="space-y-2.5" aria-label="Daftar pemakai twibbon">
              {visibleItems.map((item) => {
                const isPanitia = item.role === "panitia";
                const formattedTime = formatRecordedDate(item.updatedAt);

                return (
                  <li
                    key={item.id}
                    className="flex items-start gap-3 rounded-[12px] border border-[#E7E2DD] bg-white px-3.5 py-3"
                  >
                    <div
                      aria-hidden="true"
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] text-xs font-bold tracking-tight ${
                        isPanitia
                          ? "bg-[#6B0000] text-white"
                          : "border border-[#857E79] bg-[#F7F4F2] text-[#6B0000]"
                      }`}
                    >
                      {getInitials(item.nama)}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-[#262626]">
                          {item.nama}
                        </p>
                        <span
                          className={`rounded-[6px] px-2 py-0.5 text-[11px] font-semibold ${
                            isPanitia
                              ? "bg-[#6B0000] text-white"
                              : "border border-[#857E79] bg-[#F7F4F2] text-[#6B0000]"
                          }`}
                        >
                          {isPanitia ? "Panitia" : "Peserta"}
                        </span>
                      </div>

                      <p className="mt-0.5 text-xs leading-relaxed text-[#737373]">
                        {formatClassText(item.kelas)} · {item.organisasi} ·{" "}
                        {formatRoleGroupText(item.role, item.kelompok)}
                      </p>

                      {formattedTime && (
                        <p className="mt-0.5 text-[11px] text-[#737373]">
                          Tercatat {formattedTime}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            {filtered.length > INITIAL_VISIBLE_COUNT && (
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center rounded-[10px] border border-[#857E79] bg-white px-4 py-2 text-xs font-semibold text-[#262626] hover:bg-[#F7F4F2]"
              >
                {showAll
                  ? "Tampilkan Lebih Sedikit"
                  : `Tampilkan Semua (${filtered.length})`}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
