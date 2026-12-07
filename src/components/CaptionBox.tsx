"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  formatClassText,
  formatPanitiaDivision,
  formatPesertaGroup,
  getMissingFieldLabels,
  normalizeText,
  type ParticipantFormState,
} from "@/lib/participants";
import { ROLE_CONFIG, type TwibbonRole } from "@/lib/twibbon";

interface CaptionBoxProps {
  role: TwibbonRole;
  form: ParticipantFormState;
}

function buildOfficialCaption(
  role: TwibbonRole,
  form: ParticipantFormState
): string {
  const cleanName = normalizeText(form.nama) || "[Nama Lengkap]";
  const classText = formatClassText(form.kelas);
  const cleanOrg = normalizeText(form.organisasi) || "[Organisasi]";

  if (role === "panitia") {
    const divisionText = formatPanitiaDivision(form.divisiPanitia);
    return [
      `Saya ${cleanName}, ${classText} dari ${cleanOrg}, sebagai panitia ${divisionText} siap menyukseskan Latihan Dasar Kepemimpinan Siswa (LDKS) bertema "Repair To Rise" pada 18-20 Desember.`,
      "",
      "Mari saling menjaga amanah, merawat kekompakan, dan mendampingi lahirnya pemimpin yang berintegritas.",
      "",
      "#LDKS #RepairToRise #PanitiaLDKS",
    ].join("\n");
  }

  const groupText = formatPesertaGroup(form.kelompokPeserta);
  return [
    `Saya ${cleanName}, ${classText} dari ${cleanOrg} (${groupText}), siap mengikuti Latihan Dasar Kepemimpinan Siswa (LDKS) bertema "Repair To Rise" pada 18-20 Desember.`,
    "",
    "Saatnya memperbaiki diri, memperkuat tanggung jawab, dan melangkah maju bersama.",
    "",
    "#LDKS #RepairToRise #PesertaLDKS",
  ].join("\n");
}

export default function CaptionBox({ role, form }: CaptionBoxProps) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">(
    "idle"
  );
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const captionText = useMemo(
    () => buildOfficialCaption(role, form),
    [role, form]
  );

  const missingFields = getMissingFieldLabels(role, form);

  const handleCopy = async () => {
    if (timerRef.current) clearTimeout(timerRef.current);

    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(captionText);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = captionText;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand("copy");
        textarea.remove();
      } catch {
        copied = false;
      }
    }

    setCopyStatus(copied ? "copied" : "error");
    timerRef.current = setTimeout(() => {
      setCopyStatus("idle");
    }, 2600);
  };

  const roleMeta = ROLE_CONFIG[role];

  return (
    <section
      aria-labelledby="caption-heading"
      className="border-t border-[#E7E2DD] pt-7"
    >
      <div className="mb-4">
        <div className="flex items-baseline gap-2.5">
          <span
            aria-hidden="true"
            className="font-serif text-lg font-bold text-[#6B0000]"
          >
            02
          </span>
          <h2
            id="caption-heading"
            className="font-serif text-xl font-bold text-[#262626]"
          >
            Caption Resmi LDKS
          </h2>
        </div>

        <p className="mt-1 text-sm text-[#737373]">
          {missingFields.length === 0 ? (
            `Caption ${roleMeta.label} sudah terisi otomatis dari data diri kamu di atas.`
          ) : (
            <>
              Isi Data Diri Partisipan di langkah 01 agar caption{" "}
              {roleMeta.label} terisi otomatis.{" "}
              <a
                href="#data-diri-section"
                className="font-semibold text-[#6B0000] underline underline-offset-2"
              >
                Lengkapi data diri
              </a>
            </>
          )}
        </p>
      </div>

      <div className="rounded-[12px] border border-[#857E79] bg-[#F7F4F2] p-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#595959]">
          Pratinjau Caption ({roleMeta.label})
        </p>
        <p className="select-all whitespace-pre-wrap text-sm leading-relaxed text-[#262626]">
          {captionText}
        </p>
      </div>

      <button
        type="button"
        onClick={handleCopy}
        className="mt-3.5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#6B0000] px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-[#520000] active:scale-[0.99]"
      >
        {copyStatus === "copied" ? (
          <>
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Berhasil disalin!</span>
          </>
        ) : (
          <>
            <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Salin Caption</span>
          </>
        )}
      </button>

      <div aria-live="polite" className="mt-2 min-h-[20px] text-center">
        {copyStatus === "copied" && (
          <p className="text-xs font-semibold text-[#6B0000]">
            Caption {roleMeta.label} sudah tersalin ke clipboard.
          </p>
        )}
        {copyStatus === "error" && (
          <p className="text-xs font-semibold text-[#7F1D1D]">
            Akses clipboard diblokir browser. Ketuk kotak caption di atas untuk
            menyalin manual.
          </p>
        )}
      </div>
    </section>
  );
}
