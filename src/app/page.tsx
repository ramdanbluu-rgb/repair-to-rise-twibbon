import Header from "@/components/Header";
import TwibbonStudio from "@/components/TwibbonStudio";

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-[#FAFAFA] text-[#262626]">
      <Header />
      <div className="flex-1">
        <TwibbonStudio />
      </div>
      <footer className="border-t border-[#E7E2DD] bg-[#FAFAFA] py-6">
        <div className="mx-auto max-w-[540px] px-4 text-center sm:px-6">
          {/* Static local lockup PNG rendered directly without Next Image optimizer overhead. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-full.png"
            alt="Logo resmi LDKS Repair To Rise"
            width={96}
            height={76}
            className="mx-auto mb-3 h-auto w-24 object-contain"
          />
          <p className="text-xs font-semibold text-[#262626]">
            LDKS Repair To Rise, 18-20 Desember
          </p>
          <p className="mt-1 text-xs text-[#737373]">
            Pemrosesan foto berjalan 100% di browser perangkat kamu dan foto
            tidak pernah dikirim ke server. Hanya data teks (Nama, Kelas,
            Organisasi, Kelompok/Divisi) yang dicatat di daftar partisipan.
          </p>
        </div>
      </footer>
    </div>
  );
}
