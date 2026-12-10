import * as XLSX from "xlsx";
import {
  AppSettings,
  ExtensionExportPayload,
  Indicator,
  PeriodKey,
  SatuanType,
  SdgsDatabase,
} from "@/types/sdgs";
import {
  calculateRealisasiResult,
  calculateTargetResult,
  formatComponentValue,
  formatPeriodLabel,
  getUnifiedKeterangan,
  getYearFromPeriod,
  PERIOD_OPTIONS,
  TARGET_YEARS,
} from "@/lib/calculations";

export function buildExtensionPayload(
  indicators: Indicator[],
  periodKey: PeriodKey,
  settings: AppSettings,
  exportedAt = "2026-07-01T00:00:00.000Z"
): ExtensionExportPayload {
  const year = getYearFromPeriod(periodKey);
  let filledCount = 0;

  const items = indicators.map((ind) => {
    const real = ind.realisasi[periodKey];
    const calc = calculateRealisasiResult(ind.satuan, real);
    if (calc.isFilled) filledCount += 1;
    const targetCalc = calculateTargetResult(ind.satuan, ind.targets[year]);

    return {
      no: ind.no,
      kode: ind.kode,
      goalCode: ind.goalCode,
      goalName: ind.goalName,
      indikatorKota: ind.indikatorKota,
      judul: `${ind.kode} ${ind.indikatorKota}`,
      definisiOperasional: ind.definisiOperasional,
      satuan: ind.satuan,
      bidang: ind.bidang,
      isActive: ind.isActive,
      defPembilang: ind.defPembilang,
      defPenyebut: ind.defPenyebut,
      pembilang: real?.pembilang ?? null,
      penyebut: real?.penyebut ?? null,
      qualitative: real?.qualitative ?? null,
      hasilRaw: calc.raw,
      hasilFormatted: calc.formatted,
      isFilled: calc.isFilled,
      targetTahunIniFormatted: targetCalc.formatted,
      keterangan: getUnifiedKeterangan(real),
    };
  });

  return {
    schema: "sip-sdgs-bkpsdm-extension-v1",
    exportedAt,
    instansi: settings.instansi,
    periodKey,
    periodLabel: formatPeriodLabel(periodKey),
    totalIndicators: indicators.length,
    filledIndicators: filledCount,
    items,
  };
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportExtensionJson(
  indicators: Indicator[],
  periodKey: PeriodKey,
  settings: AppSettings
) {
  const payload = buildExtensionPayload(
    indicators,
    periodKey,
    settings,
    new Date().toISOString()
  );
  const json = JSON.stringify(payload, null, 2);
  downloadBlob(
    new Blob([json], { type: "application/json;charset=utf-8" }),
    `SDGs_Extension_Payload_${periodKey}.json`
  );
}

export function exportFullBackupJson(db: SdgsDatabase) {
  const json = JSON.stringify(db, null, 2);
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(
    new Blob([json], { type: "application/json;charset=utf-8" }),
    `Backup_SDGs_BKPSDM_${stamp}.json`
  );
}

export function exportEvidenCsv(indicators: Indicator[], periodKey: PeriodKey) {
  const headers = [
    "No",
    "Kode",
    "Status Aktif",
    "Goal",
    "Indikator Kota",
    "Definisi Operasional",
    "Satuan",
    "Bidang",
    "Def Pembilang",
    "Def Penyebut",
    "Pembilang",
    "Penyebut",
    "Hasil",
    "Keterangan",
  ];

  const escapeCsv = (val: string | number | null | undefined) => {
    const s = val === null || val === undefined ? "" : String(val);
    if (/[",\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const rows = indicators.map((ind) => {
    const real = ind.realisasi[periodKey];
    const calc = calculateRealisasiResult(ind.satuan, real);
    const notes = getUnifiedKeterangan(real);

    return [
      ind.no,
      ind.kode,
      ind.isActive ? "Aktif" : "Nonaktif",
      `${ind.goalCode}. ${ind.goalName}`,
      ind.indikatorKota,
      ind.definisiOperasional,
      ind.satuan,
      ind.bidang,
      ind.defPembilang ?? "",
      ind.defPenyebut ?? "",
      ind.satuan === "Ada/Tidak Ada" ? "" : real?.pembilang ?? "",
      ind.satuan === "Ada/Tidak Ada" ? "" : real?.penyebut ?? "",
      calc.formatted,
      notes,
    ]
      .map(escapeCsv)
      .join(",");
  });

  const csv = "\uFEFF" + [headers.map(escapeCsv).join(","), ...rows].join("\r\n");
  downloadBlob(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
    `Data_Eviden_SDGs_${periodKey}.csv`
  );
}

export function exportWorkbookXlsx(
  indicators: Indicator[],
  periodKey: PeriodKey,
  settings: AppSettings
) {
  const wb = XLSX.utils.book_new();

  // --- Sheet 1: Target ---
  const targetRows: (string | number | null)[][] = [
    ["Data Target SDG's " + settings.instansi],
    [
      "No",
      "Kode",
      "Goal",
      "Indikator Kota",
      "Definisi Operasional",
      "Sumber Data/Pengampu",
      "Tipe Capaian",
      "Satuan",
      "Target 2024",
      "Capaian 2024",
      ...TARGET_YEARS.map((y) => `Target ${y}`),
      "Bidang",
      "Status Aktif",
    ],
  ];

  for (const ind of indicators) {
    const yearFormatted = TARGET_YEARS.map((y) => {
      const calc = calculateTargetResult(ind.satuan, ind.targets[String(y)]);
      return calc.formatted;
    });
    targetRows.push([
      ind.no,
      ind.kode,
      `${ind.goalCode}. ${ind.goalName}`,
      `${ind.indikatorKota}\n${ind.scopeTag}`,
      ind.definisiOperasional,
      ind.sumberData,
      ind.tipeCapaian,
      ind.satuan,
      ind.baseline2024.target2024 ?? "",
      ind.baseline2024.capaian2024 ?? "",
      ...yearFormatted,
      ind.bidang,
      ind.isActive ? "Aktif" : "Nonaktif",
    ]);
    if (ind.satuan !== "Ada/Tidak Ada") {
      targetRows.push([
        null,
        null,
        null,
        "Pembilang:",
        ind.defPembilang ?? "",
        null,
        null,
        null,
        null,
        ind.baseline2024.pembilang2024 ?? "",
        ...TARGET_YEARS.map((y) => ind.targets[String(y)]?.pembilang ?? ""),
        null,
        null,
      ]);
      targetRows.push([
        null,
        null,
        null,
        "Penyebut:",
        ind.defPenyebut ?? "",
        null,
        null,
        null,
        null,
        ind.baseline2024.penyebut2024 ?? "",
        ...TARGET_YEARS.map((y) => ind.targets[String(y)]?.penyebut ?? ""),
        null,
        null,
      ]);
    }
  }
  const wsTarget = XLSX.utils.aoa_to_sheet(targetRows);
  forceStringColumnCells(wsTarget, targetRows);
  XLSX.utils.book_append_sheet(wb, wsTarget, "Target");

  // --- Sheet 2: Realisasi ---
  const realRows: (string | number | null)[][] = [
    [`Data Dukung SDG's ${settings.instansi}`],
    [
      "No",
      "Kode",
      "Goal",
      "Indikator Kota",
      "Definisi Operasional",
      "Tipe Capaian",
      "Satuan",
      ...PERIOD_OPTIONS.map((p) => p.label),
      "Bidang",
      `Keterangan (${formatPeriodLabel(periodKey)})`,
    ],
  ];

  for (const ind of indicators) {
    const activeReal = ind.realisasi[periodKey];
    const periodFormatted = PERIOD_OPTIONS.map((p) => {
      const c = calculateRealisasiResult(ind.satuan, ind.realisasi[p.key]);
      return c.isFilled ? c.formatted : "";
    });
    realRows.push([
      ind.no,
      ind.kode,
      `${ind.goalCode}. ${ind.goalName}`,
      `${ind.indikatorKota}\n${ind.scopeTag}`,
      ind.definisiOperasional,
      ind.tipeCapaian,
      ind.satuan,
      ...periodFormatted,
      ind.bidang,
      getUnifiedKeterangan(activeReal),
    ]);
    if (ind.satuan !== "Ada/Tidak Ada") {
      realRows.push([
        null,
        null,
        null,
        "Pembilang:",
        ind.defPembilang ?? "",
        null,
        null,
        ...PERIOD_OPTIONS.map((p) => ind.realisasi[p.key]?.pembilang ?? ""),
        null,
        "",
      ]);
      realRows.push([
        null,
        null,
        null,
        "Penyebut:",
        ind.defPenyebut ?? "",
        null,
        null,
        ...PERIOD_OPTIONS.map((p) => ind.realisasi[p.key]?.penyebut ?? ""),
        null,
        "",
      ]);
    }
  }
  const wsReal = XLSX.utils.aoa_to_sheet(realRows);
  forceStringColumnCells(wsReal, realRows);
  XLSX.utils.book_append_sheet(wb, wsReal, "Realisasi");

  // --- Sheet 3: Data Dok. Eviden ---
  const evidenRows: (string | number | null)[][] = [
    [
      "No",
      "Kode",
      "Indikator",
      "Judul",
      "Definisi Op",
      "Satuan",
      "Def Pembilang",
      "Def Penyebut",
      "Pembilang",
      "Penyebut",
      "Hasil",
    ],
  ];

  for (const ind of indicators) {
    const real = ind.realisasi[periodKey];
    const calc = calculateRealisasiResult(ind.satuan, real);
    evidenRows.push([
      ind.no,
      ind.kode,
      `${ind.indikatorKota}\n${ind.scopeTag}`,
      `${ind.kode} ${ind.indikatorKota}`,
      ind.definisiOperasional,
      ind.satuan,
      ind.defPembilang ?? "",
      ind.defPenyebut ?? "",
      ind.satuan === "Ada/Tidak Ada"
        ? ""
        : real?.pembilang !== null && real?.pembilang !== undefined
        ? ind.satuan === "Rupiah"
          ? formatComponentValue("Rupiah", real.pembilang)
          : real.pembilang
        : "",
      ind.satuan === "Ada/Tidak Ada"
        ? ""
        : real?.penyebut !== null && real?.penyebut !== undefined
        ? real.penyebut
        : "",
      calc.formatted,
    ]);
  }
  const wsEviden = XLSX.utils.aoa_to_sheet(evidenRows);
  forceStringColumnCells(wsEviden, evidenRows);
  const evidenSheetName = `Data Dok. Eviden ${periodKey}`.slice(0, 31);
  XLSX.utils.book_append_sheet(wb, wsEviden, evidenSheetName);

  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" });
  downloadBlob(
    new Blob([out], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `SDGs_BKPSDM_${periodKey}.xlsx`
  );
}

function forceStringColumnCells(
  ws: XLSX.WorkSheet,
  rows: (string | number | null)[][]
) {
  rows.forEach((row, rIdx) => {
    row.forEach((val, cIdx) => {
      if (typeof val === "string") {
        const ref = XLSX.utils.encode_cell({ r: rIdx, c: cIdx });
        ws[ref] = { t: "s", v: val };
      }
    });
  });
}

export interface ImportResult {
  ok: boolean;
  message: string;
  indicators?: Indicator[];
  settings?: AppSettings;
}

export async function parseImportedFile(
  file: File,
  currentIndicators: Indicator[],
  targetPeriod: PeriodKey
): Promise<ImportResult> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith(".json")) {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed.indicators)) {
        return {
          ok: true,
          message: `Siap mengimpor ${parsed.indicators.length} indikator dari backup JSON.`,
          indicators: parsed.indicators as Indicator[],
          settings: parsed.settings as AppSettings | undefined,
        };
      }
      if (
        parsed.schema === "sip-sdgs-bkpsdm-extension-v1" &&
        Array.isArray(parsed.items)
      ) {
        const pKey = (parsed.periodKey as PeriodKey) || targetPeriod;
        const merged = mergeFromItems(currentIndicators, parsed.items, pKey);
        return {
          ok: true,
          message: `Siap memperbarui realisasi periode ${formatPeriodLabel(pKey)} dari payload JSON.`,
          indicators: merged,
        };
      }
      return { ok: false, message: "Format file JSON tidak dikenali." };
    } catch {
      return {
        ok: false,
        message: "Gagal membaca file JSON. Pastikan format JSON valid.",
      };
    }
  }

  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const sheetName =
        wb.SheetNames.find((n) => n.toLowerCase().includes("eviden")) ??
        wb.SheetNames.find((n) => n.toLowerCase().includes("realisasi")) ??
        wb.SheetNames[0];
      if (!sheetName) {
        return { ok: false, message: "Workbook Excel tidak memiliki sheet." };
      }
      const ws = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(ws, {
        header: 1,
        raw: true,
      });

      const updated = JSON.parse(JSON.stringify(currentIndicators)) as Indicator[];
      let matched = 0;

      if (sheetName.toLowerCase().includes("eviden")) {
        for (const row of rows) {
          if (!Array.isArray(row)) continue;
          const kodeCell = row.find((c) =>
            updated.some((ind) => ind.kode === String(c ?? "").trim())
          );
          if (!kodeCell) continue;
          const kodeStr = String(kodeCell).trim();
          const kodeIdx = row.indexOf(kodeCell);
          const ind = updated.find((i) => i.kode === kodeStr);
          if (!ind) continue;

          const tail = row.slice(kodeIdx);
          if (ind.satuan === "Ada/Tidak Ada") {
            const hasil = String(tail[tail.length - 1] ?? "").trim();
            if (hasil === "Ada" || hasil === "Tidak Ada") {
              ind.realisasi[targetPeriod] = {
                ...(ind.realisasi[targetPeriod] ?? {}),
                pembilang: null,
                penyebut: null,
                qualitative: hasil,
              };
              matched += 1;
            }
          } else {
            const pVal = parseNumericFromExcel(tail[tail.length - 3]);
            const qVal = parseNumericFromExcel(tail[tail.length - 2]);
            if (pVal !== null || qVal !== null) {
              ind.realisasi[targetPeriod] = {
                ...(ind.realisasi[targetPeriod] ?? {}),
                pembilang: pVal,
                penyebut: qVal,
                qualitative: null,
              };
              matched += 1;
            }
          }
        }
      } else {
        for (let r = 0; r < rows.length; r++) {
          const row = rows[r];
          if (!Array.isArray(row)) continue;
          const ind = updated.find((i) =>
            row.some((c) => String(c ?? "").trim() === i.kode)
          );
          if (!ind) continue;

          if (ind.satuan === "Ada/Tidak Ada") {
            const val = row.find(
              (c) =>
                String(c ?? "").trim() === "Ada" ||
                String(c ?? "").trim() === "Tidak Ada"
            );
            if (val) {
              ind.realisasi[targetPeriod] = {
                ...(ind.realisasi[targetPeriod] ?? {}),
                pembilang: null,
                penyebut: null,
                qualitative: String(val).trim() as "Ada" | "Tidak Ada",
              };
              matched += 1;
            }
          } else {
            const pRow = rows[r + 1] ?? [];
            const qRow = rows[r + 2] ?? [];
            const pVal = findFirstNumberAfterText(pRow);
            const qVal = findFirstNumberAfterText(qRow);
            if (pVal !== null || qVal !== null) {
              ind.realisasi[targetPeriod] = {
                ...(ind.realisasi[targetPeriod] ?? {}),
                pembilang: pVal,
                penyebut: qVal,
                qualitative: null,
              };
              matched += 1;
            }
          }
        }
      }

      if (matched === 0) {
        return {
          ok: false,
          message: `Tidak ada kode indikator yang cocok pada sheet "${sheetName}".`,
        };
      }
      return {
        ok: true,
        message: `Berhasil membaca ${matched} indikator untuk periode ${formatPeriodLabel(
          targetPeriod
        )} dari sheet "${sheetName}".`,
        indicators: updated,
      };
    } catch {
      return {
        ok: false,
        message: "Gagal membaca file Excel. Pastikan format .xlsx valid.",
      };
    }
  }

  return {
    ok: false,
    message: "Ekstensi file harus .xlsx atau .json.",
  };
}

