"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Ban,
  CheckCircle2,
  Database,
  Edit3,
  Lock,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useSdgs } from "@/context/SdgsContext";
import {
  BIDANG_OPTIONS,
  calculateTargetResult,
  getGoalMeta,
  TARGET_YEARS,
} from "@/lib/calculations";
import {
  BidangType,
  GoalCode,
  Indicator,
  SatuanType,
  TargetValue,
} from "@/types/sdgs";

const GOAL_NAMES: Record<GoalCode, string> = {
  "05": "Mencapai Kesetaraan Gender Dan Memberdayakan Kaum Perempuan",
  "08": "Meningkatkan Pertumbuhan Ekonomi Yg Inklusif Dan Berkelanjutan, Kesempatan Kerja Yg Produktif & Pekerjaan Yg Layak Untuk Semua",
  "16": "Perdamaian, Keadilan Dan Kelembagaan Yang Kokoh",
};

export default function TargetMasterPage() {
  const {
    db,
    currentUser,
    addIndicator,
    updateIndicator,
    updateTarget,
    toggleIndicatorActive,
    deleteIndicator,
  } = useSdgs();

  const isAdmin = currentUser?.role === "admin";
  const [search, setSearch] = useState("");
  const [goalFilter, setGoalFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");

  // Edit / Create Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingInd, setEditingInd] = useState<Indicator | null>(null);

  // Metadata fields
  const [kode, setKode] = useState("");
  const [goalCode, setGoalCode] = useState<GoalCode>("08");
  const [indikatorKota, setIndikatorKota] = useState("");
  const [definisiOperasional, setDefinisiOperasional] = useState("");
  const [sumberData, setSumberData] = useState("BKPSDM");
  const [satuan, setSatuan] = useState<SatuanType>("Persen");
  const [bidang, setBidang] = useState<BidangType>("Bidang PIP");
  const [isActive, setIsActive] = useState(true);
  const [inactiveReason, setInactiveReason] = useState("");
  const [defPembilang, setDefPembilang] = useState("");
  const [defPenyebut, setDefPenyebut] = useState("");

  // Targets 2025-2030 state
  const [targetsDraft, setTargetsDraft] = useState<Record<string, TargetValue>>(
    {}
  );

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  const filtered = useMemo(() => {
    return db.indicators.filter((ind) => {
      if (goalFilter !== "ALL" && ind.goalCode !== goalFilter) return false;
      if (statusFilter === "active" && !ind.isActive) return false;
      if (statusFilter === "inactive" && ind.isActive) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay =
          `${ind.kode} ${ind.indikatorKota} ${ind.bidang}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [db.indicators, goalFilter, statusFilter, search]);

  const openCreate = () => {
    setEditingInd(null);
    setKode("");
    setGoalCode("08");
    setIndikatorKota("");
    setDefinisiOperasional("");
    setSumberData("BKPSDM");
    setSatuan("Persen");
    setBidang("Bidang PIP");
    setIsActive(true);
    setInactiveReason("");
    setDefPembilang("");
    setDefPenyebut("");
    const emptyTargets: Record<string, TargetValue> = {};
    TARGET_YEARS.forEach((y) => {
      emptyTargets[String(y)] = {
        pembilang: 0,
        penyebut: 0,
        qualitative: "Ada",
      };
    });
    setTargetsDraft(emptyTargets);
    setModalOpen(true);
  };

  const openEdit = (ind: Indicator) => {
    setEditingInd(ind);
    setKode(ind.kode);
    setGoalCode(ind.goalCode);
    setIndikatorKota(ind.indikatorKota);
    setDefinisiOperasional(ind.definisiOperasional);
    setSumberData(ind.sumberData);
    setSatuan(ind.satuan);
    setBidang(ind.bidang);
    setIsActive(ind.isActive);
    setInactiveReason(ind.inactiveReason ?? "");
    setDefPembilang(ind.defPembilang ?? "");
    setDefPenyebut(ind.defPenyebut ?? "");
    setTargetsDraft(JSON.parse(JSON.stringify(ind.targets)));
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const isQual = satuan === "Ada/Tidak Ada";

    if (editingInd) {
      updateIndicator(editingInd.id, {
        kode: kode.trim(),
        goalCode,
        goalName: GOAL_NAMES[goalCode],
        indikatorKota: indikatorKota.trim(),
        definisiOperasional: definisiOperasional.trim(),
        sumberData: sumberData.trim(),
        satuan,
        bidang,
        isActive,
        inactiveReason: isActive ? "" : inactiveReason.trim(),
        defPembilang: isQual ? null : defPembilang.trim(),
        defPenyebut: isQual ? null : defPenyebut.trim(),
      });
      TARGET_YEARS.forEach((y) => {
        const tv = targetsDraft[String(y)];
        if (tv) {
          updateTarget(editingInd.id, String(y), tv);
        }
      });
    } else {
      addIndicator({
        kode: kode.trim(),
        goalCode,
        goalName: GOAL_NAMES[goalCode],
        indikatorKota: indikatorKota.trim(),
        scopeTag: "-- Global --",
        definisiOperasional: definisiOperasional.trim(),
        sumberData: sumberData.trim(),
        tipeCapaian: "Semakin Tinggi Semakin Baik",
        satuan,
        bidang,
        isActive,
        inactiveReason: isActive ? "" : inactiveReason.trim(),
        defPembilang: isQual ? null : defPembilang.trim(),
        defPenyebut: isQual ? null : defPenyebut.trim(),
        baseline2024: {
          target2024: null,
          capaian2024: null,
          pembilang2024: null,
          penyebut2024: null,
          koreksiPembilang2024: null,
          koreksiPenyebut2024: null,
        },
        targets: targetsDraft,
        realisasi: {},
      });
    }
    setModalOpen(false);
  };

  const handleQuickToggleActive = (ind: Indicator) => {
    if (!isAdmin) return;
    if (ind.isActive) {
      const reason = window.prompt(
        `Nonaktifkan indikator ${ind.kode}? Masukkan alasan singkat (opsional, mis. Sudah tidak relevan):`,
        ind.inactiveReason || "Sudah tidak relevan"
      );
      if (reason === null) return;
      toggleIndicatorActive(ind.id, false, reason);
    } else {
      toggleIndicatorActive(ind.id, true, "");
    }
  };

  const handleDelete = (ind: Indicator) => {
    if (!isAdmin) return;
    if (
      window.confirm(
        `Hapus indikator ${ind.kode} (${ind.indikatorKota})? Tindakan ini tidak dapat dibatalkan.`
      )
    ) {
      deleteIndicator(ind.id);
    }
  };

  const updateYearField = (
    year: string,
    field: "pembilang" | "penyebut" | "qualitative",
    val: string
  ) => {
    setTargetsDraft((prev) => {
      const cur = prev[year] ?? {
        pembilang: 0,
        penyebut: 0,
        qualitative: null,
      };
      if (field === "qualitative") {
        return {
          ...prev,
          [year]: {
            ...cur,
            pembilang: null,
            penyebut: null,
            qualitative: val as "Ada" | "Tidak Ada",
          },
        };
      }
      const num = val.trim() === "" ? null : Number(val);
      return {
        ...prev,
        [year]: {
          ...cur,
          [field]: Number.isFinite(num) ? num : null,
        },
      };
    });
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Master Indikator &amp; Target 2024-2030
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Daftar indikator beserta matriks target tahunan dan status
            aktif/relevansi penginputan.
          </p>
        </div>

        {isAdmin ? (
          <button
            type="button"
            onClick={openCreate}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F2958] hover:bg-[#173773] text-white text-xs font-semibold transition self-start"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Tambah Indikator Baru</span>
          </button>
        ) : (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mode Baca: perubahan Master dan Target khusus Admin Renval</span>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            id="target-search"
            aria-label="Cari kode, nama indikator, atau bidang"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode, nama indikator, atau bidang..."
            className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-900"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div>
            <select
              id="target-status-filter"
              aria-label="Filter Status Aktif"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | "active" | "inactive")
              }
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-900"
            >
              <option value="all">Semua Status</option>
              <option value="active">Aktif Saja</option>
              <option value="inactive">Nonaktif Saja</option>
            </select>
          </div>

          {["ALL", "05", "08", "16"].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGoalFilter(g)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                goalFilter === g
                  ? "bg-[#0F2958] text-white border-[#0F2958]"
                  : "bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100"
              }`}
            >
              {g === "ALL" ? "Semua Goal" : `Goal ${g}`}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Matrix Table with Sticky Header */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="relative max-h-[68vh] overflow-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 z-10 bg-[#0F2958] text-white uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3.5 font-semibold">No</th>
                <th className="px-4 py-3.5 font-semibold">Kode</th>
                <th className="px-4 py-3.5 font-semibold min-w-[240px]">
                  Indikator Kota
                </th>
                <th className="px-4 py-3.5 font-semibold">Status</th>
                <th className="px-4 py-3.5 font-semibold">Bidang</th>
                <th className="px-4 py-3.5 font-semibold">Satuan</th>
                <th className="px-4 py-3.5 font-semibold">Cap. 2024</th>
                {TARGET_YEARS.map((y) => (
                  <th key={y} className="px-3 py-3.5 text-center font-semibold">
                    {y}
                  </th>
                ))}
                {isAdmin && (
                  <th className="px-4 py-3.5 text-right font-semibold">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={isAdmin ? 14 : 13}
                    className="px-4 py-10 text-center text-slate-600"
                  >
                    Tidak ada indikator yang cocok dengan filter yang dipilih.
                  </td>
                </tr>
              ) : (
                filtered.map((ind) => {
                  const gm = getGoalMeta(ind.goalCode);
                  return (
                    <tr
                      key={ind.id}
                      className={
                        ind.isActive
                          ? "bg-white hover:bg-slate-50"
                          : "bg-slate-50 text-slate-600"
                      }
                    >
                      <td className="px-4 py-3 font-medium text-slate-600">
                        {ind.no}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-[#0F2958] whitespace-nowrap">
                        <div>{ind.kode}</div>
                        <div className="mt-1 flex items-center gap-1">
                          <span
                            className="inline-block w-2 h-2 rounded-full"
                            style={{ backgroundColor: gm.color }}
                            aria-hidden="true"
                          />
                          <span className="text-[10px] font-sans font-normal text-slate-600">
                            SDG {ind.goalCode}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-900 font-medium">
                        <div>{ind.indikatorKota}</div>
                        {!ind.isActive && ind.inactiveReason && (
                          <div className="text-[11px] text-rose-800 mt-0.5">
                            Alasan: {ind.inactiveReason}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {isAdmin ? (
                          <button
                            type="button"
                            onClick={() => handleQuickToggleActive(ind)}
                            title="Klik untuk ubah status aktif/nonaktif"
                            className={`min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition ${
                              ind.isActive
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                                : "bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100"
                            }`}
                          >
                            {ind.isActive ? (
                              <>
                                <CheckCircle2
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                                <span>Aktif</span>
                              </>
                            ) : (
                              <>
                                <Ban
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                                <span>Nonaktif</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                              ind.isActive
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                : "bg-rose-50 text-rose-800 border-rose-200"
                            }`}
                          >
                            {ind.isActive ? "Aktif" : "Nonaktif"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-medium">
                          {ind.bidang}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                        {ind.satuan}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-semibold text-slate-700">
                        {ind.baseline2024.capaian2024 ?? "-"}
                      </td>
                      {TARGET_YEARS.map((y) => {
                        const calc = calculateTargetResult(
                          ind.satuan,
                          ind.targets[String(y)]
                        );
                        return (
                          <td
                            key={y}
                            className="px-3 py-3 text-center whitespace-nowrap font-semibold text-slate-900"
                          >
                            {calc.formatted}
                          </td>
                        );
                      })}
                      {isAdmin && (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEdit(ind)}
                              aria-label={`Edit indikator ${ind.kode}`}
                              title="Edit Indikator & Target"
                              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(ind)}
                              aria-label={`Hapus indikator ${ind.kode}`}
                              title="Hapus Indikator"
                              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50"
                            >
                              <Trash2
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && isAdmin && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-target-title"
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#0F2958] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Database className="w-5 h-5 text-amber-300" aria-hidden="true" />
                <h2 id="modal-target-title" className="text-base font-bold">
                  {editingInd
                    ? `Edit Indikator ${editingInd.kode}`
                    : "Tambah Indikator Baru"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup dialog"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-white/15"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="p-6 overflow-y-auto space-y-5"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="tm-kode"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    Kode Indikator
                  </label>
                  <input
                    id="tm-kode"
                    type="text"
                    required
                    value={kode}
                    onChange={(e) => setKode(e.target.value)}
                    placeholder="mis. 5.A.1"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="tm-goal"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    Goal SDG&apos;s
                  </label>
                  <select
                    id="tm-goal"
                    value={goalCode}
                    onChange={(e) => setGoalCode(e.target.value as GoalCode)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white text-slate-900"
                  >
                    <option value="05">05. Kesetaraan Gender</option>
                    <option value="08">08. Pekerjaan Layak</option>
                    <option value="16">16. Kelembagaan Kokoh</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="tm-bidang"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    Bidang Pengampu
                  </label>
                  <select
                    id="tm-bidang"
                    value={bidang}
                    onChange={(e) => setBidang(e.target.value as BidangType)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white text-slate-900"
                  >
                    {BIDANG_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label
                    htmlFor="tm-nama"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    Nama Indikator Kota
                  </label>
                  <input
                    id="tm-nama"
                    type="text"
                    required
                    value={indikatorKota}
                    onChange={(e) => setIndikatorKota(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="tm-satuan"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    Satuan / Rumus
                  </label>
                  <select
                    id="tm-satuan"
                    value={satuan}
                    onChange={(e) => setSatuan(e.target.value as SatuanType)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white text-slate-900"
                  >
                    <option value="Persen">Persen (P / Q x 100%)</option>
                    <option value="Orang">Orang (P + Q)</option>
                    <option value="Rupiah">Rupiah (P / Q)</option>
                    <option value="Rasio">Rasio (P : Q)</option>
                    <option value="Ada/Tidak Ada">Ada/Tidak Ada</option>
                  </select>
                </div>
              </div>

              {/* Active / Inactive Switch */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <label
                  htmlFor="tm-is-active"
                  className="inline-flex items-center gap-2.5 text-xs font-bold text-slate-900"
                >
                  <input
                    id="tm-is-active"
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="rounded text-[#0F2958]"
                  />
                  <span>
                    Indikator Aktif (relevan dan dapat diinput oleh operator)
                  </span>
                </label>

                {!isActive && (
                  <div>
                    <label
                      htmlFor="tm-inactive-reason"
                      className="block text-xs font-semibold text-rose-800 mb-1"
                    >
                      Keterangan / Alasan Nonaktif
                    </label>
                    <input
                      id="tm-inactive-reason"
                      type="text"
                      value={inactiveReason}
                      onChange={(e) => setInactiveReason(e.target.value)}
                      placeholder="Contoh: Indikator sudah tidak relevan atau digabung pada tahun berjalan"
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-rose-300 bg-white text-xs text-slate-900"
                    />
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="tm-definisi"
                  className="block text-xs font-bold text-slate-800 mb-1"
                >
                  Definisi Operasional
                </label>
                <textarea
                  id="tm-definisi"
                  rows={2}
                  required
                  value={definisiOperasional}
                  onChange={(e) => setDefinisiOperasional(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
                />
              </div>

              {satuan !== "Ada/Tidak Ada" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="tm-def-p"
                      className="block text-xs font-bold text-slate-800 mb-1"
                    >
                      Definisi Pembilang
                    </label>
                    <input
                      id="tm-def-p"
                      type="text"
                      value={defPembilang}
                      onChange={(e) => setDefPembilang(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="tm-def-q"
                      className="block text-xs font-bold text-slate-800 mb-1"
                    >
                      Definisi Penyebut
                    </label>
                    <input
                      id="tm-def-q"
                      type="text"
                      value={defPenyebut}
                      onChange={(e) => setDefPenyebut(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
                    />
                  </div>
                </div>
              )}

              {/* Target Tahunan 2025-2030 */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-800">
                  Target Tahunan (2025-2030)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                  {TARGET_YEARS.map((yr) => {
                    const yKey = String(yr);
                    const tv = targetsDraft[yKey] ?? {
                      pembilang: 0,
                      penyebut: 0,
                      qualitative: "Ada",
                    };
                    const preview = calculateTargetResult(satuan, tv);
                    return (
                      <div
                        key={yr}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                      >
                        <div className="text-xs font-bold text-[#0F2958] flex items-center justify-between">
                          <span>{yr}</span>
                          <span className="text-[10px] text-slate-600">
                            {preview.formatted}
                          </span>
                        </div>
                        {satuan === "Ada/Tidak Ada" ? (
                          <select
                            aria-label={`Target ${yr}`}
                            value={tv.qualitative ?? "Ada"}
                            onChange={(e) =>
                              updateYearField(
                                yKey,
                                "qualitative",
                                e.target.value
                              )
                            }
                            className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white text-slate-900"
                          >
                            <option value="Ada">Ada</option>
                            <option value="Tidak Ada">Tidak Ada</option>
                          </select>
                        ) : (
                          <>
                            <input
                              type="number"
                              step="any"
                              aria-label={`Pembilang target ${yr}`}
                              placeholder="P"
                              value={tv.pembilang ?? ""}
                              onChange={(e) =>
                                updateYearField(
                                  yKey,
                                  "pembilang",
                                  e.target.value
                                )
                              }
                              className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white text-slate-900"
                            />
                            <input
                              type="number"
                              step="any"
                              aria-label={`Penyebut target ${yr}`}
                              placeholder="Q"
                              value={tv.penyebut ?? ""}
                              onChange={(e) =>
                                updateYearField(
                                  yKey,
                                  "penyebut",
                                  e.target.value
                                )
                              }
                              className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white text-slate-900"
                            />
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0F2958] hover:bg-[#173773] text-white text-xs font-semibold"
                >
                  Simpan Indikator
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
