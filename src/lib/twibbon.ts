export type TwibbonRole = "peserta" | "panitia";

export interface PhotoTransform {
  offsetX: number;
  offsetY: number;
  zoom: number;
  rotation: 0 | 90 | 180 | 270;
}

export const DEFAULT_TRANSFORM: PhotoTransform = {
  offsetX: 0,
  offsetY: 0,
  zoom: 1,
  rotation: 0,
};

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 3;
export const MIN_EXPORT_WIDTH = 1080;

export interface RoleMeta {
  label: string;
  framePath: string;
  downloadFilename: string;
  fieldLabel: string;
  fieldPlaceholder: string;
}

export const ROLE_CONFIG: Record<TwibbonRole, RoleMeta> = {
  peserta: {
    label: "Peserta",
    framePath: "/frames/peserta.png",
    downloadFilename: "Twibbon-LDKS-Peserta.png",
    fieldLabel: "Kelompok",
    fieldPlaceholder: "Contoh: Kelompok 3",
  },
  panitia: {
    label: "Panitia",
    framePath: "/frames/panitia.png",
    downloadFilename: "Twibbon-LDKS-Panitia.png",
    fieldLabel: "Divisi",
    fieldPlaceholder: "Contoh: Divisi PDD",
  },
};

export interface ResolvedFrame {
  role: TwibbonRole;
  source: HTMLImageElement | HTMLCanvasElement;
  width: number;
  height: number;
  isFallback: boolean;
}

export interface ExportResult {
  blob: Blob;
  blobUrl: string;
  dataUrl: string;
  width: number;
  height: number;
  filename: string;
}

export function clampZoom(value: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(value * 100) / 100));
}

export function clampOffset(value: number): number {
  return Math.min(1.25, Math.max(-1.25, value));
}

export function computeExportDimensions(
  naturalWidth: number,
  naturalHeight: number
): { width: number; height: number } {
  if (naturalWidth <= 0 || naturalHeight <= 0) {
    return { width: MIN_EXPORT_WIDTH, height: MIN_EXPORT_WIDTH };
  }
  if (naturalWidth >= MIN_EXPORT_WIDTH) {
    return { width: naturalWidth, height: naturalHeight };
  }
  return {
    width: MIN_EXPORT_WIDTH,
    height: Math.round(MIN_EXPORT_WIDTH * (naturalHeight / naturalWidth)),
  };
}

function waitForFontsBrief(): Promise<void> {
  if (typeof document === "undefined" || !("fonts" in document)) {
    return Promise.resolve();
  }
  return Promise.race([
    document.fonts.ready.then(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, 350)),
  ]);
}

function loadOptionalLogo(): Promise<HTMLImageElement | null> {
  if (typeof Image === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      resolve(img.naturalWidth > 0 && img.naturalHeight > 0 ? img : null);
    };
    img.onerror = () => resolve(null);
    img.src = "/logo.png";
  });
}

/**
 * Render an offscreen 1080x1080 placeholder frame with a transparent center aperture
 * so the studio can be tested before final PNG overlays from PDD are added.
 */
