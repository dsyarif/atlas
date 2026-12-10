"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FileDown, FileText, Layers, Printer } from "lucide-react";
import { useSdgs } from "@/context/SdgsContext";
import { EvidenSheet } from "@/components/EvidenSheet";
import {
  BIDANG_OPTIONS,
  calculateRealisasiResult,
  formatPeriodLabel,
  PERIOD_OPTIONS,
} from "@/lib/calculations";
import {
  generateBundledEvidenDocx,
  generateSingleEvidenDocx,
} from "@/lib/docx-generator";
import { PeriodKey, SignatureAlign, TteMode } from "@/types/sdgs";

function EvidenContent() {
  const searchParams = useSearchParams();
  const initialKode = searchParams.get("kode");

  const { db, activePeriod, setActivePeriod, notify } = useSdgs();

  const initialIndicator =
    db.indicators.find((i) => i.kode === initialKode) ?? db.indicators[0];

  const [mode, setMode] = useState<"single" | "bundle">("single");
  const [selectedId, setSelectedId] = useState<string>(
    initialIndicator?.id ?? ""
  );
  const [bundleBidang, setBundleBidang] = useState<string>("ALL");
  const [onlyActiveInBundle, setOnlyActiveInBundle] = useState<boolean>(true);
  const [selectedBundleIds, setSelectedBundleIds] = useState<string[]>(() =>
    db.indicators.filter((i) => i.isActive).map((i) => i.id)
  );
  const [tteMode, setTteMode] = useState<TteMode>(db.settings.tteMode);
  const [signatureAlign, setSignatureAlign] = useState<SignatureAlign>(
    db.settings.signatureAlign ?? "right-center"
  );
  const [tanggalSurat, setTanggalSurat] = useState<string>(
    db.settings.tanggalSurat
  );
  const [downloading, setDownloading] = useState(false);

  const selectedIndicator =
    db.indicators.find((i) => i.id === selectedId) ?? db.indicators[0];

  const filteredBundlePool = useMemo(() => {
    return db.indicators.filter((i) => {
      if (onlyActiveInBundle && !i.isActive) return false;
      if (bundleBidang !== "ALL" && i.bidang !== bundleBidang) return false;
      return true;
    });
  }, [db.indicators, bundleBidang, onlyActiveInBundle]);

  const effectiveBundleIndicators = useMemo(() => {
    const selectedSet = new Set(selectedBundleIds);
    return filteredBundlePool.filter((i) => selectedSet.has(i.id));
  }, [filteredBundlePool, selectedBundleIds]);

  const activeList =
    mode === "single"
      ? selectedIndicator
        ? [selectedIndicator]
        : []
      : effectiveBundleIndicators;

  const toggleBundleItem = (id: string) => {
    setSelectedBundleIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAllPool = () => {
    const poolIds = filteredBundlePool.map((i) => i.id);
    setSelectedBundleIds((prev) => Array.from(new Set([...prev, ...poolIds])));
  };

  const selectFilledPool = () => {
    const filledIds = filteredBundlePool
      .filter(
        (i) =>
          calculateRealisasiResult(i.satuan, i.realisasi[activePeriod]).isFilled
      )
      .map((i) => i.id);
    const poolSet = new Set(filteredBundlePool.map((i) => i.id));
    setSelectedBundleIds((prev) => [
      ...prev.filter((id) => !poolSet.has(id)),
      ...filledIds,
    ]);
  };

  const clearPoolSelection = () => {
    const poolSet = new Set(filteredBundlePool.map((i) => i.id));
    setSelectedBundleIds((prev) => prev.filter((id) => !poolSet.has(id)));
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const handleDownloadSingleDocx = async () => {
    if (!selectedIndicator) return;
    setDownloading(true);
    try {
      await generateSingleEvidenDocx(
        selectedIndicator,
        activePeriod,
        db.settings,
        tteMode,
        tanggalSurat,
        signatureAlign
      );
      notify("Dokumen Word (.docx) siap SRIKANDI berhasil diunduh.");
    } catch {
      notify("Gagal membuat file Word.", "error");
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadBundleDocx = async () => {
    if (effectiveBundleIndicators.length === 0) return;
    setDownloading(true);
    try {
      await generateBundledEvidenDocx(
        effectiveBundleIndicators,
        activePeriod,
        db.settings,
        tteMode,
        tanggalSurat,
        signatureAlign
      );
      notify(
        `Bundel ${effectiveBundleIndicators.length} halaman Word (.docx) berhasil diunduh.`
      );
    } catch {
      notify("Gagal membuat bundel Word.", "error");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto">
      <div className="no-print mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Generator Dokumen Eviden Resmi
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Format resmi BKPSDM: siap cetak PDF atau unduh Word (
            <code>.docx</code>) bertag TTE <code>{"${ttd_pengirim}"}</code>.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Control Panel */}
        <div className="no-print xl:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 xl:sticky xl:top-20">
          <div>
            <div className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Mode Dokumen
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode("single")}
                className={`min-h-[42px] flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border transition ${
                  mode === "single"
                    ? "bg-[#0F2958] text-white border-[#0F2958]"
                    : "bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100"
                }`}
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>1 Indikator</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("bundle")}
                className={`min-h-[42px] flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border transition ${
                  mode === "bundle"
                    ? "bg-[#0F2958] text-white border-[#0F2958]"
                    : "bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100"
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Bundel ({effectiveBundleIndicators.length})</span>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="eviden-period"
              className="block text-xs font-bold text-slate-700 mb-1.5"
            >
              Periode Laporan
            </label>
            <select
              id="eviden-period"
              value={activePeriod}
              onChange={(e) => setActivePeriod(e.target.value as PeriodKey)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white text-slate-900"
            >
              {PERIOD_OPTIONS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {mode === "single" ? (
            <div>
              <label
                htmlFor="eviden-indicator"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Pilih Indikator
              </label>
              <select
                id="eviden-indicator"
                value={selectedIndicator?.id ?? ""}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white text-slate-900"
              >
                {db.indicators.map((ind) => (
                  <option key={ind.id} value={ind.id}>
                    {ind.kode} : {ind.indikatorKota}
                    {!ind.isActive ? " (Nonaktif)" : ""}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="eviden-bidang"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Filter Bidang dalam Bundel
                </label>
                <select
                  id="eviden-bidang"
                  value={bundleBidang}
                  onChange={(e) => setBundleBidang(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white text-slate-900"
                >
                  <option value="ALL">Semua Bidang</option>
                  {BIDANG_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <label
                htmlFor="eviden-only-active"
                className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800"
              >
                <input
                  id="eviden-only-active"
                  type="checkbox"
                  checked={onlyActiveInBundle}
                  onChange={(e) => setOnlyActiveInBundle(e.target.checked)}
                  className="rounded text-[#0F2958]"
                />
                <span>Hanya tampilkan indikator aktif</span>
              </label>

              {/* Selective Indicator Checklist */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">
                    Pilih Indikator Bundel
                  </span>
                  <span className="font-semibold text-[#0F2958]">
                    Dipilih: {effectiveBundleIndicators.length} /{" "}
                    {filteredBundlePool.length}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={selectAllPool}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-800"
                  >
                    Pilih Semua
                  </button>
                  <button
                    type="button"
                    onClick={selectFilledPool}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-[11px] font-semibold text-emerald-900"
                  >
                    Hanya Terisi
                  </button>
                  <button
                    type="button"
                    onClick={clearPoolSelection}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
                  >
                    Kosongkan
                  </button>
                </div>

                <div className="relative max-h-56 overflow-auto border border-slate-200 rounded-xl divide-y divide-slate-200 bg-slate-50">
                  {filteredBundlePool.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-600">
                      Tidak ada indikator pada filter ini.
                    </div>
                  ) : (
                    filteredBundlePool.map((ind) => {
                      const checked = selectedBundleIds.includes(ind.id);
                      const isFilled = calculateRealisasiResult(
                        ind.satuan,
                        ind.realisasi[activePeriod]
                      ).isFilled;
                      return (
                        <label
                          key={ind.id}
                          htmlFor={`bundle-chk-${ind.id}`}
                          className={`flex items-start gap-2.5 p-2.5 text-xs transition ${
                            checked ? "bg-white" : "bg-slate-50/70"
                          } hover:bg-sky-50/60`}
                        >
                          <input
                            id={`bundle-chk-${ind.id}`}
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleBundleItem(ind.id)}
                            className="mt-0.5 rounded text-[#0F2958]"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-bold text-[#0F2958]">
                                {ind.kode}
                              </span>
                              <span
                                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                  isFilled
                                    ? "bg-emerald-50 text-emerald-800"
                                    : "bg-slate-200 text-slate-700"
                                }`}
                              >
                                {isFilled ? "Terisi" : "Kosong"}
                              </span>
                            </div>
                            <div className="text-slate-800 line-clamp-1">
                              {ind.indikatorKota}
                            </div>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-3">
            <div>
              <label
                htmlFor="eviden-tte"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Format Tanda Tangan
              </label>
              <select
                id="eviden-tte"
                value={tteMode}
                onChange={(e) => setTteMode(e.target.value as TteMode)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white text-slate-900"
              >
                <option value="srikandi">
                  SRIKANDI / TTE ({"${ttd_pengirim}"})
                </option>
                <option value="basah">Tanda Tangan Basah (Kosong)</option>
                <option value="preview_qr">Preview QR BSrE</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="eviden-sig-align"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Posisi &amp; Perataan TTD
              </label>
              <select
                id="eviden-sig-align"
                value={signatureAlign}
                onChange={(e) =>
                  setSignatureAlign(e.target.value as SignatureAlign)
                }
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white text-slate-900"
              >
                <option value="right-center">Kanan (Rata Tengah)</option>
                <option value="right-left">Kanan (Rata Kiri)</option>
                <option value="left-left">Kiri (Rata Kiri)</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="eviden-date"
              className="block text-xs font-bold text-slate-700 mb-1.5"
            >
              Tanggal Penetapan Dokumen
            </label>
            <input
              id="eviden-date"
              type="date"
              value={tanggalSurat}
              onChange={(e) => setTanggalSurat(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
            />
          </div>

          <div className="pt-2 space-y-2.5 border-t border-slate-200">
            <button
              type="button"
              onClick={handlePrintPdf}
              disabled={activeList.length === 0}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F2958] hover:bg-[#173773] text-white text-xs font-semibold transition disabled:opacity-50"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>
                Cetak / Simpan PDF (
                {mode === "single"
                  ? "1 Halaman"
                  : `${effectiveBundleIndicators.length} Halaman`}
                )
              </span>
            </button>

            {mode === "single" ? (
              <button
                type="button"
                disabled={downloading || !selectedIndicator}
                onClick={handleDownloadSingleDocx}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FCD269] hover:bg-amber-300 text-slate-900 text-xs font-bold transition disabled:opacity-50"
              >
                <FileDown className="w-4 h-4" aria-hidden="true" />
                <span>
                  {downloading
                    ? "Menyiapkan Word..."
                    : "Unduh Word (.docx) Siap SRIKANDI"}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={downloading || effectiveBundleIndicators.length === 0}
                onClick={handleDownloadBundleDocx}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FCD269] hover:bg-amber-300 text-slate-900 text-xs font-bold transition disabled:opacity-50"
              >
                <FileDown className="w-4 h-4" aria-hidden="true" />
                <span>
                  {downloading
                    ? "Menyiapkan Bundel Word..."
                    : `Unduh Bundel Word (${effectiveBundleIndicators.length} Indikator)`}
                </span>
              </button>
            )}
          </div>

          <p className="text-[11px] text-slate-600 leading-relaxed">
            Tips PDF: Pada dialog cetak browser, aktifkan{" "}
            <strong>Background graphics</strong> dan pilih ukuran kertas{" "}
            <strong>A4</strong> agar warna header biru dan highlight kuning
            tampil utuh.
          </p>
        </div>

        {/* Live A4 Preview & Print Container */}
        <div className="xl:col-span-8">
          <div className="no-print mb-3 flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>
              Pratinjau A4 ({formatPeriodLabel(activePeriod)},{" "}
              {activeList.length} halaman)
            </span>
          </div>

          <div className="eviden-print-container space-y-6 overflow-x-auto pb-8 print:overflow-visible print:space-y-0 print:pb-0">
            {activeList.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-700 space-y-2">
                <p className="font-semibold">
                  Belum ada indikator yang dipilih untuk bundel eviden.
                </p>
                <p className="text-xs text-slate-600">
                  Centang minimal satu indikator pada daftar pilihan di panel
                  kiri untuk melihat pratinjau dan mencetak PDF/Word.
                </p>
              </div>
            ) : (
              activeList.map((ind) => (
                <EvidenSheet
                  key={ind.id}
                  indicator={ind}
                  periodKey={activePeriod}
                  settings={db.settings}
                  tteModeOverride={tteMode}
                  signatureAlignOverride={signatureAlign}
                  tanggalSuratOverride={tanggalSurat}
                />
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function EvidenPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto p-6 text-sm text-slate-600">
          Memuat pratinjau dokumen eviden...
        </div>
      }
    >
      <EvidenContent />
    </Suspense>
  );
}
