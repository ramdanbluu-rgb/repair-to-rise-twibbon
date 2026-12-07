"use client";

import { useCallback, useEffect, useState } from "react";
import CaptionBox from "@/components/CaptionBox";
import ParticipantList from "@/components/ParticipantList";
import TwibbonEditor from "@/components/TwibbonEditor";
import {
  computeCounts,
  DEFAULT_PARTICIPANT_FORM,
  type ParticipantCounts,
  type ParticipantFormState,
  type ParticipantRecord,
  type ParticipantsResponse,
} from "@/lib/participants";
import type { TwibbonRole } from "@/lib/twibbon";

async function fetchParticipantsData(): Promise<{
  participants: ParticipantRecord[];
  counts: ParticipantCounts;
}> {
  const response = await fetch("/api/participants", {
    cache: "no-store",
  });
  const body = (await response.json().catch(() => null)) as
    | (Partial<ParticipantsResponse> & { error?: string })
    | null;

  if (!response.ok || !Array.isArray(body?.participants)) {
    throw new Error(
      body?.error || "Gagal memuat daftar partisipan dari server."
    );
  }

  return {
    participants: body.participants,
    counts: body.counts ?? computeCounts(body.participants),
  };
}

export default function TwibbonStudio() {
  const [role, setRole] = useState<TwibbonRole>("peserta");
  const [form, setForm] = useState<ParticipantFormState>(
    DEFAULT_PARTICIPANT_FORM
  );

  const [participants, setParticipants] = useState<ParticipantRecord[]>([]);
  const [counts, setCounts] = useState<ParticipantCounts>({
    total: 0,
    peserta: 0,
    panitia: 0,
  });
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchParticipantsData()
      .then((data) => {
        if (cancelled) return;
        setParticipants(data.participants);
        setCounts(data.counts);
        setListError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setListError(
          err instanceof Error
            ? err.message
            : "Gagal memuat daftar partisipan dari server."
        );
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingList(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleRefresh = useCallback(async () => {
    setIsLoadingList(true);
    setListError(null);
    try {
      const data = await fetchParticipantsData();
      setParticipants(data.participants);
      setCounts(data.counts);
    } catch (err) {
      setListError(
        err instanceof Error
          ? err.message
          : "Gagal memuat daftar partisipan dari server."
      );
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  const handleParticipantRecorded = useCallback(
    (record: ParticipantRecord) => {
      setParticipants((prev) => {
        const next = [record, ...prev.filter((item) => item.id !== record.id)];
        setCounts(computeCounts(next));
        return next;
      });
    },
    []
  );

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-[540px] space-y-8 px-4 pt-1 pb-10 sm:px-6"
    >
      <TwibbonEditor
        role={role}
        onRoleChange={setRole}
        form={form}
        onFormChange={setForm}
        onParticipantRecorded={handleParticipantRecorded}
      />
      <CaptionBox role={role} form={form} />
      <ParticipantList
        participants={participants}
        counts={counts}
        isLoading={isLoadingList}
        error={listError}
        onRefresh={() => {
          void handleRefresh();
        }}
      />
    </main>
  );
}