export function createFallbackFrameCanvas(
  role: TwibbonRole,
  logoImg?: HTMLImageElement | null
): HTMLCanvasElement {
  const size = MIN_EXPORT_WIDTH;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const topHeight = 112;
  const sideWidth = 48;
  const bottomHeight = 208;
  const apertureX = sideWidth;
  const apertureY = topHeight;
  const apertureW = size - sideWidth * 2;
  const apertureH = size - topHeight - bottomHeight;

  ctx.clearRect(0, 0, size, size);

  // Outer maroon border bands leaving center window transparent
  ctx.fillStyle = "#6B0000";
  ctx.fillRect(0, 0, size, topHeight);
  ctx.fillRect(0, topHeight, sideWidth, apertureH);
  ctx.fillRect(size - sideWidth, topHeight, sideWidth, apertureH);
  ctx.fillRect(0, size - bottomHeight, size, bottomHeight);

  // Accent flame-orange architectural stripe and crisp inner hairline around photo aperture
  ctx.fillStyle = "#F26500";
  ctx.fillRect(0, 0, size, 10);
  ctx.fillRect(0, size - bottomHeight, size, 8);

  ctx.strokeStyle = "#F26500";
  ctx.lineWidth = 4;
  ctx.strokeRect(apertureX - 2, apertureY - 2, apertureW + 4, apertureH + 4);

  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2;
  ctx.strokeRect(apertureX + 1, apertureY + 1, apertureW - 2, apertureH - 2);

  // Top header text
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText("LDKS 18-20 DESEMBER", size / 2, 46);

  ctx.fillStyle = "#FDE8D7";
  ctx.font = '500 17px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText("FRAME SEMENTARA (MENUNGGU PNG PDD)", size / 2, 82);

  // Bottom editorial ribbon with official wolf-R medallion crest when logo.png is available
  const roleTitle = `LDKS Repair To Rise - ${ROLE_CONFIG[role].label}`;
  const subline =
    role === "peserta"
      ? "Peserta Resmi  |  18-20 Desember"
      : "Panitia Pelaksana  |  18-20 Desember";

  if (logoImg && logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0) {
    const cx = 136;
    const cy = size - bottomHeight / 2 + 4;
    const radius = 64;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#F26500";
    ctx.stroke();

    const maxIconBox = 96;
    const scale = Math.min(
      maxIconBox / logoImg.naturalWidth,
      maxIconBox / logoImg.naturalHeight
    );
    const drawW = logoImg.naturalWidth * scale;
    const drawH = logoImg.naturalHeight * scale;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(logoImg, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    ctx.restore();

    ctx.textAlign = "left";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = '700 44px "Playfair Display", Georgia, serif';
    ctx.fillText(roleTitle, 228, cy - 22);

    ctx.fillStyle = "#FDE8D7";
    ctx.font = '600 23px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(subline, 228, cy + 32);
  } else {
    ctx.fillStyle = "#FFFFFF";
    ctx.font = '700 44px "Playfair Display", Georgia, serif';
    ctx.fillText(roleTitle, size / 2, size - bottomHeight + 82);

    ctx.fillStyle = "#FDE8D7";
    ctx.font = '600 23px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(subline, size / 2, size - bottomHeight + 142);
  }

  return canvas;
}

export async function loadFrameForRole(role: TwibbonRole): Promise<ResolvedFrame> {
  const path = ROLE_CONFIG[role].framePath;

  const imgResult = await new Promise<ResolvedFrame | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        const dims = computeExportDimensions(img.naturalWidth, img.naturalHeight);
        resolve({
          role,
          source: img,
          width: dims.width,
          height: dims.height,
          isFallback: false,
        });
      } else {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = path;
  });

  if (imgResult) {
    return imgResult;
  }

  const [, logoImg] = await Promise.all([
    waitForFontsBrief(),
    loadOptionalLogo(),
  ]);
  const fallbackCanvas = createFallbackFrameCanvas(role, logoImg);
  return {
    role,
    source: fallbackCanvas,
    width: MIN_EXPORT_WIDTH,
    height: MIN_EXPORT_WIDTH,
    isFallback: true,
  };
}

/**
 * Draw user photo under the frame overlay using normalized offsets (-1.25..1.25)
 * so preview and HD export match identically regardless of canvas pixel size.
 */
export function renderTwibbonToCanvas(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  photoImg: HTMLImageElement | null,
  frameSource: HTMLImageElement | HTMLCanvasElement | null,
  transform: PhotoTransform
): void {
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  // Neutral paper base beneath transparent frame cutouts or zoomed-out photos
  ctx.fillStyle = "#F5F2EE";
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  if (photoImg && photoImg.naturalWidth > 0 && photoImg.naturalHeight > 0) {
    ctx.save();
    ctx.translate(
      canvasWidth / 2 + transform.offsetX * canvasWidth,
      canvasHeight / 2 + transform.offsetY * canvasHeight
    );
    ctx.rotate((transform.rotation * Math.PI) / 180);

    const isQuarterTurn = transform.rotation % 180 !== 0;
    const effectiveW = isQuarterTurn ? photoImg.naturalHeight : photoImg.naturalWidth;
    const effectiveH = isQuarterTurn ? photoImg.naturalWidth : photoImg.naturalHeight;

    const baseScale = Math.max(canvasWidth / effectiveW, canvasHeight / effectiveH);
    const drawScale = baseScale * transform.zoom;
    const drawW = photoImg.naturalWidth * drawScale;
    const drawH = photoImg.naturalHeight * drawScale;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(photoImg, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }

  if (frameSource) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(frameSource, 0, 0, canvasWidth, canvasHeight);
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Gagal membaca gambar hasil export."));
      }
    };
    reader.onerror = () => reject(new Error("Gagal mengonversi gambar ke pratinjau."));
    reader.readAsDataURL(blob);
  });
}

export async function exportTwibbonHD(
  photoImg: HTMLImageElement,
  frame: ResolvedFrame,
  transform: PhotoTransform
): Promise<ExportResult> {
  const offscreen = document.createElement("canvas");
  offscreen.width = frame.width;
  offscreen.height = frame.height;

  const ctx = offscreen.getContext("2d");
  if (!ctx) {
    throw new Error("Konteks kanvas browser tidak tersedia.");
  }

  renderTwibbonToCanvas(ctx, frame.width, frame.height, photoImg, frame.source, transform);

  const blob = await new Promise<Blob>((resolve, reject) => {
    offscreen.toBlob(
      (result) => {
        if (result) {
          resolve(result);
        } else {
          reject(new Error("Browser gagal menghasilkan file PNG."));
        }
      },
      "image/png",
      1
    );
  });

  const dataUrl = await blobToDataUrl(blob);
  const blobUrl = URL.createObjectURL(blob);

  return {
    blob,
    blobUrl,
    dataUrl,
    width: frame.width,
    height: frame.height,
    filename: ROLE_CONFIG[frame.role].downloadFilename,
  };
}

export function detectInAppBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|BytedanceWebview|TikTok|\bwv\b/i.test(
    ua
  );
}
