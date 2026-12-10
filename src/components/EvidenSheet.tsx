"use client";

import React from "react";
import {
  AppSettings,
  Indicator,
  PeriodKey,
  SignatureAlign,
  TteMode,
} from "@/types/sdgs";
import {
  calculateRealisasiResult,
  formatComponentValue,
  formatPeriodLabel,
  formatTanggalIndonesia,
} from "@/lib/calculations";

interface EvidenSheetProps {
  indicator: Indicator;
  periodKey: PeriodKey;
  settings: AppSettings;
  tteModeOverride?: TteMode;
  signatureAlignOverride?: SignatureAlign;
  tanggalSuratOverride?: string;
}

export function EvidenSheet({
  indicator,
  periodKey,
  settings,
  tteModeOverride,
  signatureAlignOverride,
  tanggalSuratOverride,
}: EvidenSheetProps) {
  const real = indicator.realisasi[periodKey];
  const calc = calculateRealisasiResult(indicator.satuan, real);
  const tteMode = tteModeOverride ?? settings.tteMode;
  const sigAlign: SignatureAlign =
    signatureAlignOverride ?? settings.signatureAlign ?? "right-center";
  const tanggal = tanggalSuratOverride ?? settings.tanggalSurat;
  const kopSrc = settings.kopImageDataUrl || "/images/kop-bkpsdm.png";
  const hasComponents = indicator.satuan !== "Ada/Tidak Ada";
  const jabatanLines = settings.jabatanPenandatangan.split("\n");

  const pembilangText =
    real?.pembilang !== null && real?.pembilang !== undefined
      ? formatComponentValue(indicator.satuan, real.pembilang)
      : "-";
  const penyebutText =
    real?.penyebut !== null && real?.penyebut !== undefined
      ? formatComponentValue("Orang", real.penyebut)
      : "-";

  const isBlockLeft = sigAlign === "left-left";
  const isTextLeft = sigAlign === "right-left" || sigAlign === "left-left";

  return (
    <div
      className="eviden-page bg-white text-black mx-auto flex flex-col justify-between shadow-lg border border-slate-200"
      style={{
        width: "210mm",
        minHeight: "297mm",
        padding: "12mm 16mm 10mm 16mm",
        fontFamily: "Arial, Helvetica, sans-serif",
      }}
    >
      <div>
        {/* Kop Surat */}
        <div className="mb-4">
          <img
            src={kopSrc}
            alt="Kop Surat Resmi Instansi"
            width={1972}
            height={344}
            className="w-full h-auto block object-contain"
          />
        </div>

        {/* Judul Indikator */}
        <p className="text-[12.5px] leading-snug mb-2 font-normal text-black">
          {indicator.kode} {indicator.indikatorKota}
        </p>

        {/* Tabel Eviden Resmi */}
        <table
          className="w-full border-collapse text-[11px] leading-[1.35]"
          style={{ tableLayout: "fixed" }}
        >
          <colgroup>
            <col style={{ width: "9%" }} />
            <col style={{ width: "24%" }} />
            <col style={{ width: "31%" }} />
            <col style={{ width: "13%" }} />
            <col style={{ width: "23%" }} />
          </colgroup>
          <thead>
            <tr style={{ backgroundColor: "#0F2958", color: "#FFFFFF" }}>
              <th className="border border-black px-2 py-2 text-center font-semibold">
                Kode
              </th>
              <th className="border border-black px-2 py-2 text-center font-semibold">
                Indikator Kota
              </th>
              <th className="border border-black px-2 py-2 text-center font-semibold">
                Definisi Operasional
              </th>
              <th className="border border-black px-2 py-2 text-center font-semibold">
                Satuan
              </th>
              <th className="border border-black px-2 py-2 text-center font-semibold">
                Realisasi/Capaian
                <br />
                {formatPeriodLabel(periodKey)}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td
                className="border border-black px-2 py-2 text-center align-middle"
                rowSpan={hasComponents ? 3 : 1}
              >
                {indicator.kode}
              </td>
              <td className="border border-black px-2 py-2 align-middle">
                <div>{indicator.indikatorKota}</div>
                {indicator.scopeTag && (
                  <div className="mt-0.5">{indicator.scopeTag}</div>
                )}
              </td>
              <td className="border border-black px-2 py-2 align-middle">
                {indicator.definisiOperasional}
              </td>
              <td className="border border-black px-2 py-2 text-center align-middle">
                {indicator.satuan}
              </td>
              <td className="border border-black px-2 py-2 text-center align-middle font-medium">
                {calc.formatted}
              </td>
            </tr>

            {hasComponents && (
              <>
                <tr style={{ backgroundColor: "#FCD269" }}>
                  <td className="border border-black px-2 py-1.5 text-right font-bold align-middle">
                    Pembilang:
                  </td>
                  <td className="border border-black px-2 py-1.5 align-middle">
                    {indicator.defPembilang ?? "-"}
                  </td>
                  <td className="border border-black px-2 py-1.5 align-middle" />
                  <td className="border border-black px-2 py-1.5 text-center align-middle">
                    {pembilangText}
                  </td>
                </tr>
                <tr style={{ backgroundColor: "#FCD269" }}>
                  <td className="border border-black px-2 py-1.5 text-right font-bold align-middle">
                    Penyebut:
                  </td>
                  <td className="border border-black px-2 py-1.5 align-middle">
                    {indicator.defPenyebut ?? "-"}
                  </td>
                  <td className="border border-black px-2 py-1.5 align-middle" />
                  <td className="border border-black px-2 py-1.5 text-center align-middle">
                    {penyebutText}
                  </td>
                </tr>
              </>
            )}
          </tbody>
        </table>

        {/* Sumber Data */}
        <p className="text-[11.5px] mt-3 text-black">{settings.sumberDataText}</p>

        {/* Blok Penandatangan */}
        <div
          className={`mt-8 flex ${
            isBlockLeft ? "justify-start" : "justify-end"
          }`}
        >
          <div
            className={`w-[56%] text-[11.5px] leading-snug text-black ${
              isTextLeft ? "text-left" : "text-center"
            }`}
          >
            <div>
              {settings.kota}, {formatTanggalIndonesia(tanggal)}
            </div>
            {jabatanLines.map((line, idx) => (
              <div key={idx}>{line}</div>
            ))}

            {/* Area TTD */}
            <div
              className={`my-5 min-h-[74px] flex items-center ${
                isTextLeft ? "justify-start" : "justify-center"
              }`}
            >
              {tteMode === "srikandi" && (
                <span className="font-mono text-[11px] text-slate-800 border border-dashed border-slate-400 bg-slate-50 px-2.5 py-1 rounded print:border-none print:bg-transparent print:px-0 print:text-black">
                  {"${ttd_pengirim}"}
                </span>
              )}
              {tteMode === "basah" && <div className="h-[72px]" />}
              {tteMode === "preview_qr" && (
                <div className="w-[74px] h-[74px] border border-slate-400 flex flex-col items-center justify-center bg-slate-50 p-1">
                  <svg
                    viewBox="0 0 36 36"
                    className="w-full h-full text-slate-900"
                    aria-label="Pratinjau QR Tanda Tangan Elektronik"
                  >
                    <rect
                      x="2"
                      y="2"
                      width="10"
                      height="10"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                    <rect x="5" y="5" width="4" height="4" fill="currentColor" />
                    <rect
                      x="24"
                      y="2"
                      width="10"
                      height="10"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                    <rect
                      x="27"
                      y="5"
                      width="4"
                      height="4"
                      fill="currentColor"
                    />
                    <rect
                      x="2"
                      y="24"
                      width="10"
                      height="10"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                    <rect
                      x="5"
                      y="27"
                      width="4"
                      height="4"
                      fill="currentColor"
                    />
                    <rect
                      x="15"
                      y="4"
                      width="3"
                      height="3"
                      fill="currentColor"
                    />
                    <rect
                      x="15"
                      y="10"
                      width="3"
                      height="3"
                      fill="currentColor"
                    />
                    <rect x="15" y="16" width="6" height="6" fill="#0F2958" />
                    <rect
                      x="4"
                      y="16"
                      width="4"
                      height="4"
                      fill="currentColor"
                    />
                    <rect
                      x="24"
                      y="16"
                      width="4"
                      height="4"
                      fill="currentColor"
                    />
                    <rect
                      x="24"
                      y="24"
                      width="5"
                      height="5"
                      fill="currentColor"
                    />
                    <rect
                      x="30"
                      y="29"
                      width="4"
                      height="4"
                      fill="currentColor"
                    />
                  </svg>
                </div>
              )}
            </div>

            <div className="font-bold underline uppercase tracking-tight">
              {settings.namaPenandatangan}
            </div>
            <div>NIP. {settings.nipPenandatangan}</div>
          </div>
        </div>
      </div>

      {/* Footer BSrE hanya tampil pada mode Preview QR */}
      {tteMode === "preview_qr" ? (
        <div className="pt-4 text-center text-[9px] leading-snug text-slate-800 border-t border-transparent">
          {settings.bsreFooterText}
        </div>
      ) : (
        <div />
      )}
    </div>
  );
}
