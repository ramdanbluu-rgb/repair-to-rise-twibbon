"use client";

import { useEffect, useRef, useState } from "react";

export default function Header() {
  const [logoFailed, setLogoFailed] = useState(false);
  const logoRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const img = logoRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      setLogoFailed(true);
    }
  }, []);

  return (
    <header className="w-full">
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-[#F26500] to-[#6B0000]"
      />
      <div className="mx-auto max-w-[540px] px-4 pt-5 pb-4 sm:px-6 sm:pt-6">
        <div className="flex items-center gap-3.5">
          <div className="h-[52px] w-[52px] shrink-0">
            {logoFailed ? (
              <div
                aria-label="Logo sementara LDKS Repair To Rise"
                className="relative flex h-[52px] w-[52px] items-center justify-center overflow-hidden rounded-[12px] border border-[#6B0000] bg-[#6B0000] text-white"
              >
                <span className="font-serif text-base font-bold tracking-tight">
                  R2R
                </span>
                <span
                  aria-hidden="true"
                  className="absolute right-0 bottom-0 left-0 h-1 bg-[#F26500]"
                />
              </div>
            ) : (
              // Native <img> is required here so client-side onError/naturalWidth fallback works cleanly.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                ref={logoRef}
                src="/logo.png"
                alt="Logo LDKS Repair To Rise"
                width={52}
                height={52}
                fetchPriority="high"
                onError={() => setLogoFailed(true)}
                className="h-[52px] w-[52px] rounded-[12px] border border-[#E7E2DD] bg-white object-contain p-1.5"
              />
            )}
          </div>

          <div className="min-w-0">
            <h1 className="font-serif text-[clamp(1.5rem,4.5vw,1.95rem)] font-bold leading-tight tracking-tight text-[#6B0000]">
              Repair To Rise
            </h1>
            <p className="mt-0.5 text-sm font-medium text-[#737373]">
              Twibbon Resmi LDKS, 18-20 Desember
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
