"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Code2,
  ExternalLink,
  Heart,
  Sparkles,
} from "lucide-react";
import { DEVELOPER_TEAM } from "@/data/developers";

export default function MobilePengembangPage() {
  return (
    <div className="px-4 pt-5 pb-4 space-y-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/m/profil"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full glass-card text-xs font-bold text-[#006b7f] hover:bg-white/80 active:scale-95 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali
        </Link>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-card text-[11px] font-bold text-[#007c92]">
          <Sparkles className="w-3.5 h-3.5 text-[#009cb3]" />
          Credits Aplikasi
        </span>
      </div>

      {/* Decorative Hero Banner */}
      <section className="relative rounded-[1.75rem] bg-gradient-to-br from-[#006b7f]/95 via-[#009cb3]/92 to-[#20c5d8]/92 backdrop-blur-xl border border-white/35 text-white overflow-hidden shadow-[0_16px_40px_rgba(0,118,138,0.24)] p-5 space-y-2.5">
        {/* Specular highlights & decorative shapes */}
        <div className="absolute -right-8 -top-10 w-36 h-36 rounded-full bg-cyan-200/20 blur-2xl pointer-events-none" />
        <div className="absolute -left-8 -bottom-10 w-32 h-32 rounded-full bg-white/15 blur-xl pointer-events-none" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent pointer-events-none" />

        {/* Subtle decorative dot pattern */}
        <svg
          aria-hidden="true"
          className="absolute right-3 bottom-3 w-20 h-20 text-white/15 pointer-events-none"
          viewBox="0 0 80 80"
          fill="currentColor"
        >
          {[0, 20, 40, 60].map((y) =>
            [0, 20, 40, 60].map((x) => (
              <circle key={`${x}-${y}`} cx={x + 10} cy={y + 10} r="2.2" />
            ))
          )}
        </svg>

        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-bold bg-white/15 backdrop-blur-md border border-white/25 px-2.5 py-1 rounded-full text-cyan-50">
            <Code2 className="w-3 h-3" />
            Tim Pengembang Aplikasi
          </div>
          <h1 className="text-xl font-extrabold tracking-tight leading-snug">
            Dibalik Sistem Absensi Digital
          </h1>
          <p className="text-[11px] text-cyan-50/90 leading-relaxed max-w-[320px]">
            Dirancang untuk mendukung pencatatan kehadiran yang cepat, akurat,
            dan transparan di lingkungan BBPOM Palembang.
          </p>
        </div>
      </section>

      {/* Developer Cards (2 Members) */}
      <section className="space-y-4">
        {DEVELOPER_TEAM.map((dev, idx) => (
          <article
            key={dev.id}
            className="relative glass-card rounded-[1.75rem] p-5 overflow-hidden transition-transform duration-300 hover:-translate-y-0.5"
          >
            {/* Decorative top accent strip & corner aura */}
            <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#006b7f] via-[#009cb3] to-[#20c5d8]" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-10 w-28 h-28 rounded-full"
              style={{
                background:
                  "radial-gradient(circle, rgba(32, 197, 216, 0.22) 0%, transparent 70%)",
              }}
            />

            {/* Header Row: Decorative Photo Frame + Name & Role */}
            <div className="relative z-10 flex items-center gap-4 pt-1">
              <div className="relative shrink-0">
                {/* Decorative outer ring */}
                <div className="w-20 h-20 rounded-[1.4rem] p-1 bg-gradient-to-br from-[#006b7f] via-[#009cb3] to-[#20c5d8] shadow-[0_8px_20px_rgba(0,118,138,0.22)]">
                  <div className="w-full h-full rounded-[1.15rem] overflow-hidden bg-white ring-2 ring-white/90">
                    <img
                      src={dev.photo}
                      alt={dev.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                {/* Floating number ornament */}
                <span className="absolute -bottom-1.5 -right-1.5 px-2 py-0.5 rounded-full bg-[#0b2830] text-[#67e8f9] text-[9px] font-extrabold border border-white shadow-sm">
                  #{idx + 1}
                </span>
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#e6f7fa] text-[#007c92] border border-[#bfeaf2]">
                  <Sparkles className="w-2.5 h-2.5" />
                  {dev.badge}
                </span>
                <h2 className="text-base font-extrabold text-[#0f2a33] leading-tight truncate">
                  {dev.name}
                </h2>
                <p className="text-[11px] font-semibold text-[#007c92] truncate">
                  {dev.role}
                </p>
              </div>
            </div>

            {/* Short Description */}
            <p className="relative z-10 mt-3.5 text-xs text-[#567079] leading-relaxed bg-white/55 border border-white/80 rounded-2xl p-3">
              {dev.bio}
            </p>

            {/* Social Media Links using /assets/sosial-media/ icons */}
            <div className="relative z-10 mt-3.5 pt-3 border-t border-white/75 flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#567079]">
                Terhubung
              </span>

              <div className="flex items-center gap-2">
                {dev.socials.instagram && (
                  <a
                    href={dev.socials.instagram}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Instagram ${dev.name}`}
                    className="glass-tile inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-white/85 active:scale-95 transition"
                  >
                    <img
                      src="/assets/sosial-media/instagram.png"
                      alt="Instagram"
                      className="w-4 h-4 object-contain"
                    />
                    <span className="text-[11px] font-bold text-[#0f2a33]">
                      Instagram
                    </span>
                    <ExternalLink className="w-2.5 h-2.5 text-[#567079]" />
                  </a>
                )}

                {dev.socials.linkedin && (
                  <a
                    href={dev.socials.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`LinkedIn ${dev.name}`}
                    className="glass-tile inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-white/85 active:scale-95 transition"
                  >
                    <img
                      src="/assets/sosial-media/linkedin.png"
                      alt="LinkedIn"
                      className="w-4 h-4 object-contain"
                    />
                    <span className="text-[11px] font-bold text-[#0f2a33]">
                      LinkedIn
                    </span>
                    <ExternalLink className="w-2.5 h-2.5 text-[#567079]" />
                  </a>
                )}
              </div>
            </div>
          </article>
        ))}
      </section>

      <p className="text-[11px] text-[#567079] pt-1 pb-2 flex items-center justify-center gap-1 text-center">
        Dibuat dengan <Heart className="w-3 h-3 text-rose-500 fill-rose-500" />{" "}
        untuk &bull; Balai Besar POM di Palembang
      </p>
    </div>
  );
}