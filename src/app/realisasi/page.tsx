"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Ban,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Edit3,
  FileCheck2,
  Filter,
  LayoutGrid,
  Lock,
  Save,
  Search,
  Table2,
  X,
} from "lucide-react";
import { useSdgs } from "@/context/SdgsContext";
import {
  BIDANG_OPTIONS,
  calculateAchievementPercent,
  calculateRealisasiResult,
  calculateTargetResult,
  calculateValue,
  formatPeriodLabel,
  getFormulaHint,
  getGoalMeta,
  getUnifiedKeterangan,
  getYearFromPeriod,
  PERIOD_OPTIONS,
} from "@/lib/calculations";
import { Indicator, PeriodKey, RealisasiValue } from "@/types/sdgs";

interface RowDraft {
  pembilangStr: string;
  penyebutStr: string;
  qualitative: "Ada" | "Tidak Ada" | null;
  keterangan: string;
}

function makeDraftFromIndicator(
  ind: Indicator,
  periodKey: PeriodKey
): RowDraft {
  const real = ind.realisasi[periodKey];
  return {
    pembilangStr:
      real?.pembilang !== null && real?.pembilang !== undefined
        ? String(real.pembilang)
        : "",
    penyebutStr:
      real?.penyebut !== null && real?.penyebut !== undefined
        ? String(real.penyebut)
        : "",
    qualitative: real?.qualitative ?? null,
    keterangan: getUnifiedKeterangan(real),
  };
}

