"use client";

import {
  AlertCircle,
  Download,
  ImagePlus,
  RotateCcw,
  RotateCw,
  Share2,
  Smartphone,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  type CSSProperties,
  type ChangeEvent,
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  getActiveGroupValue,
  getMissingFieldLabels,
  type ParticipantFormState,
  type ParticipantPayload,
  type ParticipantRecord,
  toParticipantPayload,
} from "@/lib/participants";
import {
  DEFAULT_FRAME_HEIGHT,
  DEFAULT_FRAME_WIDTH,
  DEFAULT_TRANSFORM,
  type ExportQuality,
  type ExportResult,
  MAX_ZOOM,
  MIN_ZOOM,
  type PhotoTransform,
  ROLE_CONFIG,
  type ResolvedFrame,
  type TwibbonRole,
  clampOffset,
  clampZoom,
  computeTargetExportDimensions,
  detectInAppBrowser,
  exportTwibbonHD,
  loadFrameForRole,
  renderTwibbonToCanvas,
} from "@/lib/twibbon";

interface TwibbonEditorProps {
  role: TwibbonRole;
  onRoleChange: (role: TwibbonRole) => void;
  form: ParticipantFormState;
  onFormChange: (next: ParticipantFormState) => void;
  onParticipantRecorded: (participant: ParticipantRecord) => void;
}

