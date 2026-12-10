"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarCheck,
  ClipboardEdit,
  Database,
  Eye,
  EyeOff,
  FileCheck2,
  Lock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { useSdgs } from "@/context/SdgsContext";
import { PERIOD_OPTIONS } from "@/lib/calculations";
import { GoalCode, PeriodKey } from "@/types/sdgs";

const SIDEBAR_COLLAPSED_KEY = "sdgs_sidebar_collapsed_v1";

const ALL_NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: BarChart3, roles: ["admin", "operator"] },
  {
    href: "/realisasi",
    label: "Input Realisasi",
    icon: ClipboardEdit,
    roles: ["admin", "operator"],
  },
  {
    href: "/target",
    label: "Target & Master",
    icon: Database,
    roles: ["admin", "operator"],
  },
  {
    href: "/eviden",
    label: "Dokumen Eviden",
    icon: FileCheck2,
    roles: ["admin"],
  },
  {
    href: "/ekspor",
    label: "Ekspor & Integrasi",
    icon: Send,
    roles: ["admin"],
  },
  {
    href: "/pengaturan",
    label: "Pengaturan",
    icon: Settings,
    roles: ["admin"],
  },
];

const SDG_MANDATES: {
  code: GoalCode;
  title: string;
  desc: string;
  color: string;
}[] = [
  {
    code: "05",
    title: "Kesetaraan Gender & Pemberdayaan Perempuan",
    desc: "Keterwakilan perempuan jabatan manajerial, rekrutmen ASN, dan hak cuti melahirkan.",
    color: "#D94326",
  },
  {
    code: "08",
    title: "Pertumbuhan Ekonomi Inklusif & Pekerjaan Layak",
    desc: "Komposisi ASN/PNS, pekerja non-pegawai/magang, rata-rata upah, disabilitas, K3, dan simulasi gawat darurat.",
    color: "#9F1239",
  },
  {
    code: "16",
    title: "Perdamaian, Keadilan & Kelembagaan Kokoh",
    desc: "Persentase perempuan pengambil keputusan pada lembaga eksekutif (Eselon I dan II).",
    color: "#0369A1",
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    hydrated,
    dataSource,
    isSyncing,
    refreshFromCloud,
    db,
    currentUser,
    activePeriod,
    setActivePeriod,
    isPeriodActiveForInput,
    canAccessRoute,
    login,
    logout,
    toast,
  } = useSdgs();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
      if (saved === "true") {
        setSidebarCollapsed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const goalCounts = useMemo(() => {
    const counts: Record<GoalCode, number> = { "05": 0, "08": 0, "16": 0 };
    for (const ind of db.indicators) {
      if (ind.goalCode === "05" || ind.goalCode === "08" || ind.goalCode === "16") {
        counts[ind.goalCode] += 1;
      }
    }
    return counts;
  }, [db.indicators]);

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9]">
        <div className="bg-white border border-slate-200 rounded-2xl px-6 py-5 shadow-sm flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#0F2958] text-white flex items-center justify-center font-bold text-xs">
            AT
          </div>
          <p className="text-sm text-slate-700 font-semibold">
            Memuat ATLAS (BKPSDM Kota Pekalongan)...
          </p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    const handleLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoggingIn(true);
      setLoginError(null);
      try {
        const res = await login(username, pin);
        if (!res.ok) {
          setLoginError(res.error ?? "Gagal masuk ke sistem.");
        } else {
          setLoginError(null);
          setUsername("");
          setPin("");
        }
      } finally {
        setLoggingIn(false);
      }
    };

    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center p-4 md:p-6">
        <div className="w-full max-w-5xl bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden grid md:grid-cols-12">
          {/* Left Institutional SDG's Mandate Panel */}
          <div className="md:col-span-6 bg-[#0F2958] text-white p-7 md:p-9 flex flex-col justify-between relative">
            <div className="absolute top-0 left-0 right-0 h-1.5 flex">
              <div className="flex-1 bg-[#D94326]" />
              <div className="flex-1 bg-[#9F1239]" />
              <div className="flex-1 bg-[#0369A1]" />
              <div className="flex-1 bg-[#C27803]" />
            </div>

            <div className="space-y-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  {db.settings.instansi}
                </div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight mt-1">
                  {db.settings.appName}
                </h1>
                <p className="text-sm font-semibold text-slate-200 mt-1">
                  Aplikasi Terpadu pengeLolaan dAta SDG&apos;s
                </p>
              </div>

              <p className="text-xs text-slate-200 leading-relaxed">
                Platform terpadu untuk menyusun target tahunan (2025-2030),
                mencatat realisasi semesteran antar bidang, menerbitkan dokumen
                eviden resmi, serta menyiapkan data unggahan ke sistem pelaporan
                lain.
              </p>

              <div className="pt-2 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-200">
                  Mandat Tujuan SDG&apos;s yang Diemban BKPSDM
                </div>

                {SDG_MANDATES.map((m) => (
                  <div
                    key={m.code}
                    className="flex items-start gap-3 p-3 rounded-xl bg-white/10 border border-white/15"
                  >
                    <div
                      className="w-9 h-9 rounded-lg text-white font-extrabold text-sm flex items-center justify-center shrink-0"
                      style={{ backgroundColor: m.color }}
                    >
                      {m.code}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">
                          Goal {m.code}: {m.title}
                        </span>
                        <span className="text-[11px] font-semibold text-amber-300 shrink-0">
                          {goalCounts[m.code]} indikator
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-200 leading-snug">
                        {m.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-white/15 flex items-center justify-between text-xs text-slate-200">
              <span>Total {db.indicators.length} indikator terkelola (2025-2030)</span>
              <span className="font-semibold text-white">Kota Pekalongan</span>
            </div>
          </div>

          {/* Right Clean Login Form */}
          <div className="md:col-span-6 p-7 md:p-10 flex flex-col justify-center bg-white">
            <div className="max-w-sm w-full mx-auto space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  Masuk ke Sistem
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Gunakan akun Admin Renval atau Operator Bidang yang telah
                  terdaftar.
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-bold text-slate-800 mb-1.5"
                  >
                    Username
                  </label>
                  <div className="relative">
                    <UserCheck
                      className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      id="login-username"
                      type="text"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Masukkan username bidang / admin"
                      className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-pin"
                    className="block text-xs font-bold text-slate-800 mb-1.5"
                  >
                    PIN Akses
                  </label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      id="login-pin"
                      type={showPin ? "text" : "password"}
                      autoComplete="current-password"
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder="Masukkan PIN akses"
                      className="w-full min-h-[44px] pl-10 pr-12 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((prev) => !prev)}
                      aria-label={showPin ? "Sembunyikan PIN" : "Tampilkan PIN"}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 absolute right-1 top-1/2 -translate-y-1/2"
                    >
                      {showPin ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {loginError && (
                  <div
                    role="alert"
                    className="text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"
                  >
                    {loginError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loggingIn}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#0F2958] hover:bg-[#173773] text-white font-semibold text-sm transition disabled:opacity-60"
                >
                  {loggingIn ? "Memeriksa akun..." : "Masuk"}
                </button>
              </form>

              <p className="text-[11px] text-slate-600 pt-2 border-t border-slate-200 leading-relaxed">
                Lupa username atau PIN akses? Hubungi pengelola akun pada{" "}
                <strong>Admin Renval BKPSDM Kota Pekalongan</strong>.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const visibleNavItems = ALL_NAV_ITEMS.filter((item) => {
    if (!item.roles.includes(currentUser.role)) return false;
    if (
      item.href === "/target" &&
      currentUser.role === "operator" &&
      !db.settings.allowOperatorViewTarget
    ) {
      return false;
    }
    return true;
  });

  const routeAllowed = canAccessRoute(pathname);
  const activePeriodOpen = isPeriodActiveForInput(activePeriod);

  return (
    <div className="min-h-screen flex bg-[#F6F7F9]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-30 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar (Mobile Drawer + Hideable Desktop Sidebar) */}
      <aside
        aria-label="Navigasi Utama"
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 shrink-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } ${sidebarCollapsed ? "lg:hidden" : "lg:translate-x-0"}`}
      >
        <div>
          <div className="h-1 flex">
            <div className="flex-1 bg-[#D94326]" />
            <div className="flex-1 bg-[#9F1239]" />
            <div className="flex-1 bg-[#0369A1]" />
            <div className="flex-1 bg-[#C27803]" />
          </div>

          <div className="px-4 py-4 flex items-center justify-between border-b border-slate-200 gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#0F2958] text-white flex items-center justify-center font-bold text-xs shrink-0">
                AT
              </div>
              <div className="min-w-0">
                <div className="font-bold text-slate-900 text-sm leading-tight truncate">
                  {db.settings.appName}
                </div>
                <div className="text-[11px] text-slate-600 truncate">
                  {db.settings.instansi}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Tutup menu navigasi"
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <nav className="p-3 space-y-1">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition ${
                    isActive
                      ? "bg-[#0F2958] text-white"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {currentUser.role === "operator" && (
            <div className="mx-3 mt-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
              <div className="font-bold text-slate-900">Akses Operator</div>
              <p className="leading-relaxed">
                Anda dapat melihat Dashboard dan mengisi realisasi untuk{" "}
                <strong>{currentUser.bidang}</strong> pada periode yang dibuka
                Admin.
              </p>
            </div>
          )}
        </div>

        {/* User Info & Cloud Status Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3">
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px]">
            <div className="flex items-center gap-1.5 font-semibold text-slate-700">
              <span
                className={`w-2 h-2 rounded-full ${
                  dataSource === "supabase" ? "bg-emerald-600" : "bg-amber-500"
                }`}
                aria-hidden="true"
              />
              <span>
                {dataSource === "supabase" ? "Supabase Cloud" : "Lokal (Offline)"}
              </span>
            </div>
            {dataSource === "supabase" && (
              <button
                type="button"
                onClick={() => void refreshFromCloud()}
                disabled={isSyncing}
                aria-label="Sinkronkan data dari Supabase"
                title="Sinkronkan data terbaru"
                className="p-1 rounded hover:bg-slate-100 text-slate-700 disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-sky-100 text-[#0F2958] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">
                {currentUser.displayName}
              </div>
              <div className="text-[11px] text-slate-600 truncate">
                {currentUser.role === "admin"
                  ? "Admin Renval (Akses Penuh)"
                  : `Operator (${currentUser.bidang})`}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 transition"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-20 bg-white border-b border-slate-200 px-4 lg:px-8 min-h-[64px] py-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi"
              aria-expanded={sidebarOpen}
              className="lg:hidden min-h-[44px] inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-xs font-semibold hover:bg-slate-100 transition-colors"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
              <span>Menu</span>
            </button>

            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              aria-label={
                sidebarCollapsed ? "Tampilkan sidebar" : "Sembunyikan sidebar"
              }
              title={
                sidebarCollapsed ? "Tampilkan sidebar" : "Sembunyikan sidebar"
              }
              aria-expanded={!sidebarCollapsed}
              className="hidden lg:inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-[#0F2958] hover:text-white hover:border-[#0F2958] transition-colors"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="topbar-period-select"
                className="text-xs font-semibold text-slate-600 hidden sm:inline"
              >
                Periode:
              </label>
              <select
                id="topbar-period-select"
                value={activePeriod}
                onChange={(e) => setActivePeriod(e.target.value as PeriodKey)}
                className="min-h-[40px] text-sm font-semibold text-slate-900 bg-slate-50 hover:bg-slate-100 rounded-lg px-2.5 py-1 border border-slate-300"
              >
                {PERIOD_OPTIONS.map((p) => {
                  const open = isPeriodActiveForInput(p.key);
                  return (
                    <option key={p.key} value={p.key}>
                      {p.label} {open ? "(Aktif Input)" : "(Tutup)"}
                    </option>
                  );
                })}
              </select>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border ${
                  activePeriodOpen
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : "bg-amber-50 text-amber-800 border-amber-200"
                }`}
              >
                <CalendarCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {activePeriodOpen ? "Input Dibuka" : "Input Ditutup"}
                </span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {currentUser.role === "admin" && (
              <Link
                href="/pengaturan#kontrol-periode"
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold border border-slate-300"
              >
                <span>
                  {db.settings.activeInputPeriods.length} Periode Aktif
                </span>
              </Link>
            )}
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold border ${
                currentUser.role === "admin"
                  ? "bg-[#0F2958] text-white border-[#0F2958]"
                  : "bg-sky-50 text-sky-900 border-sky-200"
              }`}
            >
              {currentUser.role === "admin" ? "Admin Renval" : currentUser.bidang}
            </span>
          </div>
        </header>

        {/* Page Body or Role Guard */}
        <main className="flex-1 min-w-0 p-4 lg:p-8 print:p-0">
          {routeAllowed ? (
            children
          ) : (
            <div className="max-w-xl mx-auto mt-10 bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm space-y-4">
              <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 flex items-center justify-center mx-auto">
                <ShieldAlert className="w-6 h-6" aria-hidden="true" />
              </div>
              <h1 className="text-xl font-bold text-slate-900">
                Akses Halaman Terbatas
              </h1>
              <p className="text-sm text-slate-700 leading-relaxed">
                Halaman ini hanya tersedia untuk <strong>Admin Renval</strong>.
                Sebagai <strong>{currentUser.displayName}</strong>, Anda dapat
                mengakses Dashboard dan halaman Input Realisasi sesuai periode
                yang diaktifkan Admin.
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                <Link
                  href="/realisasi"
                  className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-lg bg-[#0F2958] hover:bg-[#173773] text-white text-xs font-semibold"
                >
                  Ke Input Realisasi
                </Link>
                <Link
                  href="/"
                  className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold"
                >
                  Kembali ke Dashboard
                </Link>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50"
        >
          <div
            className={`px-4 py-3 rounded-xl shadow-lg border text-sm font-semibold flex items-center gap-2.5 ${
              toast.type === "error"
                ? "bg-rose-700 text-white border-rose-800"
                : toast.type === "info"
                ? "bg-slate-900 text-white border-slate-950"
                : "bg-emerald-700 text-white border-emerald-800"
            }`}
          >
            <span>{toast.text}</span>
          </div>
        </div>
      )}
    </div>
  );
}
