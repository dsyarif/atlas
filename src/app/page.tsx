"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  ClipboardEdit,
  Clock,
  FileCheck2,
  FolderKanban,
  Layers,
  Settings,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useSdgs } from "@/context/SdgsContext";
import {
  BIDANG_OPTIONS,
  calculateAchievementPercent,
  calculateRealisasiResult,
  calculateTargetResult,
  compareWithTarget,
  formatPeriodLabel,
  getGoalMeta,
  getNumericSeriesValue,
  getYearFromPeriod,
  REALISASI_YEARS,
  TARGET_YEARS,
} from "@/lib/calculations";
import { GoalCode, PeriodKey, RealisasiYear } from "@/types/sdgs";

const GOAL_ORDER: GoalCode[] = ["05", "08", "16"];

export default function DashboardPage() {
  const { db, currentUser, activePeriod } = useSdgs();
  const isAdmin = currentUser?.role === "admin";
  const activeYear = getYearFromPeriod(activePeriod);

  // Comparison state: Semester-over-semester within selected year
  const [compareYear, setCompareYear] = useState<RealisasiYear>(2026);
  const [semesterBidangFilter, setSemesterBidangFilter] = useState<string>(
    currentUser?.role === "operator" ? currentUser.bidang : "ALL"
  );

  // Comparison state: Year-over-year (2025-2030)
  const [yearlyTab, setYearlyTab] = useState<"indicator" | "recap">(
    "indicator"
  );

  const activeIndicators = useMemo(
    () => db.indicators.filter((ind) => ind.isActive),
    [db.indicators]
  );

  const numericIndicators = useMemo(
    () =>
      activeIndicators.filter(
        (ind) =>
          ind.satuan === "Persen" ||
          ind.satuan === "Orang" ||
          ind.satuan === "Rupiah"
      ),
    [activeIndicators]
  );

  const [selectedYearlyIndId, setSelectedYearlyIndId] = useState<string>(
    () => numericIndicators[0]?.id ?? activeIndicators[0]?.id ?? ""
  );

  const selectedYearlyInd =
    numericIndicators.find((i) => i.id === selectedYearlyIndId) ??
    numericIndicators[0] ??
    activeIndicators[0];

  const stats = useMemo(() => {
    const totalAll = db.indicators.length;
    const totalActive = activeIndicators.length;
    const inactiveCount = totalAll - totalActive;

    let filled = 0;
    let tercapai = 0;

    for (const ind of activeIndicators) {
      const res = calculateRealisasiResult(
        ind.satuan,
        ind.realisasi[activePeriod]
      );
      if (res.isFilled) filled += 1;
      if (compareWithTarget(ind, activePeriod) === "tercapai") tercapai += 1;
    }

    const myIndicators = isAdmin
      ? activeIndicators
      : activeIndicators.filter((i) => i.bidang === currentUser?.bidang);
    const myFilled = myIndicators.filter(
      (i) =>
        calculateRealisasiResult(i.satuan, i.realisasi[activePeriod]).isFilled
    ).length;

    const perBidang = BIDANG_OPTIONS.map((bidang) => {
      const list = activeIndicators.filter((i) => i.bidang === bidang);
      const done = list.filter(
        (i) =>
          calculateRealisasiResult(i.satuan, i.realisasi[activePeriod]).isFilled
      ).length;
      return {
        name: bidang.replace("Bidang ", ""),
        fullName: bidang,
        Terisi: done,
        Belum: list.length - done,
        total: list.length,
      };
    }).filter((b) => b.total > 0);

    const perGoal = GOAL_ORDER.map((g) => {
      const list = activeIndicators.filter((i) => i.goalCode === g);
      const done = list.filter(
        (i) =>
          calculateRealisasiResult(i.satuan, i.realisasi[activePeriod]).isFilled
      ).length;
      return {
        meta: getGoalMeta(g),
        total: list.length,
        filled: done,
        pct: list.length > 0 ? Math.round((done / list.length) * 100) : 0,
      };
    });

    return {
      totalAll,
      totalActive,
      inactiveCount,
      filled,
      pct: totalActive > 0 ? Math.round((filled / totalActive) * 100) : 0,
      tercapai,
      myTotal: myIndicators.length,
      myFilled,
      perBidang,
      perGoal,
    };
  }, [
    db.indicators.length,
    activeIndicators,
    activePeriod,
    isAdmin,
    currentUser?.bidang,
  ]);

  // Semester 1 vs Semester 2 comparison rows for compareYear
  const semesterComparisonRows = useMemo(() => {
    const s1Key = `${compareYear}-S1` as PeriodKey;
    const s2Key = `${compareYear}-S2` as PeriodKey;
    const list =
      semesterBidangFilter === "ALL"
        ? activeIndicators
        : activeIndicators.filter((i) => i.bidang === semesterBidangFilter);

    return list.map((ind) => {
      const targetCalc = calculateTargetResult(
        ind.satuan,
        ind.targets[String(compareYear)]
      );
      const s1Ach = calculateAchievementPercent(ind, s1Key);
      const s2Ach = calculateAchievementPercent(ind, s2Key);
      return {
        ind,
        targetFormatted: targetCalc.formatted,
        s1: s1Ach,
        s2: s2Ach,
        s1ChartPct: s1Ach.pct !== null ? Math.min(s1Ach.pct, 150) : 0,
        s2ChartPct: s2Ach.pct !== null ? Math.min(s2Ach.pct, 150) : 0,
      };
    });
  }, [activeIndicators, compareYear, semesterBidangFilter]);

  const semesterChartData = useMemo(() => {
    return semesterComparisonRows.map((row) => ({
      kode: row.ind.kode,
      "Capaian S1 (%)": row.s1.pct ?? 0,
      "Capaian S2 (%)": row.s2.pct ?? 0,
    }));
  }, [semesterComparisonRows]);

  // Year-over-Year series for selected indicator (2025-2030)
  const yearlyIndicatorSeries = useMemo(() => {
    if (!selectedYearlyInd) return [];
    return TARGET_YEARS.map((yr) => {
      const yrStr = String(yr);
      const tCalc = calculateTargetResult(
        selectedYearlyInd.satuan,
        selectedYearlyInd.targets[yrStr]
      );
      const s1Key = `${yr}-S1` as PeriodKey;
      const s2Key = `${yr}-S2` as PeriodKey;
      const s1Calc =
        yr >= 2026
          ? calculateRealisasiResult(
              selectedYearlyInd.satuan,
              selectedYearlyInd.realisasi[s1Key]
            )
          : { raw: null, formatted: "-", isFilled: false };
      const s2Calc =
        yr >= 2026
          ? calculateRealisasiResult(
              selectedYearlyInd.satuan,
              selectedYearlyInd.realisasi[s2Key]
            )
          : { raw: null, formatted: "-", isFilled: false };

      const s1Ach =
        yr >= 2026
          ? calculateAchievementPercent(selectedYearlyInd, s1Key)
          : null;
      const s2Ach =
        yr >= 2026
          ? calculateAchievementPercent(selectedYearlyInd, s2Key)
          : null;

      return {
        year: yrStr,
        Target: getNumericSeriesValue(selectedYearlyInd.satuan, tCalc.raw),
        "Realisasi S1": getNumericSeriesValue(
          selectedYearlyInd.satuan,
          s1Calc.raw
        ),
        "Realisasi S2": getNumericSeriesValue(
          selectedYearlyInd.satuan,
          s2Calc.raw
        ),
        targetFormatted: tCalc.formatted,
        s1Formatted: s1Calc.formatted,
        s2Formatted: s2Calc.formatted,
        s1Pct: s1Ach?.pct ?? null,
        s2Pct: s2Ach?.pct ?? null,
      };
    });
  }, [selectedYearlyInd]);

  // Cross-year summary (2026-2030)
  const crossYearRecap = useMemo(() => {
    return REALISASI_YEARS.map((yr) => {
      const s1Key = `${yr}-S1` as PeriodKey;
      const s2Key = `${yr}-S2` as PeriodKey;
      let filledS1 = 0;
      let filledS2 = 0;
      let achievedS1 = 0;
      let achievedS2 = 0;

      for (const ind of activeIndicators) {
        if (calculateRealisasiResult(ind.satuan, ind.realisasi[s1Key]).isFilled) {
          filledS1 += 1;
        }
        if (calculateRealisasiResult(ind.satuan, ind.realisasi[s2Key]).isFilled) {
          filledS2 += 1;
        }
        if (compareWithTarget(ind, s1Key) === "tercapai") achievedS1 += 1;
        if (compareWithTarget(ind, s2Key) === "tercapai") achievedS2 += 1;
      }

      return {
        tahun: String(yr),
        "Terisi S1": filledS1,
        "Terisi S2": filledS2,
        "Tercapai Target S1": achievedS1,
        "Tercapai Target S2": achievedS2,
      };
    });
  }, [activeIndicators]);

  const openPeriodsText =
    db.settings.activeInputPeriods.length > 0
      ? db.settings.activeInputPeriods.map(formatPeriodLabel).join(", ")
      : "Belum ada periode dibuka";

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header & Active Period Focus */}
      <section className="bg-[#0F2958] rounded-2xl p-6 md:p-7 text-white shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="space-y-2">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Ringkasan Kinerja {formatPeriodLabel(activePeriod)}
          </h1>
          <p className="text-slate-200 text-sm max-w-2xl">
            Masuk sebagai <strong>{currentUser?.displayName}</strong>. Periode
            penginputan yang aktif saat ini:{" "}
            <strong className="text-amber-300">{openPeriodsText}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link
            href="/realisasi"
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white text-[#0F2958] font-semibold text-sm hover:bg-slate-100 transition"
          >
            <ClipboardEdit className="w-4 h-4" aria-hidden="true" />
            <span>Isi Realisasi</span>
          </Link>

          {isAdmin && (
            <>
              <Link
                href="/eviden"
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FCD269] text-slate-900 font-bold text-sm hover:bg-amber-300 transition"
              >
                <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                <span>Cetak Eviden</span>
              </Link>
              <Link
                href="/pengaturan#kontrol-periode"
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-white/30 bg-white/10 text-white font-semibold text-sm hover:bg-white/20 transition"
              >
                <Settings className="w-4 h-4" aria-hidden="true" />
                <span>Kelola Periode</span>
              </Link>
            </>
          )}
        </div>
      </section>

      {/* Operational KPI Row */}
      <section
        aria-label="Indikator Kinerja Utama"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">
              Indikator Aktif
            </span>
            <Layers className="w-4 h-4 text-slate-600" aria-hidden="true" />
          </div>
          <div className="mt-2.5 text-3xl font-bold text-slate-900">
            {stats.totalActive}
            <span className="text-sm font-medium text-slate-600 ml-1.5">
              / {stats.totalAll} total
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            {stats.inactiveCount > 0
              ? `${stats.inactiveCount} indikator berstatus nonaktif`
              : "Seluruh indikator berstatus aktif"}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">
              Kelengkapan ({formatPeriodLabel(activePeriod)})
            </span>
            <CheckCircle2
              className="w-4 h-4 text-emerald-700"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">
              {stats.filled}/{stats.totalActive}
            </span>
            <span className="text-xs font-bold text-emerald-800">
              {stats.pct}%
            </span>
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-emerald-700 rounded-full"
              style={{ width: `${stats.pct}%` }}
            />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">
              Mencapai Target {activeYear}
            </span>
            <TrendingUp className="w-4 h-4 text-[#0F2958]" aria-hidden="true" />
          </div>
          <div className="mt-2.5 text-3xl font-bold text-slate-900">
            {stats.tercapai}
            <span className="text-sm font-medium text-slate-600 ml-1.5">
              indikator
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Memenuhi target tahun {activeYear} pada periode terpilih
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">
              {isAdmin ? "Periode Input Terbuka" : `Tugas ${currentUser?.bidang}`}
            </span>
            <CalendarCheck
              className="w-4 h-4 text-amber-700"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2.5 text-3xl font-bold text-slate-900">
            {isAdmin
              ? db.settings.activeInputPeriods.length
              : `${stats.myFilled}/${stats.myTotal}`}
          </div>
          <p className="text-xs text-slate-600 mt-1 truncate">
            {isAdmin ? openPeriodsText : "Indikator aktif bidang Anda"}
          </p>
        </div>
      </section>

      {/* SECTION A: Perbandingan Antar Semester dalam Tahun Terpilih + Capaian dari Target */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Perbandingan Antar Semester Tahun {compareYear} dan Capaian dari
              Target
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Membandingkan realisasi Semester 1 vs Semester 2 beserta
              persentase capaian terhadap target tahun {compareYear}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div>
              <select
                id="dash-compare-year"
                aria-label="Pilih Tahun Perbandingan Semester"
                value={compareYear}
                onChange={(e) =>
                  setCompareYear(Number(e.target.value) as RealisasiYear)
                }
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-900"
              >
                {REALISASI_YEARS.map((yr) => (
                  <option key={yr} value={yr}>
                    Tahun {yr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <select
                id="dash-compare-bidang"
                aria-label="Filter Bidang"
                value={semesterBidangFilter}
                onChange={(e) => setSemesterBidangFilter(e.target.value)}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-900"
              >
                <option value="ALL">Semua Bidang</option>
                {BIDANG_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Chart: % Capaian S1 vs S2 */}
        <div className="border border-slate-200 rounded-xl p-4 bg-[#F6F7F9]">
          <div className="text-xs font-bold text-slate-800 mb-3">
            Persentase Capaian dari Target ({compareYear}): Semester 1 vs
            Semester 2
          </div>
          {semesterChartData.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-600">
              Tidak ada indikator aktif pada filter bidang yang dipilih.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={semesterChartData}
                  margin={{ top: 10, right: 12, left: -12, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" />
                  <XAxis
                    dataKey="kode"
                    tick={{ fontSize: 11, fill: "#334155" }}
                  />
                  <YAxis
                    unit="%"
                    tick={{ fontSize: 11, fill: "#334155" }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "10px",
                      borderColor: "#CBD5E1",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <ReferenceLine
                    y={100}
                    stroke="#065F46"
                    strokeDasharray="4 4"
                    label={{
                      value: "Target 100%",
                      position: "insideTopRight",
                      fill: "#065F46",
                      fontSize: 11,
                    }}
                  />
                  <Bar
                    dataKey="Capaian S1 (%)"
                    fill="#0F2958"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Capaian S2 (%)"
                    fill="#C27803"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Sticky Scrollable Table: Semester 1 vs Semester 2 */}
        <div className="relative max-h-[420px] overflow-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 z-10 bg-[#0F2958] text-white">
              <tr>
                <th className="px-4 py-3 font-semibold">Kode</th>
                <th className="px-4 py-3 font-semibold min-w-[220px]">
                  Indikator
                </th>
                <th className="px-4 py-3 font-semibold">Bidang</th>
                <th className="px-4 py-3 font-semibold">
                  Target {compareYear}
                </th>
                <th className="px-4 py-3 font-semibold">Semester 1</th>
                <th className="px-4 py-3 font-semibold">Semester 2</th>
                <th className="px-4 py-3 font-semibold">
                  Capaian dari Target (S1 / S2)
                </th>
                <th className="px-4 py-3 font-semibold">Status Terakhir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {semesterComparisonRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-slate-600"
                  >
                    Tidak ada indikator aktif untuk ditampilkan pada filter ini.
                  </td>
                </tr>
              ) : (
                semesterComparisonRows.map(({ ind, targetFormatted, s1, s2 }) => {
                  const latestStatus =
                    s2.status !== "belum" ? s2.status : s1.status;
                  return (
                    <tr key={ind.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-bold text-[#0F2958] whitespace-nowrap">
                        {ind.kode}
                      </td>
                      <td className="px-4 py-3 text-slate-900 font-medium">
                        {ind.indikatorKota}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                        {ind.bidang}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-semibold text-slate-700">
                        {targetFormatted}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-bold text-[#0F2958]">
                        {s1.realFormatted}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-bold text-[#92400E]">
                        {s2.realFormatted}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-semibold text-slate-800">
                        <span>{s1.pct !== null ? `${s1.pct}%` : "-"}</span>
                        <span className="mx-1.5 text-slate-400">/</span>
                        <span>{s2.pct !== null ? `${s2.pct}%` : "-"}</span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={latestStatus} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION B: Perbandingan Antar Tahun (2025-2030) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Perbandingan Antar Tahun (2025-2030)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Pantau perkembangan target tahunan terhadap realisasi Semester 1
              dan Semester 2 lintas tahun.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Mode Perbandingan Antar Tahun"
            className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200"
          >
            <button
              type="button"
              role="tab"
              aria-selected={yearlyTab === "indicator"}
              onClick={() => setYearlyTab("indicator")}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                yearlyTab === "indicator"
                  ? "bg-[#0F2958] text-white"
                  : "text-slate-700 hover:bg-white"
              }`}
            >
              Tren per Indikator
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={yearlyTab === "recap"}
              onClick={() => setYearlyTab("recap")}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                yearlyTab === "recap"
                  ? "bg-[#0F2958] text-white"
                  : "text-slate-700 hover:bg-white"
              }`}
            >
              Rekap Lintas Tahun
            </button>
          </div>
        </div>

        {yearlyTab === "indicator" ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label
                htmlFor="dash-yearly-indicator"
                className="text-xs font-semibold text-slate-700 shrink-0"
              >
                Pilih Indikator:
              </label>
              <select
                id="dash-yearly-indicator"
                value={selectedYearlyInd?.id ?? ""}
                onChange={(e) => setSelectedYearlyIndId(e.target.value)}
                className="min-h-[42px] w-full max-w-2xl px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900"
              >
                {numericIndicators.map((ind) => (
                  <option key={ind.id} value={ind.id}>
                    {ind.kode} : {ind.indikatorKota} ({ind.satuan})
                  </option>
                ))}
              </select>
            </div>

            {selectedYearlyInd && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 border border-slate-200 rounded-xl p-4 bg-[#F6F7F9]">
                  <div className="text-xs font-bold text-slate-800 mb-3">
                    Target vs Realisasi ({selectedYearlyInd.kode},{" "}
                    {selectedYearlyInd.satuan}) Tahun 2025-2030
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={yearlyIndicatorSeries}
                        margin={{ top: 10, right: 12, left: -10, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" />
                        <XAxis
                          dataKey="year"
                          tick={{ fontSize: 12, fill: "#334155" }}
                        />
                        <YAxis tick={{ fontSize: 11, fill: "#334155" }} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: "10px",
                            borderColor: "#CBD5E1",
                            fontSize: "12px",
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: "12px" }} />
                        <Bar
                          dataKey="Target"
                          fill="#64748B"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="Realisasi S1"
                          fill="#0F2958"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="Realisasi S2"
                          fill="#C27803"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 relative max-h-[320px] overflow-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 z-10 bg-[#0F2958] text-white">
                      <tr>
                        <th className="px-3 py-2.5 font-semibold">Tahun</th>
                        <th className="px-3 py-2.5 font-semibold">Target</th>
                        <th className="px-3 py-2.5 font-semibold">S1</th>
                        <th className="px-3 py-2.5 font-semibold">S2</th>
                        <th className="px-3 py-2.5 font-semibold">% Target</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {yearlyIndicatorSeries.map((row) => (
                        <tr key={row.year} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5 font-bold text-slate-900">
                            {row.year}
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-slate-700">
                            {row.targetFormatted}
                          </td>
                          <td className="px-3 py-2.5 font-bold text-[#0F2958]">
                            {row.s1Formatted}
                          </td>
                          <td className="px-3 py-2.5 font-bold text-[#92400E]">
                            {row.s2Formatted}
                          </td>
                          <td className="px-3 py-2.5 text-slate-700">
                            {row.s2Pct !== null
                              ? `${row.s2Pct}% (S2)`
                              : row.s1Pct !== null
                              ? `${row.s1Pct}% (S1)`
                              : "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="border border-slate-200 rounded-xl p-4 bg-[#F6F7F9]">
            <div className="text-xs font-bold text-slate-800 mb-3">
              Jumlah Indikator Aktif yang Terisi dan Mencapai Target per Tahun
              (2026-2030)
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={crossYearRecap}
                  margin={{ top: 10, right: 12, left: -12, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" />
                  <XAxis
                    dataKey="tahun"
                    tick={{ fontSize: 12, fill: "#334155" }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: "#334155" }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "10px",
                      borderColor: "#CBD5E1",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar
                    dataKey="Terisi S1"
                    fill="#0F2958"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Tercapai Target S1"
                    fill="#065F46"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Terisi S2"
                    fill="#C27803"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Tercapai Target S2"
                    fill="#0369A1"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </section>

      {/* SECTION C: Kelengkapan per Bidang & Progres Goal */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Kelengkapan Indikator Aktif per Bidang Pengampu
              </h2>
              <p className="text-xs text-slate-600">
                Periode {formatPeriodLabel(activePeriod)}
              </p>
            </div>
            <FolderKanban
              className="w-5 h-5 text-slate-600"
              aria-hidden="true"
            />
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.perBidang}
                margin={{ top: 10, right: 12, left: -16, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: "#334155" }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: "#334155" }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    borderColor: "#CBD5E1",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="Terisi" stackId="a" fill="#0F2958" />
                <Bar
                  dataKey="Belum"
                  stackId="a"
                  fill="#CBD5E1"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Progres per Tujuan SDG&apos;s
            </h2>
            <p className="text-xs text-slate-600">
              Pilih tujuan untuk memfilter daftar pada halaman Input Realisasi
            </p>
          </div>

          <div className="space-y-3">
            {stats.perGoal.map(({ meta, total, filled, pct }) => (
              <Link
                key={meta.code}
                href={`/realisasi?goal=${meta.code}`}
                className="block p-4 rounded-xl border border-slate-200 hover:border-slate-400 hover:bg-slate-50 transition"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: meta.color }}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-bold text-slate-900 truncate">
                      {meta.short}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-slate-800 shrink-0">
                    {filled}/{total} ({pct}%)
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full mt-2.5 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: meta.color,
                    }}
                  />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function StatusBadge({
  status,
}: {
  status: "tercapai" | "proses" | "belum" | "na";
}) {
  if (status === "tercapai") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Tercapai</span>
      </span>
    );
  }
  if (status === "proses") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Belum Target</span>
      </span>
    );
  }
  if (status === "na") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
        <span>Terisi</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Belum Diisi</span>
    </span>
  );
}