function RealisasiContent() {
  const searchParams = useSearchParams();
  const initialGoal = searchParams.get("goal") ?? "ALL";

  const {
    db,
    currentUser,
    activePeriod,
    setActivePeriod,
    isPeriodActiveForInput,
    canEditIndicatorInPeriod,
    toggleInputPeriod,
    updateRealisasi,
    batchUpdateRealisasi,
  } = useSdgs();

  const isAdmin = currentUser?.role === "admin";
  const activeYear = getYearFromPeriod(activePeriod);
  const periodIsOpen = isPeriodActiveForInput(activePeriod);

  const [viewMode, setViewMode] = useState<"compact" | "cards">("compact");
  const [search, setSearch] = useState("");
  const [goalFilter, setGoalFilter] = useState<string>(initialGoal);
  const [bidangFilter, setBidangFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<
    "active" | "all" | "inactive"
  >("active");
  const [onlyMyBidang, setOnlyMyBidang] = useState<boolean>(
    currentUser?.role === "operator"
  );
  const [periodPanelOpen, setPeriodPanelOpen] = useState(false);
  const [expandedDefId, setExpandedDefId] = useState<string | null>(null);

  // Inline drafts map keyed by indicator.id for activePeriod
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});

  // Modal editing state (Card detail / Detail button)
  const [editing, setEditing] = useState<Indicator | null>(null);
  const [modalDraft, setModalDraft] = useState<RowDraft>({
    pembilangStr: "",
    penyebutStr: "",
    qualitative: "Ada",
    keterangan: "",
  });

  useEffect(() => {
    setOnlyMyBidang(currentUser?.role === "operator");
  }, [currentUser?.role]);

  // Reset inline drafts whenever activePeriod or database updates
  useEffect(() => {
    const next: Record<string, RowDraft> = {};
    for (const ind of db.indicators) {
      next[ind.id] = makeDraftFromIndicator(ind, activePeriod);
    }
    setDrafts(next);
  }, [db.indicators, activePeriod]);

  // Close modal with Escape key
  useEffect(() => {
    if (!editing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEditing(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editing]);

  const filteredIndicators = useMemo(() => {
    return db.indicators.filter((ind) => {
      if (statusFilter === "active" && !ind.isActive) return false;
      if (statusFilter === "inactive" && ind.isActive) return false;
      if (goalFilter !== "ALL" && ind.goalCode !== goalFilter) return false;

      if (onlyMyBidang && currentUser?.role === "operator") {
        if (ind.bidang !== currentUser.bidang) return false;
      } else if (bidangFilter !== "ALL" && ind.bidang !== bidangFilter) {
        return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const hay =
          `${ind.kode} ${ind.indikatorKota} ${ind.definisiOperasional} ${ind.bidang}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    db.indicators,
    statusFilter,
    goalFilter,
    onlyMyBidang,
    currentUser,
    bidangFilter,
    search,
  ]);

  const isRowDirty = (ind: Indicator): boolean => {
    const d = drafts[ind.id];
    if (!d) return false;
    const orig = makeDraftFromIndicator(ind, activePeriod);
    return (
      d.pembilangStr !== orig.pembilangStr ||
      d.penyebutStr !== orig.penyebutStr ||
      d.qualitative !== orig.qualitative ||
      d.keterangan !== orig.keterangan
    );
  };

  const dirtyIndicators = useMemo(
    () =>
      db.indicators.filter(
        (ind) =>
          isRowDirty(ind) &&
          canEditIndicatorInPeriod(ind, activePeriod).allowed
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.indicators, drafts, activePeriod]
  );

  const updateDraftField = (
    indId: string,
    patch: Partial<RowDraft>
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [indId]: {
        ...(prev[indId] ?? {
          pembilangStr: "",
          penyebutStr: "",
          qualitative: null,
          keterangan: "",
        }),
        ...patch,
      },
    }));
  };

  const draftToRealisasiValue = (
    ind: Indicator,
    d: RowDraft
  ): RealisasiValue => {
    if (ind.satuan === "Ada/Tidak Ada") {
      return {
        pembilang: null,
        penyebut: null,
        qualitative: d.qualitative ?? null,
        keterangan: d.keterangan.trim(),
      };
    }
    const p = d.pembilangStr.trim() === "" ? null : Number(d.pembilangStr);
    const q = d.penyebutStr.trim() === "" ? null : Number(d.penyebutStr);
    return {
      pembilang: p !== null && Number.isFinite(p) ? p : null,
      penyebut: q !== null && Number.isFinite(q) ? q : null,
      qualitative: null,
      keterangan: d.keterangan.trim(),
    };
  };

  const saveSingleInline = (ind: Indicator) => {
    const d = drafts[ind.id];
    if (!d) return;
    updateRealisasi(ind.id, activePeriod, draftToRealisasiValue(ind, d));
  };

  const saveAllDirty = () => {
    if (dirtyIndicators.length === 0) return;
    const updates = dirtyIndicators.map((ind) => ({
      indicatorId: ind.id,
      periodKey: activePeriod,
      value: draftToRealisasiValue(ind, drafts[ind.id]),
    }));
    batchUpdateRealisasi(updates);
  };

  const discardAllDirty = () => {
    const reset: Record<string, RowDraft> = {};
    for (const ind of db.indicators) {
      reset[ind.id] = makeDraftFromIndicator(ind, activePeriod);
    }
    setDrafts(reset);
  };

  const openModalEditor = (ind: Indicator) => {
    setEditing(ind);
    const d = makeDraftFromIndicator(ind, activePeriod);
    if (ind.satuan === "Ada/Tidak Ada" && !d.qualitative) {
      d.qualitative = "Ada";
    }
    setModalDraft(d);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    updateRealisasi(
      editing.id,
      activePeriod,
      draftToRealisasiValue(editing, modalDraft)
    );
    setEditing(null);
  };

  const modalLivePreview = useMemo(() => {
    if (!editing) return null;
    if (editing.satuan === "Ada/Tidak Ada") {
      return calculateValue(
        editing.satuan,
        null,
        null,
        modalDraft.qualitative ?? "Ada"
      );
    }
    const p =
      modalDraft.pembilangStr.trim() === ""
        ? null
        : Number(modalDraft.pembilangStr);
    const q =
      modalDraft.penyebutStr.trim() === ""
        ? null
        : Number(modalDraft.penyebutStr);
    return calculateValue(editing.satuan, p, q, null);
  }, [editing, modalDraft]);

  const resetAllFilters = () => {
    setSearch("");
    setGoalFilter("ALL");
    setBidangFilter("ALL");
    setStatusFilter("active");
    if (currentUser?.role !== "operator") {
      setOnlyMyBidang(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Input Realisasi Semesteran
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Isi angka Pembilang dan Penyebut, atau pilih status Ada/Tidak Ada,
            serta 1 keterangan ringkas per indikator.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* View mode toggle */}
          <div
            role="group"
            aria-label="Pilih tampilan input"
            className="inline-flex bg-white p-1 rounded-xl border border-slate-300"
          >
            <button
              type="button"
              onClick={() => setViewMode("compact")}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === "compact"
                  ? "bg-[#0F2958] text-white"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tabel Ringkas</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === "cards"
                  ? "bg-[#0F2958] text-white"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kartu Detail</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="realisasi-period-select"
              className="text-xs font-semibold text-slate-600"
            >
              Periode:
            </label>
            <select
              id="realisasi-period-select"
              value={activePeriod}
              onChange={(e) => setActivePeriod(e.target.value as PeriodKey)}
              className="min-h-[42px] text-sm font-semibold text-slate-900 bg-white border border-slate-300 rounded-xl px-3 py-2"
            >
              {PERIOD_OPTIONS.map((p) => {
                const open = isPeriodActiveForInput(p.key);
                return (
                  <option key={p.key} value={p.key}>
                    {p.label} {open ? "(Aktif)" : "(Tutup)"}
                  </option>
                );
              })}
            </select>
          </div>
        </div>
      </div>

      {/* Admin Quick Period Activation Bar (Collapsible) OR Operator Focus Notice */}
      {isAdmin ? (
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-800">
              <CalendarCheck
                className="w-4 h-4 text-[#0F2958]"
                aria-hidden="true"
              />
              <span className="font-bold">Periode Input Operator Aktif:</span>
              <span className="font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                {db.settings.activeInputPeriods.length > 0
                  ? db.settings.activeInputPeriods
                      .map(formatPeriodLabel)
                      .join(", ")
                  : "Belum ada periode dibuka"}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPeriodPanelOpen((prev) => !prev)}
                aria-expanded={periodPanelOpen}
                className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800"
              >
                {periodPanelOpen ? "Tutup Pilihan Periode" : "Atur Periode"}
              </button>
              <Link
                href="/pengaturan#kontrol-periode"
                className="text-xs font-semibold text-[#0F2958] hover:underline"
              >
                Pengaturan
              </Link>
            </div>
          </div>
          {periodPanelOpen && (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
              {PERIOD_OPTIONS.map((p) => {
                const open = isPeriodActiveForInput(p.key);
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => toggleInputPeriod(p.key)}
                    aria-pressed={open}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                      open
                        ? "bg-emerald-700 text-white border-emerald-800"
                        : "bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100"
                    }`}
                  >
                    {p.label}: {open ? "Aktif" : "Tutup"}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div
          className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            periodIsOpen
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-amber-50 border-amber-200 text-amber-900"
          }`}
        >
          <div className="text-xs space-y-1">
            <div className="font-bold">
              {periodIsOpen
                ? `Periode ${formatPeriodLabel(activePeriod)} sedang dibuka untuk penginputan`
                : `Periode ${formatPeriodLabel(activePeriod)} sedang ditutup oleh Admin (Mode Baca)`}
            </div>
            <p>
              {db.settings.activeInputPeriods.length > 0
                ? `Periode aktif yang dapat diisi ${currentUser?.bidang}: ${db.settings.activeInputPeriods
                    .map(formatPeriodLabel)
                    .join(", ")}.`
                : "Saat ini belum ada periode penginputan yang dibuka oleh Admin Renval."}
            </p>
          </div>

          {!periodIsOpen && db.settings.activeInputPeriods.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setActivePeriod(db.settings.activeInputPeriods[0])
              }
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0F2958] text-white text-xs font-semibold shrink-0 hover:bg-[#173773]"
            >
              Pindah ke {formatPeriodLabel(db.settings.activeInputPeriods[0])}
            </button>
          )}
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id="realisasi-search"
              aria-label="Cari kode atau nama indikator"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode (mis. 5.A.1) atau nama indikator..."
              className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-900"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {currentUser?.role === "operator" ? (
              <label
                htmlFor="only-my-bidang"
                className="min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-sky-50 border border-sky-200 text-xs font-semibold text-sky-900 select-none"
              >
                <input
                  id="only-my-bidang"
                  type="checkbox"
                  checked={onlyMyBidang}
                  onChange={(e) => setOnlyMyBidang(e.target.checked)}
                  className="rounded text-[#0F2958]"
                />
                <span>Hanya {currentUser.bidang}</span>
              </label>
            ) : (
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-slate-600" aria-hidden="true" />
                <select
                  id="realisasi-bidang-filter"
                  aria-label="Filter Bidang"
                  value={bidangFilter}
                  onChange={(e) => setBidangFilter(e.target.value)}
                  className="min-h-[42px] text-xs font-semibold rounded-lg border border-slate-300 px-3 py-2 bg-slate-50 text-slate-900"
                >
                  <option value="ALL">Semua Bidang</option>
                  {BIDANG_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <select
                id="realisasi-status-filter"
                aria-label="Filter Status Aktif Indikator"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as "active" | "all" | "inactive"
                  )
                }
                className="min-h-[42px] text-xs font-semibold rounded-lg border border-slate-300 px-3 py-2 bg-slate-50 text-slate-900"
              >
                <option value="active">Indikator Aktif Saja</option>
                <option value="all">Semua Status Indikator</option>
                <option value="inactive">Nonaktif / Tidak Relevan</option>
              </select>
            </div>
          </div>
        </div>

        {/* Goal filter pills */}
        <div className="flex flex-wrap gap-2">
          {[
            { code: "ALL", label: "Semua Goal" },
            { code: "05", label: "Goal 05: Kesetaraan Gender" },
            { code: "08", label: "Goal 08: Pekerjaan Layak" },
            { code: "16", label: "Goal 16: Kelembagaan" },
          ].map((g) => (
            <button
              key={g.code}
              type="button"
              onClick={() => setGoalFilter(g.code)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                goalFilter === g.code
                  ? "bg-[#0F2958] text-white border-[#0F2958]"
                  : "bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100"
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* Unsaved Inline Batch Save Bar */}
      {viewMode === "compact" && dirtyIndicators.length > 0 && (
        <div className="sticky top-[68px] z-20 bg-[#0F2958] text-white rounded-xl px-4 py-3 shadow-md flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-semibold">
            Terdapat <strong>{dirtyIndicators.length}</strong> indikator dengan
            perubahan belum disimpan pada {formatPeriodLabel(activePeriod)}.
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={discardAllDirty}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-white/30 text-xs font-semibold hover:bg-white/10"
            >
              Batalkan
            </button>
            <button
              type="button"
              onClick={saveAllDirty}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#FCD269] text-slate-900 text-xs font-bold hover:bg-amber-300"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Simpan Semua ({dirtyIndicators.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* Empty State */}
      {filteredIndicators.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-800">
            Tidak ada indikator yang sesuai dengan filter saat ini.
          </p>
          <p className="text-xs text-slate-600">
            Coba ubah filter Goal, Bidang, atau status Aktif/Nonaktif untuk
            menampilkan indikator lainnya.
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0F2958] text-white text-xs font-semibold hover:bg-[#173773]"
          >
            Reset Semua Filter
          </button>
        </div>
      ) : viewMode === "compact" ? (
        /* COMPACT INLINE TABLE MODE WITH STICKY HEADER */
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="relative max-h-[calc(100vh-290px)] min-h-[340px] overflow-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-[#0F2958] text-white">
                <tr>
                  <th className="px-3.5 py-3 font-semibold min-w-[260px]">
                    Kode &amp; Indikator
                  </th>
                  <th className="px-3.5 py-3 font-semibold min-w-[165px]">
                    Pembilang / Status
                  </th>
                  <th className="px-3.5 py-3 font-semibold min-w-[165px]">
                    Penyebut
                  </th>
                  <th className="px-3.5 py-3 font-semibold min-w-[140px]">
                    Hasil &amp; Target {activeYear}
                  </th>
                  <th className="px-3.5 py-3 font-semibold min-w-[210px]">
                    Keterangan
                  </th>
                  <th className="px-3.5 py-3 font-semibold text-right min-w-[120px]">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredIndicators.map((ind) => {
                  const perm = canEditIndicatorInPeriod(ind, activePeriod);
                  const draft =
                    drafts[ind.id] ?? makeDraftFromIndicator(ind, activePeriod);
                  const dirty = isRowDirty(ind);

                  const liveCalc =
                    ind.satuan === "Ada/Tidak Ada"
                      ? calculateValue(
                          ind.satuan,
                          null,
                          null,
                          draft.qualitative
                        )
                      : calculateValue(
                          ind.satuan,
                          draft.pembilangStr.trim() === ""
                            ? null
                            : Number(draft.pembilangStr),
                          draft.penyebutStr.trim() === ""
                            ? null
                            : Number(draft.penyebutStr),
                          null
                        );

                  const targetCalc = calculateTargetResult(
                    ind.satuan,
                    ind.targets[activeYear]
                  );

                  const defExpanded = expandedDefId === ind.id;

                  return (
                    <tr
                      key={ind.id}
                      className={`align-top transition ${
                        !ind.isActive
                          ? "bg-slate-50 text-slate-600"
                          : dirty
                          ? "bg-amber-50/60"
                          : "bg-white hover:bg-slate-50/70"
                      }`}
                    >
                      {/* Kode & Indikator */}
                      <td className="px-3.5 py-3 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-[#0F2958] text-white font-mono text-[11px] font-bold">
                            {ind.kode}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[11px] font-semibold">
                            {ind.bidang}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-semibold">
                            {ind.satuan}
                          </span>
                          {ind.isActive ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-semibold">
                              Aktif
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 text-[10px] font-semibold">
                              <Ban className="w-3 h-3" aria-hidden="true" />
                              Nonaktif
                            </span>
                          )}
                        </div>

                        <div className="font-semibold text-slate-900 leading-snug">
                          {ind.indikatorKota}
                        </div>

                        {!ind.isActive && ind.inactiveReason && (
                          <div className="text-[11px] text-rose-800 font-medium">
                            Alasan: {ind.inactiveReason}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedDefId(defExpanded ? null : ind.id)
                          }
                          className="text-[11px] font-semibold text-[#0F2958] hover:underline"
                        >
                          {defExpanded ? "Sembunyikan definisi" : "Lihat definisi"}
                        </button>
                        {defExpanded && (
                          <p className="text-[11px] text-slate-700 bg-slate-100 rounded p-2 leading-relaxed">
                            {ind.definisiOperasional}
                          </p>
                        )}
                      </td>

                      {/* Pembilang / Kualitatif */}
                      <td className="px-3.5 py-3">
                        {ind.satuan === "Ada/Tidak Ada" ? (
                          <div className="space-y-1.5">
                            <div className="grid grid-cols-2 gap-1.5">
                              {(["Ada", "Tidak Ada"] as const).map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  disabled={!perm.allowed}
                                  onClick={() =>
                                    updateDraftField(ind.id, {
                                      qualitative: opt,
                                    })
                                  }
                                  className={`min-h-[38px] px-2 py-1 rounded-lg text-xs font-semibold border transition ${
                                    draft.qualitative === opt
                                      ? "bg-[#0F2958] text-white border-[#0F2958]"
                                      : "bg-white text-slate-800 border-slate-300 hover:bg-slate-50"
                                  } disabled:opacity-50`}
                                >
                                  {opt}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <input
                              id={`p-${ind.id}`}
                              aria-label={`Pembilang ${ind.kode}`}
                              type="number"
                              step="any"
                              disabled={!perm.allowed}
                              value={draft.pembilangStr}
                              onChange={(e) =>
                                updateDraftField(ind.id, {
                                  pembilangStr: e.target.value,
                                })
                              }
                              placeholder="0"
                              className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                            />
                            <div className="text-[11px] text-slate-600 leading-tight">
                              {ind.defPembilang}
                            </div>
                          </div>
                        )}
                      </td>

                      {/* Penyebut */}
                      <td className="px-3.5 py-3">
                        {ind.satuan === "Ada/Tidak Ada" ? (
                          <span className="text-slate-500 font-medium">
                            Tidak memakai penyebut
                          </span>
                        ) : (
                          <div className="space-y-1">
                            <input
                              id={`q-${ind.id}`}
                              aria-label={`Penyebut ${ind.kode}`}
                              type="number"
                              step="any"
                              disabled={!perm.allowed}
                              value={draft.penyebutStr}
                              onChange={(e) =>
                                updateDraftField(ind.id, {
                                  penyebutStr: e.target.value,
                                })
                              }
                              placeholder="0"
                              className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                            />
                            <div className="text-[11px] text-slate-600 leading-tight">
                              {ind.defPenyebut}
                            </div>
                          </div>
                        )}
                      </td>

                      {/* Hasil & Target */}
                      <td className="px-3.5 py-3 whitespace-nowrap space-y-1">
                        <div className="text-sm font-extrabold text-[#0F2958]">
                          {liveCalc.formatted}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          Target {activeYear}:{" "}
                          <strong className="text-slate-800">
                            {targetCalc.formatted}
                          </strong>
                        </div>
                        {!perm.allowed && perm.reason && (
                          <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            <span>{perm.reason}</span>
                          </div>
                        )}
                      </td>

                      {/* 1 Keterangan */}
                      <td className="px-3.5 py-3">
                        <textarea
                          id={`ket-${ind.id}`}
                          aria-label={`Keterangan ${ind.kode}`}
                          rows={2}
                          disabled={!perm.allowed}
                          value={draft.keterangan}
                          onChange={(e) =>
                            updateDraftField(ind.id, {
                              keterangan: e.target.value,
                            })
                          }
                          placeholder="1 keterangan ringkas (opsional)"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-900 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </td>

                      {/* Aksi */}
                      <td className="px-3.5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {perm.allowed && dirty && (
                            <button
                              type="button"
                              onClick={() => saveSingleInline(ind)}
                              className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                            >
                              <Save className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Simpan</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openModalEditor(ind)}
                            disabled={!perm.allowed}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold disabled:opacity-50"
                          >
                            Detail
                          </button>
                          {isAdmin && (
                            <Link
                              href={`/eviden?kode=${encodeURIComponent(
                                ind.kode
                              )}`}
                              aria-label={`Lihat dokumen eviden ${ind.kode}`}
                              title="Lihat Eviden"
                              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                            >
                              <FileCheck2
                                className="w-4 h-4"
                                aria-hidden="true"
                              />
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* DETAIL CARD VIEW */
        <div className="grid grid-cols-1 gap-3">
          {filteredIndicators.map((ind) => {
            const goalMeta = getGoalMeta(ind.goalCode);
            const real = ind.realisasi[activePeriod];
            const realCalc = calculateRealisasiResult(ind.satuan, real);
            const targetCalc = calculateTargetResult(
              ind.satuan,
              ind.targets[activeYear]
            );
            const ach = calculateAchievementPercent(ind, activePeriod);
            const perm = canEditIndicatorInPeriod(ind, activePeriod);
            const note = getUnifiedKeterangan(real);

            return (
              <div
                key={ind.id}
                className={`rounded-xl border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  ind.isActive
                    ? "bg-white border-slate-200"
                    : "bg-slate-50 border-slate-300"
                }`}
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded bg-[#0F2958] text-white font-mono text-xs font-bold">
                      {ind.kode}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded text-[11px] font-semibold border ${goalMeta.bgSoft}`}
                    >
                      Goal {ind.goalCode}
                    </span>
                    <span className="px-2.5 py-0.5 rounded bg-slate-100 text-slate-800 text-[11px] font-semibold">
                      {ind.bidang}
                    </span>
                    <span className="px-2.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-semibold">
                      {ind.satuan}
                    </span>
                    {!ind.isActive ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 text-[11px] font-semibold">
                        <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                        Nonaktif
                      </span>
                    ) : realCalc.isFilled ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                        <CheckCircle2
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                        Terisi
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        Belum Diisi
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm md:text-base font-bold text-slate-900">
                    {ind.indikatorKota}
                  </h3>
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {ind.definisiOperasional}
                  </p>

                  {!ind.isActive && ind.inactiveReason && (
                    <div className="text-xs font-medium text-rose-800">
                      Alasan nonaktif: {ind.inactiveReason}
                    </div>
                  )}

                  {ind.satuan !== "Ada/Tidak Ada" && realCalc.isFilled && (
                    <div className="pt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
                      <span>
                        <strong>Pembilang:</strong> {real?.pembilang ?? "-"}
                      </span>
                      <span>
                        <strong>Penyebut:</strong> {real?.penyebut ?? "-"}
                      </span>
                    </div>
                  )}

                  {note && (
                    <div className="text-xs text-slate-700 bg-slate-50 rounded-lg px-3 py-1.5 border border-slate-200">
                      <strong>Keterangan:</strong> {note}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between lg:justify-end gap-4 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-200">
                  <div className="text-left lg:text-right">
                    <div className="text-[11px] text-slate-600">
                      Target {activeYear}:{" "}
                      <span className="font-semibold text-slate-800">
                        {targetCalc.formatted}
                      </span>
                      {ach.pct !== null && (
                        <span className="ml-1.5 font-bold text-emerald-800">
                          ({ach.pct}%)
                        </span>
                      )}
                    </div>
                    <div className="text-lg font-extrabold text-[#0F2958]">
                      {realCalc.formatted}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isAdmin && (
                      <Link
                        href={`/eviden?kode=${encodeURIComponent(ind.kode)}`}
                        aria-label={`Lihat eviden ${ind.kode}`}
                        title="Lihat Eviden"
                        className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100"
                      >
                        <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    )}

                    {perm.allowed ? (
                      <button
                        type="button"
                        onClick={() => openModalEditor(ind)}
                        className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F2958] hover:bg-[#173773] text-white text-xs font-semibold"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Isi / Ubah</span>
                      </button>
                    ) : (
                      <span className="min-h-[42px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold">
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{perm.reason ?? "Terkunci"}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail Edit Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-realisasi-title"
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          onClick={() => setEditing(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#0F2958] text-white flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-200 font-medium">
                  Input Realisasi ({formatPeriodLabel(activePeriod)})
                </div>
                <h2 id="modal-realisasi-title" className="text-base font-bold">
                  {editing.kode} : {editing.indikatorKota}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Tutup dialog input"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-white/15"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleSaveModal}
              className="p-6 overflow-y-auto space-y-5"
            >
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2">
                <div className="text-xs font-bold text-slate-700">
                  Definisi Operasional
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {editing.definisiOperasional}
                </p>
                <div className="inline-block px-2.5 py-1 rounded bg-amber-100 text-amber-900 text-xs font-semibold">
                  Rumus: {getFormulaHint(editing.satuan)}
                </div>
              </div>

              {editing.satuan === "Ada/Tidak Ada" ? (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-800">
                    Status Ketersediaan / Pelaksanaan
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {(["Ada", "Tidak Ada"] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          setModalDraft((prev) => ({
                            ...prev,
                            qualitative: opt,
                          }))
                        }
                        className={`min-h-[44px] py-2.5 rounded-xl font-bold text-sm border transition ${
                          modalDraft.qualitative === opt
                            ? "bg-[#0F2958] text-white border-[#0F2958]"
                            : "bg-white text-slate-800 border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="modal-pembilang"
                      className="block text-xs font-bold text-slate-800"
                    >
                      Pembilang ({editing.defPembilang})
                    </label>
                    <input
                      id="modal-pembilang"
                      type="number"
                      step="any"
                      value={modalDraft.pembilangStr}
                      onChange={(e) =>
                        setModalDraft((prev) => ({
                          ...prev,
                          pembilangStr: e.target.value,
                        }))
                      }
                      placeholder="0"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="modal-penyebut"
                      className="block text-xs font-bold text-slate-800"
                    >
                      Penyebut ({editing.defPenyebut})
                    </label>
                    <input
                      id="modal-penyebut"
                      type="number"
                      step="any"
                      value={modalDraft.penyebutStr}
                      onChange={(e) =>
                        setModalDraft((prev) => ({
                          ...prev,
                          penyebutStr: e.target.value,
                        }))
                      }
                      placeholder="0"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="modal-keterangan"
                  className="block text-xs font-bold text-slate-800 mb-1.5"
                >
                  Keterangan Indikator (Opsional)
                </label>
                <textarea
                  id="modal-keterangan"
                  rows={2}
                  value={modalDraft.keterangan}
                  onChange={(e) =>
                    setModalDraft((prev) => ({
                      ...prev,
                      keterangan: e.target.value,
                    }))
                  }
                  placeholder="Contoh: Walikota = 1, Sekda = 1, Wakil Walikota = 1; atau jumlah peserta pelatihan"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
                />
              </div>

              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-amber-900">
                    Hasil Realisasi Otomatis ({editing.satuan})
                  </div>
                  <div className="text-xs text-amber-800">
                    Target {activeYear}:{" "}
                    {
                      calculateTargetResult(
                        editing.satuan,
                        editing.targets[activeYear]
                      ).formatted
                    }
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-[#0F2958]">
                  {modalLivePreview?.formatted ?? "-"}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0F2958] hover:bg-[#173773] text-white text-xs font-semibold"
                >
                  Simpan Realisasi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function RealisasiPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto p-6 text-sm text-slate-600">
          Memuat daftar indikator realisasi...
        </div>
      }
    >
      <RealisasiContent />
    </Suspense>
  );
}
