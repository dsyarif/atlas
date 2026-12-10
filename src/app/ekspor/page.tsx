"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Download,
  FileSpreadsheet,
  FileUp,
  Info,
  Send,
} from "lucide-react";
import { useSdgs } from "@/context/SdgsContext";
import {
  calculateRealisasiResult,
  formatPeriodLabel,
  getUnifiedKeterangan,
  PERIOD_OPTIONS,
} from "@/lib/calculations";
import {
  buildExtensionPayload,
  exportEvidenCsv,
  exportExtensionJson,
  exportFullBackupJson,
  exportWorkbookXlsx,
  ImportResult,
  parseImportedFile,
} from "@/lib/excel-io";
import { PeriodKey } from "@/types/sdgs";

type TabKey = "quickcopy" | "extension" | "excel";

declare global {
  interface Window {
    __SDGS_EXTENSION_PAYLOAD__?: ReturnType<typeof buildExtensionPayload>;
  }
}

export default function EksporPage() {
  const { db, activePeriod, setActivePeriod, importDatabase, notify } =
    useSdgs();

  const [tab, setTab] = useState<TabKey>("quickcopy");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<ImportResult | null>(null);

  const payload = useMemo(
    () =>
      buildExtensionPayload(
        db.indicators,
        activePeriod,
        db.settings,
        db.updatedAt
      ),
    [db.indicators, activePeriod, db.settings, db.updatedAt]
  );

  const payloadJson = useMemo(() => JSON.stringify(payload, null, 2), [payload]);

  useEffect(() => {
    window.__SDGS_EXTENSION_PAYLOAD__ = payload;
  }, [payload]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      notify("Teks disalin ke clipboard.");
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1600);
    } catch {
      notify("Gagal menyalin ke clipboard.", "error");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await parseImportedFile(file, db.indicators, activePeriod);
    setImportPreview(res);
    e.target.value = "";
  };

  const confirmImport = () => {
    if (!importPreview?.ok || !importPreview.indicators) return;
    importDatabase(importPreview.indicators, importPreview.settings);
    setImportPreview(null);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Ekspor &amp; Persiapan Upload Sistem Lain
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Salin cepat 1-klik, skema JSON siap Chrome Extension, serta
            ekspor/impor Excel dan CSV.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <label
            htmlFor="ekspor-period"
            className="text-xs font-semibold text-slate-600"
          >
            Periode:
          </label>
          <select
            id="ekspor-period"
            value={activePeriod}
            onChange={(e) => setActivePeriod(e.target.value as PeriodKey)}
            className="min-h-[42px] text-sm font-semibold text-slate-900 bg-white border border-slate-300 rounded-xl px-3 py-2"
          >
            {PERIOD_OPTIONS.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Pilihan mode ekspor"
        className="flex flex-wrap gap-2 bg-white p-1.5 rounded-xl border border-slate-200 w-fit"
      >
        {[
          { id: "quickcopy", label: "Quick-Copy 1-Klik", icon: Copy },
          {
            id: "extension",
            label: "JSON Chrome Extension",
            icon: Code2,
          },
          {
            id: "excel",
            label: "Excel (.xlsx), CSV & Backup",
            icon: FileSpreadsheet,
          },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id as TabKey)}
              className={`min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition ${
                active
                  ? "bg-[#0F2958] text-white"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Quick Copy with Sticky Header */}
      {tab === "quickcopy" && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Panel Quick-Copy ({formatPeriodLabel(activePeriod)})
              </h2>
              <p className="text-xs text-slate-600">
                Klik tombol salin di tiap kolom untuk mempercepat pengisian ke
                portal eksternal.
              </p>
            </div>
          </div>

          <div className="relative max-h-[65vh] overflow-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-[#0F2958] text-white uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Kode</th>
                  <th className="px-4 py-3 font-semibold min-w-[220px]">
                    Indikator
                  </th>
                  <th className="px-4 py-3 font-semibold">Pembilang</th>
                  <th className="px-4 py-3 font-semibold">Penyebut</th>
                  <th className="px-4 py-3 font-semibold">Hasil</th>
                  <th className="px-4 py-3 font-semibold">
                    Salin Definisi &amp; Keterangan
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {db.indicators.map((ind) => {
                  const real = ind.realisasi[activePeriod];
                  const calc = calculateRealisasiResult(ind.satuan, real);
                  const pStr =
                    ind.satuan === "Ada/Tidak Ada"
                      ? "-"
                      : String(real?.pembilang ?? "");
                  const qStr =
                    ind.satuan === "Ada/Tidak Ada"
                      ? "-"
                      : String(real?.penyebut ?? "");
                  const notes = getUnifiedKeterangan(real);

                  return (
                    <tr
                      key={ind.id}
                      className={
                        ind.isActive
                          ? "hover:bg-slate-50"
                          : "bg-slate-50 text-slate-600"
                      }
                    >
                      <td className="px-4 py-3 font-mono font-bold text-[#0F2958] whitespace-nowrap">
                        {ind.kode}
                      </td>
                      <td className="px-4 py-3 text-slate-900 max-w-xs">
                        <div className="font-medium line-clamp-2">
                          {ind.indikatorKota}
                        </div>
                        {!ind.isActive && (
                          <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 text-[10px] font-semibold">
                            Nonaktif
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {ind.satuan === "Ada/Tidak Ada" ? (
                          <span className="text-slate-500">-</span>
                        ) : (
                          <CopyChip
                            id={`${ind.id}-p`}
                            label={pStr || "0"}
                            copiedKey={copiedKey}
                            onClick={() => copyText(`${ind.id}-p`, pStr || "0")}
                          />
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {ind.satuan === "Ada/Tidak Ada" ? (
                          <span className="text-slate-500">-</span>
                        ) : (
                          <CopyChip
                            id={`${ind.id}-q`}
                            label={qStr || "0"}
                            copiedKey={copiedKey}
                            onClick={() => copyText(`${ind.id}-q`, qStr || "0")}
                          />
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <CopyChip
                          id={`${ind.id}-h`}
                          label={calc.formatted}
                          copiedKey={copiedKey}
                          highlight
                          onClick={() =>
                            copyText(`${ind.id}-h`, calc.formatted)
                          }
                        />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <CopyChip
                            id={`${ind.id}-def`}
                            label="Definisi"
                            copiedKey={copiedKey}
                            onClick={() =>
                              copyText(
                                `${ind.id}-def`,
                                ind.definisiOperasional
                              )
                            }
                          />
                          {notes && (
                            <CopyChip
                              id={`${ind.id}-note`}
                              label="Keterangan"
                              copiedKey={copiedKey}
                              onClick={() => copyText(`${ind.id}-note`, notes)}
                            />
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
      )}

      {/* TAB 2: Chrome Extension JSON */}
      {tab === "extension" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#0F2958]">
                Skema Integrasi Browser Extension
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                Payload JSON Terstandar
              </h2>
              <p className="text-xs text-slate-700 leading-relaxed">
                Payload JSON ini menggunakan skema versi tetap (
                <code>{payload.schema}</code>) agar Chrome Extension dapat
                membaca <code>kode</code>, <code>isActive</code>,{" "}
                <code>pembilang</code>, <code>penyebut</code>,{" "}
                <code>hasilRaw</code>, <code>hasilFormatted</code>, dan{" "}
                <code>keterangan</code> secara konsisten.
              </p>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-800 space-y-1.5">
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Info
                    className="w-3.5 h-3.5 text-[#0F2958]"
                    aria-hidden="true"
                  />
                  <span>Akses Content Script:</span>
                </div>
                <p>
                  Saat halaman ini terbuka, objek payload otomatis tersedia pada{" "}
                  <code>window.__SDGS_EXTENSION_PAYLOAD__</code>.
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => copyText("ext-json", payloadJson)}
                  className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F2958] hover:bg-[#173773] text-white text-xs font-semibold"
                >
                  {copiedKey === "ext-json" ? (
                    <Check className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Copy className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>Salin JSON Payload</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportExtensionJson(
                      db.indicators,
                      activePeriod,
                      db.settings
                    )
                  }
                  className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Unduh .json</span>
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-slate-900 rounded-2xl p-5 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between text-xs text-slate-300 pb-3 border-b border-slate-800">
              <span className="font-mono">
                SDGs_Extension_Payload_{activePeriod}.json
              </span>
              <span>
                {payload.filledIndicators}/{payload.totalIndicators} terisi
              </span>
            </div>
            <pre className="mt-3 text-[11px] font-mono text-emerald-300 overflow-auto max-h-[460px] leading-relaxed">
              {payloadJson}
            </pre>
          </div>
        </div>
      )}

      {/* TAB 3: Excel / CSV / Backup / Import */}
      {tab === "excel" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center">
                <Download className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Ekspor Data ({formatPeriodLabel(activePeriod)})
                </h2>
                <p className="text-xs text-slate-600">
                  Unduh workbook Excel 3-sheet resmi, CSV, atau Backup lengkap.
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() =>
                  exportWorkbookXlsx(db.indicators, activePeriod, db.settings)
                }
                className="w-full min-h-[44px] flex items-center justify-between px-4 py-3 rounded-xl bg-[#0F2958] hover:bg-[#173773] text-white text-xs font-semibold transition"
              >
                <span className="flex items-center gap-2 text-left">
                  <FileSpreadsheet
                    className="w-4 h-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    Unduh Workbook Excel (.xlsx): 3 Sheet (Target, Realisasi,
                    Eviden)
                  </span>
                </span>
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => exportEvidenCsv(db.indicators, activePeriod)}
                className="w-full min-h-[44px] flex items-center justify-between px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold transition"
              >
                <span className="flex items-center gap-2">
                  <Send className="w-4 h-4 text-slate-600" aria-hidden="true" />
                  <span>Unduh Tabel Data Eviden (.csv UTF-8)</span>
                </span>
                <Download
                  className="w-4 h-4 text-slate-600"
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => exportFullBackupJson(db)}
                className="w-full min-h-[44px] flex items-center justify-between px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold transition"
              >
                <span className="flex items-center gap-2">
                  <Code2
                    className="w-4 h-4 text-slate-600"
                    aria-hidden="true"
                  />
                  <span>Unduh Backup Database Penuh (.json)</span>
                </span>
                <Download
                  className="w-4 h-4 text-slate-600"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0F2958] flex items-center justify-center">
                <FileUp className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Impor / Sinkronisasi Data
                </h2>
                <p className="text-xs text-slate-600">
                  Unggah file Excel (<code>.xlsx</code>) atau Backup JSON (
                  <code>.json</code>) untuk memperbarui periode{" "}
                  {formatPeriodLabel(activePeriod)}.
                </p>
              </div>
            </div>

            <label
              htmlFor="import-file-input"
              className="block border-2 border-dashed border-slate-300 hover:border-[#0F2958] rounded-2xl p-6 text-center bg-slate-50 transition"
            >
              <FileUp
                className="w-8 h-8 text-slate-500 mx-auto mb-2"
                aria-hidden="true"
              />
              <div className="text-xs font-semibold text-slate-800">
                Klik untuk memilih file .xlsx atau .json
              </div>
              <div className="text-[11px] text-slate-600 mt-1">
                Data dipratinjau terlebih dahulu sebelum diterapkan ke database
              </div>
              <input
                id="import-file-input"
                type="file"
                accept=".xlsx,.xls,.json"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {importPreview && (
              <div
                className={`p-4 rounded-xl border text-xs space-y-3 ${
                  importPreview.ok
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-rose-50 border-rose-200 text-rose-900"
                }`}
              >
                <p className="font-semibold">{importPreview.message}</p>
                {importPreview.ok && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={confirmImport}
                      className="min-h-[38px] px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold"
                    >
                      Terapkan Impor Sekarang
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportPreview(null)}
                      className="min-h-[38px] px-3 py-2 rounded-lg border border-emerald-400 text-emerald-900 font-semibold"
                    >
                      Batal
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CopyChip({
  id,
  label,
  copiedKey,
  onClick,
  highlight = false,
}: {
  id: string;
  label: string;
  copiedKey: string | null;
  onClick: () => void;
  highlight?: boolean;
}) {
  const isCopied = copiedKey === id;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition ${
        isCopied
          ? "bg-emerald-700 text-white border-emerald-700"
          : highlight
          ? "bg-amber-50 text-[#0F2958] border-amber-300 hover:bg-amber-100"
          : "bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100"
      }`}
    >
      <span>{label}</span>
      {isCopied ? (
        <Check className="w-3 h-3" aria-hidden="true" />
      ) : (
        <Copy className="w-3 h-3 opacity-70" aria-hidden="true" />
      )}
    </button>
  );
}