function parseNumericFromExcel(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  if (typeof val === "number") return val;
  const cleaned = String(val)
    .replace(/Rp/gi, "")
    .replace(/\./g, "")
    .replace(/,/g, ".")
    .trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function findFirstNumberAfterText(
  row: (string | number | null)[]
): number | null {
  for (let i = 4; i < row.length; i++) {
    const n = parseNumericFromExcel(row[i]);
    if (n !== null) return n;
  }
  return null;
}

function mergeFromItems(
  current: Indicator[],
  items: {
    kode: string;
    pembilang?: number | null;
    penyebut?: number | null;
    qualitative?: "Ada" | "Tidak Ada" | null;
    keterangan?: string;
    keteranganPembilang?: string;
    keteranganPenyebut?: string;
    keteranganUmum?: string;
  }[],
  periodKey: PeriodKey
): Indicator[] {
  const next = JSON.parse(JSON.stringify(current)) as Indicator[];
  for (const item of items) {
    const target = next.find((i) => i.kode === item.kode);
    if (!target) continue;
    const note =
      item.keterangan ??
      [item.keteranganUmum, item.keteranganPembilang, item.keteranganPenyebut]
        .filter(Boolean)
        .join("; ");
    target.realisasi[periodKey] = {
      ...(target.realisasi[periodKey] ?? {}),
      pembilang: item.pembilang ?? null,
      penyebut: item.penyebut ?? null,
      qualitative: item.qualitative ?? null,
      keterangan: note,
    };
  }
  return next;
}

export function getSatuanLabelForBadge(satuan: SatuanType): string {
  return satuan;
}