export default function TwibbonEditor({
  role,
  onRoleChange,
  form,
  onFormChange,
  onParticipantRecorded,
}: TwibbonEditorProps) {
  const [framesByRole, setFramesByRole] = useState<
    Record<TwibbonRole, ResolvedFrame | null>
  >({
    peserta: null,
    panitia: null,
  });

  const frame = framesByRole[role];
  const isFrameLoading = frame === null;

  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [isPhotoLoading, setIsPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [transform, setTransform] = useState<PhotoTransform>(DEFAULT_TRANSFORM);
  const [isDragging, setIsDragging] = useState(false);
  const [exportQuality, setExportQuality] = useState<ExportQuality>("uhd");

  const [isExporting, setIsExporting] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [pendingPayload, setPendingPayload] =
    useState<ParticipantPayload | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [lastExport, setLastExport] = useState<ExportResult | null>(null);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [canShareFiles, setCanShareFiles] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasStageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const downloadBtnRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const modalCloseBtnRef = useRef<HTMLButtonElement>(null);
  const tabPesertaRef = useRef<HTMLButtonElement>(null);
  const tabPanitiaRef = useRef<HTMLButtonElement>(null);

  const photoUrlRef = useRef<string | null>(null);
  const exportUrlRef = useRef<string | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; midX: number; midY: number } | null>(
    null
  );

  // Clean up object URLs on unmount to avoid leaking image memory.
  useEffect(() => {
    return () => {
      if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
      if (exportUrlRef.current) URL.revokeObjectURL(exportUrlRef.current);
    };
  }, []);

  useEffect(() => {
    if (framesByRole[role]) return;
    let cancelled = false;

    loadFrameForRole(role).then((resolved) => {
      if (cancelled) return;
      setFramesByRole((prev) =>
        prev[role] ? prev : { ...prev, [role]: resolved }
      );
    });

    return () => {
      cancelled = true;
    };
  }, [framesByRole, role]);

  const drawPreview = useCallback(() => {
    const canvas = canvasRef.current;
    const stage = canvasStageRef.current;
    if (!canvas || !stage) return;

    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const frameNatW = frame?.width ?? DEFAULT_FRAME_WIDTH;
    const frameNatH = frame?.height ?? DEFAULT_FRAME_HEIGHT;
    const minPreviewW = Math.min(frameNatW, 1080);
    const targetW = Math.min(
      2160,
      Math.max(Math.round(rect.width * dpr), minPreviewW)
    );
    const targetH = Math.round(targetW * (frameNatH / frameNatW));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Real PNG frames render via a native GPU-composited <img> overlay for crisp detail.
    const canvasFrameSource =
      frame && frame.isFallback ? frame.source : null;

    renderTwibbonToCanvas(
      ctx,
      targetW,
      targetH,
      photoImg,
      canvasFrameSource,
      transform
    );
  }, [frame, photoImg, transform]);

  useEffect(() => {
    drawPreview();
  }, [drawPreview]);

  useEffect(() => {
    const stage = canvasStageRef.current;
    if (!stage || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      drawPreview();
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [drawPreview]);

  useEffect(() => {
    if (!isSaveModalOpen) return;

    const returnFocusEl = downloadBtnRef.current;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modalCloseBtnRef.current?.focus();

    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setIsSaveModalOpen(false);
        return;
      }

      if (e.key !== "Tab" || !modalRef.current) return;
      const focusable = modalRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      returnFocusEl?.focus();
    };
  }, [isSaveModalOpen]);

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input so choosing the same filename again still triggers onChange.
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setPhotoError(
        "File yang dipilih bukan gambar. Pilih foto berformat JPG, PNG, atau WEBP dari galeri."
      );
      return;
    }

    setPhotoError(null);
    setExportError(null);
    setRecordError(null);
    setExportStatus(null);
    setIsPhotoLoading(true);

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      if (photoUrlRef.current) {
        URL.revokeObjectURL(photoUrlRef.current);
      }
      photoUrlRef.current = objectUrl;
      setPhotoImg(img);
      setPhotoName(file.name);
      setTransform(DEFAULT_TRANSFORM);
      setIsPhotoLoading(false);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setPhotoError(
        "Foto tidak dapat dibuka. Pastikan file gambar tidak rusak lalu pilih foto lain."
      );
      setIsPhotoLoading(false);
    };

    img.src = objectUrl;
  };

  const handleRotate = () => {
    if (!photoImg) return;
    setTransform((prev) => ({
      ...prev,
      rotation: ((prev.rotation + 90) % 360) as PhotoTransform["rotation"],
    }));
  };

  const handleReset = () => {
    if (!photoImg) return;
    setTransform(DEFAULT_TRANSFORM);
  };

  const handleZoomStep = (delta: number) => {
    if (!photoImg) return;
    setTransform((prev) => ({
      ...prev,
      zoom: clampZoom(prev.zoom + delta),
    }));
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!photoImg) return;
    e.preventDefault();
    window.getSelection()?.removeAllRanges();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setIsDragging(true);

    if (pointersRef.current.size === 2) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      pinchRef.current = {
        dist: Math.hypot(p2.x - p1.x, p2.y - p1.y),
        midX: (p1.x + p2.x) / 2,
        midY: (p1.y + p2.y) / 2,
      };
    }
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!photoImg) return;
    const prevPoint = pointersRef.current.get(e.pointerId);
    if (!prevPoint) return;

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    if (pointersRef.current.size === 1) {
      const dx = e.clientX - prevPoint.x;
      const dy = e.clientY - prevPoint.y;
      setTransform((prev) => ({
        ...prev,
        offsetX: clampOffset(prev.offsetX + dx / rect.width),
        offsetY: clampOffset(prev.offsetY + dy / rect.height),
      }));
      return;
    }

    if (pointersRef.current.size >= 2) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;

      if (pinchRef.current && pinchRef.current.dist > 0) {
        const scaleRatio = dist / pinchRef.current.dist;
        const dMidX = midX - pinchRef.current.midX;
        const dMidY = midY - pinchRef.current.midY;

        setTransform((prev) => ({
          ...prev,
          zoom: clampZoom(prev.zoom * scaleRatio),
          offsetX: clampOffset(prev.offsetX + dMidX / rect.width),
          offsetY: clampOffset(prev.offsetY + dMidY / rect.height),
        }));
      }

      pinchRef.current = { dist, midX, midY };
    }
  };

  const endPointer = (e: PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      setIsDragging(false);
    }
  };

  const handleCanvasKeyDown = (e: KeyboardEvent<HTMLCanvasElement>) => {
    if (!photoImg) return;
    const step = 0.025;

    switch (e.key) {
      case "ArrowLeft":
        e.preventDefault();
        setTransform((prev) => ({
          ...prev,
          offsetX: clampOffset(prev.offsetX - step),
        }));
        break;
      case "ArrowRight":
        e.preventDefault();
        setTransform((prev) => ({
          ...prev,
          offsetX: clampOffset(prev.offsetX + step),
        }));
        break;
      case "ArrowUp":
        e.preventDefault();
        setTransform((prev) => ({
          ...prev,
          offsetY: clampOffset(prev.offsetY - step),
        }));
        break;
      case "ArrowDown":
        e.preventDefault();
        setTransform((prev) => ({
          ...prev,
          offsetY: clampOffset(prev.offsetY + step),
        }));
        break;
      case "+":
      case "=":
        e.preventDefault();
        handleZoomStep(0.1);
        break;
      case "-":
        e.preventDefault();
        handleZoomStep(-0.1);
        break;
      case "r":
      case "R":
        e.preventDefault();
        handleRotate();
        break;
      case "0":
        e.preventDefault();
        handleReset();
        break;
      default:
        break;
    }
  };

  const selectRole = (nextRole: TwibbonRole) => {
    if (nextRole === role) return;
    setExportStatus(null);
    setExportError(null);
    setRecordError(null);
    onRoleChange(nextRole);
  };

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const nextRole: TwibbonRole = role === "peserta" ? "panitia" : "peserta";
      selectRole(nextRole);
      if (nextRole === "peserta") {
        tabPesertaRef.current?.focus();
      } else {
        tabPanitiaRef.current?.focus();
      }
    } else if (e.key === "Home") {
      e.preventDefault();
      selectRole("peserta");
      tabPesertaRef.current?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      selectRole("panitia");
      tabPanitiaRef.current?.focus();
    }
  };

  const triggerBlobDownload = (blobUrl: string, filename: string) => {
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const checkShareSupport = (result: ExportResult) => {
    if (
      typeof navigator === "undefined" ||
      typeof navigator.share !== "function" ||
      typeof navigator.canShare !== "function"
    ) {
      return false;
    }
    try {
      const file = new File([result.blob], result.filename, {
        type: "image/png",
      });
      return navigator.canShare({ files: [file] });
    } catch {
      return false;
    }
  };

  const submitParticipantRecord = async (payload: ParticipantPayload) => {
    setIsRecording(true);
    setRecordError(null);
    try {
      const response = await fetch("/api/participants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json().catch(() => null)) as
        | { participant?: ParticipantRecord; error?: string }
        | null;

      if (!response.ok || !body?.participant) {
        throw new Error(
          body?.error || "Gagal mencatat partisipan ke daftar."
        );
      }

      setPendingPayload(null);
      onParticipantRecorded(body.participant);
      return true;
    } catch (err) {
      setPendingPayload(payload);
      setRecordError(
        err instanceof Error
          ? err.message
          : "Gagal mencatat partisipan ke daftar."
      );
      return false;
    } finally {
      setIsRecording(false);
    }
  };

  const handleDownload = async () => {
    const missingFields = getMissingFieldLabels(role, form);
    if (!photoImg || !frame || missingFields.length > 0 || isExporting) return;

    setExportError(null);
    setRecordError(null);
    setShareError(null);
    setExportStatus(null);
    setIsExporting(true);

    try {
      const result = await exportTwibbonHD(
        photoImg,
        frame,
        transform,
        exportQuality
      );

      if (exportUrlRef.current) {
        URL.revokeObjectURL(exportUrlRef.current);
      }
      exportUrlRef.current = result.blobUrl;
      setLastExport(result);
      setCanShareFiles(checkShareSupport(result));

      const inApp = detectInAppBrowser();
      if (inApp) {
        setIsSaveModalOpen(true);
      } else {
        triggerBlobDownload(result.blobUrl, result.filename);
      }

      setIsExporting(false);
      const payload = toParticipantPayload(role, form);
      const recorded = await submitParticipantRecord(payload);

      if (inApp) {
        setExportStatus(
          recorded
            ? `Gambar HD (${result.width} x ${result.height} px) siap disimpan lewat menu tekan dan tahan. Namamu sudah tercatat.`
            : `Gambar HD (${result.width} x ${result.height} px) siap disimpan lewat menu tekan dan tahan.`
        );
      } else {
        setExportStatus(
          recorded
            ? `Twibbon HD (${result.width} x ${result.height} px) diunduh dan namamu tercatat di daftar partisipan.`
            : `Twibbon HD (${result.width} x ${result.height} px) berhasil diunduh.`
        );
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Gagal memproses gambar HD. Coba ulangi atau pilih foto lain.";
      setExportError(message);
    } finally {
      setIsExporting(false);
    }
  };

  const handleShareExport = async () => {
    if (!lastExport) return;
    setShareError(null);
    try {
      const file = new File([lastExport.blob], lastExport.filename, {
        type: "image/png",
      });
      await navigator.share({
        files: [file],
        title: `Twibbon LDKS Repair To Rise (${ROLE_CONFIG[role].label})`,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      setShareError(
        "Fitur berbagi tidak tersedia di browser ini. Gunakan tekan dan tahan gambar di atas untuk menyimpan."
      );
    }
  };

  const frameW = frame?.width ?? DEFAULT_FRAME_WIDTH;
  const frameH = frame?.height ?? DEFAULT_FRAME_HEIGHT;
  const exportDims = frame
    ? computeTargetExportDimensions(frame, exportQuality)
    : computeTargetExportDimensions(
        { width: DEFAULT_FRAME_WIDTH, height: DEFAULT_FRAME_HEIGHT },
        exportQuality
      );
  const zoomPercent = Math.round(transform.zoom * 100);
  const zoomProgress = `${((transform.zoom - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM)) * 100}%`;

  const missingFields = getMissingFieldLabels(role, form);
  const isFormComplete = missingFields.length === 0;
  const canDownload = Boolean(
    photoImg && frame && isFormComplete && !isExporting && !isRecording
  );
  const activeGroupValue = getActiveGroupValue(role, form);

  const handleGroupInputChange = (value: string) => {
    if (role === "panitia") {
      onFormChange({ ...form, divisiPanitia: value });
    } else {
      onFormChange({ ...form, kelompokPeserta: value });
    }
  };

  let downloadHintText = "";
  if (!photoImg && !isFormComplete) {
    downloadHintText =
      "Pilih foto dan lengkapi Nama Lengkap, Kelas, Organisasi, serta Kelompok/Divisi untuk mengunduh.";
  } else if (photoImg && !isFormComplete) {
    downloadHintText = `Lengkapi ${missingFields.join(", ")} untuk mengaktifkan tombol Download Twibbon.`;
  } else if (!photoImg && isFormComplete) {
    downloadHintText =
      "Data diri lengkap. Pilih foto terlebih dahulu untuk mengunduh Twibbon HD.";
  } else {
    downloadHintText = `Resolusi export: ${exportDims.width} x ${exportDims.height} px (${ROLE_CONFIG[role].downloadFilename})`;
  }

  const canvasCursorClass = !photoImg
    ? "cursor-default"
    : isDragging
      ? "cursor-grabbing"
      : "cursor-grab";

  return (
    <section
      aria-labelledby="editor-heading"
      className={`rounded-[16px] border border-[#E7E2DD] bg-white p-4 shadow-[0_8px_28px_-10px_rgba(38,38,38,0.08)] sm:p-6 ${
        isDragging ? "select-none" : ""
      }`}
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <span
            aria-hidden="true"
            className="font-serif text-lg font-bold text-[#6B0000]"
          >
            01
          </span>
          <h2
            id="editor-heading"
            className="font-serif text-xl font-bold text-[#262626]"
          >
            Atur Twibbon
          </h2>
        </div>

        <span className="text-xs font-semibold tabular-nums text-[#737373]">
          {frame ? `${exportDims.width} x ${exportDims.height} px` : "Memuat ukuran..."}
        </span>
      </div>

      {/* Role switcher preserves the uploaded photo across frame tabs */}
      <div
        role="tablist"
        aria-label="Pilih varian frame twibbon"
        className="mb-4 grid grid-cols-2 gap-1.5 rounded-[12px] border border-[#857E79] bg-[#F7F4F2] p-1.5"
      >
        <button
          ref={tabPesertaRef}
          type="button"
          role="tab"
          id="tab-peserta"
          aria-selected={role === "peserta"}
          aria-controls="twibbon-editor-panel"
          tabIndex={role === "peserta" ? 0 : -1}
          onClick={() => selectRole("peserta")}
          onKeyDown={handleTabKeyDown}
          className={`min-h-[44px] rounded-[9px] px-3 text-sm transition-colors ${
            role === "peserta"
              ? "bg-[#6B0000] font-semibold text-white"
              : "bg-transparent font-medium text-[#262626] hover:bg-white"
          }`}
        >
          Peserta
        </button>

        <button
          ref={tabPanitiaRef}
          type="button"
          role="tab"
          id="tab-panitia"
          aria-selected={role === "panitia"}
          aria-controls="twibbon-editor-panel"
          tabIndex={role === "panitia" ? 0 : -1}
          onClick={() => selectRole("panitia")}
          onKeyDown={handleTabKeyDown}
          className={`min-h-[44px] rounded-[9px] px-3 text-sm transition-colors ${
            role === "panitia"
              ? "bg-[#6B0000] font-semibold text-white"
              : "bg-transparent font-medium text-[#262626] hover:bg-white"
          }`}
        >
          Panitia
        </button>
      </div>

      <div
        role="tabpanel"
        id="twibbon-editor-panel"
        aria-labelledby={role === "peserta" ? "tab-peserta" : "tab-panitia"}
      >
        {/* Preview stage locked to native frame aspect ratio to prevent layout shift */}
        <div
          ref={canvasStageRef}
          style={{ aspectRatio: `${frameW} / ${frameH}` }}
          className="relative w-full select-none overflow-hidden rounded-[12px] border border-[#857E79] bg-[#F5F2EE]"
        >
          <canvas
            ref={canvasRef}
            tabIndex={0}
            aria-label={`Kanvas pratinjau twibbon ${ROLE_CONFIG[role].label}. ${
              photoImg
                ? "Gunakan tombol panah untuk menggeser foto, plus atau minus untuk zoom, dan R untuk memutar 90 derajat."
                : "Pilih foto terlebih dahulu untuk mulai mengatur posisi."
            }`}
            style={{ touchAction: "none" }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
            onKeyDown={handleCanvasKeyDown}
            className={`block h-full w-full ${canvasCursorClass}`}
          />

          {(isFrameLoading || isPhotoLoading) && (
            <div
              role="status"
              aria-live="polite"
              className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#FAFAFA]/90 px-4 text-center"
            >
              <p className="text-sm font-semibold text-[#6B0000]">
                {isPhotoLoading ? "Memproses foto kamu..." : "Memuat frame twibbon..."}
              </p>
              <p className="mt-1 text-xs text-[#595959]">
                Semua pemrosesan berjalan langsung di browser perangkatmu.
              </p>
            </div>
          )}

          {frame && !frame.isFallback && (
            // Native <img> avoids single-pass Canvas downscale blur on detailed PDD overlays.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={ROLE_CONFIG[role].framePath}
              alt=""
              aria-hidden="true"
              draggable={false}
              fetchPriority="high"
              width={frame.width}
              height={frame.height}
              className="pointer-events-none absolute inset-0 h-full w-full select-none object-fill"
            />
          )}

          {!photoImg && !isFrameLoading && !isPhotoLoading && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4 pb-[14%]">
              <div className="pointer-events-auto w-full max-w-[260px] rounded-[12px] border border-[#857E79] bg-white/95 p-4 text-center shadow-[0_6px_20px_-6px_rgba(38,38,38,0.18)]">
                <p className="text-sm font-bold text-[#262626]">
                  Belum ada foto
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#595959]">
                  Pilih foto dari galeri untuk dipasang ke frame{" "}
                  {ROLE_CONFIG[role].label}.
                </p>
                <button
                  type="button"
                  onClick={openFilePicker}
                  className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#6B0000] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#520000] active:scale-[0.99]"
                >
                  <ImagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Pilih Foto</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-[#737373]">
          {photoImg
            ? `Foto aktif: ${photoName ?? "Gambar terpilih"}. Geser dengan jari atau mouse, cubit untuk memperbesar.`
            : frame?.isFallback
              ? "Menampilkan frame sementara (menunggu file PNG resmi divisi PDD di /public/frames/)."
              : "Ketuk Pilih Foto untuk mulai menyusun twibbon."}
        </p>

        {(photoError || exportError) && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2.5 rounded-[10px] border border-[#991B1B] bg-[#FEF2F2] p-3 text-sm text-[#7F1D1D]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[#991B1B]"
              aria-hidden="true"
            />
            <span>{photoError || exportError}</span>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          aria-label="Unggah foto dari galeri"
          className="sr-only"
        />

        {/* Single-handed control deck */}
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={openFilePicker}
              className="col-span-2 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-[#857E79] bg-white px-3 py-2 text-sm font-semibold whitespace-nowrap text-[#262626] transition-colors hover:bg-[#F7F4F2] active:scale-[0.99] sm:col-span-1"
            >
              <ImagePlus className="h-4 w-4 shrink-0 text-[#6B0000]" aria-hidden="true" />
              <span>{photoImg ? "Ganti Foto" : "Pilih Foto"}</span>
            </button>

            <button
              type="button"
              onClick={handleRotate}
              disabled={!photoImg}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-[#857E79] bg-white px-3 py-2 text-sm font-semibold whitespace-nowrap text-[#262626] transition-colors hover:bg-[#F7F4F2] active:scale-[0.99] disabled:border-[#C7C0BA] disabled:bg-[#F5F2EE] disabled:text-[#595959]"
            >
              <RotateCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Putar 90°</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              disabled={!photoImg}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-[#857E79] bg-white px-3 py-2 text-sm font-semibold whitespace-nowrap text-[#262626] transition-colors hover:bg-[#F7F4F2] active:scale-[0.99] disabled:border-[#C7C0BA] disabled:bg-[#F5F2EE] disabled:text-[#595959]"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>

          <div className="rounded-[12px] border border-[#E7E2DD] bg-[#F7F4F2] px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="twibbon-zoom"
                className="text-sm font-semibold text-[#262626]"
              >
                Perbesar Foto
              </label>
              <span className="text-sm font-semibold tabular-nums text-[#6B0000]">
                {zoomPercent}%
              </span>
            </div>

            <div className="mt-1 flex items-center gap-2">
              <button
                type="button"
                aria-label="Perkecil foto"
                disabled={!photoImg || transform.zoom <= MIN_ZOOM}
                onClick={() => handleZoomStep(-0.1)}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[#857E79] bg-white text-[#262626] transition-colors hover:bg-[#FAFAFA] active:scale-[0.98] disabled:border-[#C7C0BA] disabled:bg-[#F5F2EE] disabled:text-[#595959]"
              >
                <ZoomOut className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="flex min-h-[44px] flex-1 items-center">
                <input
                  id="twibbon-zoom"
                  type="range"
                  min={MIN_ZOOM}
                  max={MAX_ZOOM}
                  step={0.01}
                  value={transform.zoom}
                  disabled={!photoImg}
                  onChange={(e) =>
                    setTransform((prev) => ({
                      ...prev,
                      zoom: clampZoom(Number(e.target.value)),
                    }))
                  }
                  style={{ "--zoom-progress": zoomProgress } as CSSProperties}
                  className="zoom-slider"
                />
              </div>

              <button
                type="button"
                aria-label="Perbesar foto"
                disabled={!photoImg || transform.zoom >= MAX_ZOOM}
                onClick={() => handleZoomStep(0.1)}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[#857E79] bg-white text-[#262626] transition-colors hover:bg-[#FAFAFA] active:scale-[0.98] disabled:border-[#C7C0BA] disabled:bg-[#F5F2EE] disabled:text-[#595959]"
              >
                <ZoomIn className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {frame && frame.width < 2160 && (
            <div className="rounded-[12px] border border-[#E7E2DD] bg-[#F7F4F2] p-3">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#262626]">
                  Kualitas Export
                </span>
                <span className="text-xs font-medium tabular-nums text-[#595959]">
                  {exportDims.width} x {exportDims.height} px
                </span>
              </div>
              <div
                role="group"
                aria-label="Pilih kualitas resolusi export"
                className="grid grid-cols-2 gap-1.5"
              >
                <button
                  type="button"
                  aria-pressed={exportQuality === "uhd"}
                  onClick={() => setExportQuality("uhd")}
                  className={`min-h-[44px] rounded-[9px] border px-2.5 py-1.5 text-xs font-semibold tabular-nums transition-colors ${
                    exportQuality === "uhd"
                      ? "border-[#6B0000] bg-[#6B0000] text-white"
                      : "border-[#857E79] bg-white text-[#262626] hover:bg-[#FAFAFA]"
                  }`}
                >
                  Ultra HD ({frame.width * 2} x {frame.height * 2})
                </button>
                <button
                  type="button"
                  aria-pressed={exportQuality === "hd"}
                  onClick={() => setExportQuality("hd")}
                  className={`min-h-[44px] rounded-[9px] border px-2.5 py-1.5 text-xs font-semibold tabular-nums transition-colors ${
                    exportQuality === "hd"
                      ? "border-[#6B0000] bg-[#6B0000] text-white"
                      : "border-[#857E79] bg-white text-[#262626] hover:bg-[#FAFAFA]"
                  }`}
                >
                  Standar IG ({frame.width} x {frame.height})
                </button>
              </div>
            </div>
          )}

          {/* Unified participant form required before downloading & recording */}
          <div
            id="data-diri-section"
            className="rounded-[12px] border border-[#E7E2DD] bg-[#F7F4F2] p-3.5 sm:p-4"
          >
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-1.5">
              <h3 className="text-sm font-bold text-[#262626]">
                Data Diri Partisipan
              </h3>
              <span className="text-xs font-semibold text-[#6B0000]">
                Wajib sebelum unduh
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="participant-name"
                  className="mb-1 block text-xs font-semibold text-[#262626]"
                >
                  Nama Lengkap{" "}
                  <span aria-hidden="true" className="text-[#6B0000]">
                    *
                  </span>
                </label>
                <input
                  id="participant-name"
                  type="text"
                  required
                  maxLength={80}
                  value={form.nama}
                  onChange={(e) =>
                    onFormChange({ ...form, nama: e.target.value })
                  }
                  placeholder="Tulis nama lengkap kamu"
                  className="min-h-[44px] w-full rounded-[10px] border border-[#857E79] bg-white px-3 py-2 text-sm text-[#262626] placeholder:text-[#737373]"
                />
              </div>

              <div>
                <label
                  htmlFor="participant-kelas"
                  className="mb-1 block text-xs font-semibold text-[#262626]"
                >
                  Kelas{" "}
                  <span aria-hidden="true" className="text-[#6B0000]">
                    *
                  </span>
                </label>
                <input
                  id="participant-kelas"
                  type="text"
                  required
                  maxLength={40}
                  value={form.kelas}
                  onChange={(e) =>
                    onFormChange({ ...form, kelas: e.target.value })
                  }
                  placeholder="Contoh: X PPLG 1"
                  className="min-h-[44px] w-full rounded-[10px] border border-[#857E79] bg-white px-3 py-2 text-sm text-[#262626] placeholder:text-[#737373]"
                />
              </div>

              <div>
                <label
                  htmlFor="participant-organisasi"
                  className="mb-1 block text-xs font-semibold text-[#262626]"
                >
                  Organisasi{" "}
                  <span aria-hidden="true" className="text-[#6B0000]">
                    *
                  </span>
                </label>
                <input
                  id="participant-organisasi"
                  type="text"
                  required
                  maxLength={60}
                  value={form.organisasi}
                  onChange={(e) =>
                    onFormChange({ ...form, organisasi: e.target.value })
                  }
                  placeholder="Contoh: OSIS / MPK / IRMA / PRAMUKA"
                  className="min-h-[44px] w-full rounded-[10px] border border-[#857E79] bg-white px-3 py-2 text-sm text-[#262626] placeholder:text-[#737373]"
                />
              </div>

              <div>
                <label
                  htmlFor="participant-kelompok"
                  className="mb-1 block text-xs font-semibold text-[#262626]"
                >
                  {ROLE_CONFIG[role].fieldLabel}{" "}
                  <span aria-hidden="true" className="text-[#6B0000]">
                    *
                  </span>
                </label>
                <input
                  id="participant-kelompok"
                  type="text"
                  required
                  maxLength={60}
                  value={activeGroupValue}
                  onChange={(e) => handleGroupInputChange(e.target.value)}
                  placeholder={ROLE_CONFIG[role].fieldPlaceholder}
                  className="min-h-[44px] w-full rounded-[10px] border border-[#857E79] bg-white px-3 py-2 text-sm text-[#262626] placeholder:text-[#737373]"
                />
              </div>
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-[#595959]">
              Hanya data teks di atas yang dicatat di daftar partisipan. Foto
              tetap di perangkat dan tidak pernah diunggah ke server.
            </p>
          </div>

          {/* 18px bold white label keeps >= 3:1 large-text AA contrast across the orange-to-maroon gradient */}
          <button
            ref={downloadBtnRef}
            type="button"
            disabled={!canDownload}
            onClick={handleDownload}
            className={`inline-flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-[10px] px-5 py-3 text-[18px] font-semibold ${
              canDownload
                ? "btn-cta-gradient text-white"
                : "border border-[#C7C0BA] bg-[#E5DFDA] text-[#595959]"
            }`}
          >
            <Download className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {isExporting
                ? "Menyiapkan PNG HD..."
                : isRecording
                  ? "Mencatat ke daftar..."
                  : "Download Twibbon"}
            </span>
          </button>

          <div aria-live="polite" className="min-h-[20px] text-center">
            {exportStatus ? (
              <p className="text-xs font-semibold text-[#6B0000]">
                {exportStatus}
              </p>
            ) : (
              <p className="text-xs text-[#737373]">{downloadHintText}</p>
            )}
          </div>

          {recordError && (
            <div
              role="alert"
              className="rounded-[10px] border border-[#991B1B] bg-[#FEF2F2] p-3 text-xs text-[#7F1D1D]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#991B1B]"
                  aria-hidden="true"
                />
                <span>{recordError}</span>
              </div>
              {pendingPayload && (
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => submitParticipantRecord(pendingPayload)}
                  className="mt-2.5 inline-flex min-h-[44px] w-full items-center justify-center rounded-[8px] border border-[#991B1B] bg-white px-3 py-2 text-xs font-semibold text-[#7F1D1D] hover:bg-[#FEE2E2] disabled:opacity-60"
                >
                  {isRecording
                    ? "Mencatat ulang..."
                    : "Catat Ulang ke Daftar Partisipan"}
                </button>
              )}
            </div>
          )}

          {lastExport && (
            <button
              type="button"
              onClick={() => setIsSaveModalOpen(true)}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] border border-[#857E79] bg-[#F7F4F2] px-4 py-2 text-xs font-semibold text-[#262626] transition-colors hover:bg-[#EFE9E4]"
            >
              <Smartphone className="h-4 w-4 shrink-0 text-[#6B0000]" aria-hidden="true" />
              <span>Buka mode simpan manual (WhatsApp / In-App Browser)</span>
            </button>
          )}
        </div>
      </div>

      {/* Fallback long-press save dialog for WhatsApp/Instagram in-app browsers */}
      {isSaveModalOpen && lastExport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="save-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#262626]/70 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsSaveModalOpen(false);
            }
          }}
        >
          <div
            ref={modalRef}
            className="max-h-[90dvh] w-full max-w-[440px] overflow-y-auto rounded-[16px] border border-[#857E79] bg-white p-4 shadow-[0_18px_48px_-12px_rgba(38,38,38,0.35)] sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="save-modal-title"
                  className="font-serif text-lg font-bold text-[#6B0000]"
                >
                  Simpan Twibbon HD
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#737373]">
                  Tekan dan tahan gambar di bawah ini, lalu pilih Simpan Gambar
                  untuk menyimpan ke galeri.
                </p>
              </div>

              <button
                ref={modalCloseBtnRef}
                type="button"
                aria-label="Tutup jendela simpan gambar"
                onClick={() => setIsSaveModalOpen(false)}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[#857E79] bg-white text-[#262626] hover:bg-[#F7F4F2]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3.5 overflow-hidden rounded-[12px] border border-[#857E79] bg-[#F5F2EE]">
              {/* Data URL image allows native mobile long-press save in in-app WebViews. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lastExport.dataUrl}
                alt={`Hasil Twibbon LDKS ${ROLE_CONFIG[role].label} siap simpan`}
                width={lastExport.width}
                height={lastExport.height}
                style={{ WebkitTouchCallout: "default" }}
                className="block h-auto w-full select-auto"
              />
            </div>

            {shareError && (
              <p role="alert" className="mt-2.5 text-xs font-medium text-[#7F1D1D]">
                {shareError}
              </p>
            )}

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              {canShareFiles && (
                <button
                  type="button"
                  onClick={handleShareExport}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-[10px] bg-[#6B0000] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#520000]"
                >
                  <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Bagikan / Simpan</span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  triggerBlobDownload(lastExport.blobUrl, lastExport.filename)
                }
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-[10px] border border-[#857E79] bg-white px-4 py-2.5 text-sm font-semibold text-[#262626] hover:bg-[#F7F4F2]"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Unduh File PNG</span>
              </button>

              <button
                type="button"
                onClick={() => setIsSaveModalOpen(false)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[#857E79] bg-[#F7F4F2] px-4 py-2.5 text-sm font-semibold text-[#262626] hover:bg-[#EFE9E4]"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
