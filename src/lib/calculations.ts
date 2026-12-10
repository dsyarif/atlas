import {
  BidangType,
  GoalCode,
  Indicator,
  PeriodKey,
  RealisasiValue,
  RealisasiYear,
  SatuanType,
  TargetValue,
} from "@/types/sdgs";

export interface CalculatedResult {
  raw: number | string | null;
  formatted: string;
  isFilled: boolean;
}

export const REALISASI_YEARS: RealisasiYear[] = [2026, 2027, 2028, 2029, 2030];
export const TARGET_YEARS = [2025, 2026, 2027, 2028, 2029, 2030] as const;

export const PERIOD_OPTIONS: {
  key: PeriodKey;
  label: string;
  year: RealisasiYear;
  semester: 1 | 2;
}[] = REALISASI_YEARS.flatMap((year) => [
  {
    key: `${year}-S1` as PeriodKey,
    label: `${year} Semester 1`,
    year,
    semester: 1 as const,
  },
  {
    key: `${year}-S2` as PeriodKey,
    label: `${year} Semester 2`,
    year,
    semester: 2 as const,
  },
]);

export const BIDANG_OPTIONS: BidangType[] = [
  "Bidang MP",
  "Bidang PIP",
  "Bidang Bangkom",
  "Renval",
  "Belum Ditentukan",
];

export function formatPeriodLabel(periodKey: string): string {
  const match = periodKey.match(/^(\d{4})-S([12])$/);
  if (!match) return periodKey;
  return `${match[1]} Semester ${match[2]}`;
}

export function getYearFromPeriod(periodKey: string): string {
  return periodKey.slice(0, 4);
}

export function formatNumberId(value: number, maxFractionDigits = 0): string {
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: maxFractionDigits,
    maximumFractionDigits: maxFractionDigits,
  }).format(value);
}

export function formatComponentValue(
  satuan: SatuanType,
  val: number | null | undefined
): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "-";
  if (satuan === "Rupiah") {
    return `Rp${formatNumberId(Math.round(val), 0)}`;
  }
  return formatNumberId(val, Number.isInteger(val) ? 0 : 2);
}

export function getUnifiedKeterangan(real?: RealisasiValue): string {
  if (!real) return "";
  if (typeof real.keterangan === "string") return real.keterangan;
  return [
    real.keteranganUmum,
    real.keteranganPembilang,
    real.keteranganPenyebut,
  ]
    .filter((v) => typeof v === "string" && v.trim().length > 0)
    .join("; ");
}

export function calculateValue(
  satuan: SatuanType,
  pembilang: number | null | undefined,
  penyebut: number | null | undefined,
  qualitative?: "Ada" | "Tidak Ada" | null
): CalculatedResult {
  if (satuan === "Ada/Tidak Ada") {
    if (!qualitative) {
      return { raw: null, formatted: "-", isFilled: false };
    }
    return { raw: qualitative, formatted: qualitative, isFilled: true };
  }

  const hasP =
    pembilang !== null && pembilang !== undefined && !Number.isNaN(pembilang);
  const hasQ =
    penyebut !== null && penyebut !== undefined && !Number.isNaN(penyebut);

  if (!hasP && !hasQ) {
    return { raw: null, formatted: "-", isFilled: false };
  }

  const p = hasP ? Number(pembilang) : 0;
  const q = hasQ ? Number(penyebut) : 0;

  switch (satuan) {
    case "Persen": {
      const pct = q > 0 ? (p / q) * 100 : 0;
      const formatted = `${new Intl.NumberFormat("id-ID", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(pct)}%`;
      return { raw: pct, formatted, isFilled: true };
    }
    case "Orang": {
      const total = p + q;
      return {
        raw: total,
        formatted: formatNumberId(total, 0),
        isFilled: true,
      };
    }
    case "Rupiah": {
      const avg = q > 0 ? Math.round(p / q) : 0;
      return {
        raw: avg,
        formatted: `Rp${formatNumberId(avg, 0)}`,
        isFilled: true,
      };
    }
    case "Rasio": {
      const ratioStr = `${p}:${q}`;
      return { raw: ratioStr, formatted: ratioStr, isFilled: true };
    }
    default:
      return { raw: null, formatted: "-", isFilled: false };
  }
}

export function calculateTargetResult(
  satuan: SatuanType,
  target: TargetValue | undefined
): CalculatedResult {
  if (!target) return { raw: null, formatted: "-", isFilled: false };
  return calculateValue(
    satuan,
    target.pembilang,
    target.penyebut,
    target.qualitative
  );
}

export function calculateRealisasiResult(
  satuan: SatuanType,
  real: RealisasiValue | undefined
): CalculatedResult {
  if (!real) return { raw: null, formatted: "-", isFilled: false };
  return calculateValue(satuan, real.pembilang, real.penyebut, real.qualitative);
}

export type TargetComparisonStatus = "tercapai" | "proses" | "belum" | "na";

export function compareWithTarget(
  indicator: Indicator,
  periodKey: PeriodKey
): TargetComparisonStatus {
  const real = indicator.realisasi[periodKey];
  const realCalc = calculateRealisasiResult(indicator.satuan, real);
  if (!realCalc.isFilled) return "belum";

  const year = getYearFromPeriod(periodKey);
  const target = indicator.targets[year];
  const targetCalc = calculateTargetResult(indicator.satuan, target);
  if (!targetCalc.isFilled) return "na";

  if (indicator.satuan === "Ada/Tidak Ada") {
    if (targetCalc.raw === "Tidak Ada") return "tercapai";
    return realCalc.raw === targetCalc.raw ? "tercapai" : "proses";
  }

  if (indicator.satuan === "Rasio") {
    const rP = real?.pembilang ?? 0;
    const rQ = real?.penyebut ?? 0;
    const tP = target?.pembilang ?? 0;
    const tQ = target?.penyebut ?? 0;
    if (tQ === 0 && tP === 0) return "na";
    if (tQ === 0) return rP >= tP ? "tercapai" : "proses";
    if (rQ === 0) return rP > 0 ? "tercapai" : "proses";
    return rP / rQ >= tP / tQ ? "tercapai" : "proses";
  }

  if (typeof realCalc.raw === "number" && typeof targetCalc.raw === "number") {
    if (targetCalc.raw === 0) return "tercapai";
    return realCalc.raw >= targetCalc.raw ? "tercapai" : "proses";
  }

  return "na";
}

export function calculateAchievementPercent(
  indicator: Indicator,
  periodKey: PeriodKey
): {
  pct: number | null;
  status: TargetComparisonStatus;
  realFormatted: string;
  targetFormatted: string;
} {
  const real = indicator.realisasi[periodKey];
  const realCalc = calculateRealisasiResult(indicator.satuan, real);
  const year = getYearFromPeriod(periodKey);
  const target = indicator.targets[year];
  const targetCalc = calculateTargetResult(indicator.satuan, target);
  const status = compareWithTarget(indicator, periodKey);

  if (!realCalc.isFilled) {
    return {
      pct: null,
      status: "belum",
      realFormatted: realCalc.formatted,
      targetFormatted: targetCalc.formatted,
    };
  }

  if (!targetCalc.isFilled) {
    return {
      pct: null,
      status: "na",
      realFormatted: realCalc.formatted,
      targetFormatted: targetCalc.formatted,
    };
  }

  if (indicator.satuan === "Ada/Tidak Ada") {
    const ok =
      targetCalc.raw === "Tidak Ada" || realCalc.raw === targetCalc.raw;
    return {
      pct: ok ? 100 : 0,
      status: ok ? "tercapai" : "proses",
      realFormatted: realCalc.formatted,
      targetFormatted: targetCalc.formatted,
    };
  }

  if (indicator.satuan === "Rasio") {
    const rP = real?.pembilang ?? 0;
    const rQ = real?.penyebut ?? 0;
    const tP = target?.pembilang ?? 0;
    const tQ = target?.penyebut ?? 0;
    if (tP === 0 && tQ === 0) {
      return {
        pct: null,
        status: "na",
        realFormatted: realCalc.formatted,
        targetFormatted: targetCalc.formatted,
      };
    }
    const tRatio = tQ > 0 ? tP / tQ : tP;
    const rRatio = rQ > 0 ? rP / rQ : rP;
    const pct = tRatio > 0 ? Math.round((rRatio / tRatio) * 1000) / 10 : 100;
    return {
      pct,
      status,
      realFormatted: realCalc.formatted,
      targetFormatted: targetCalc.formatted,
    };
  }

  if (typeof realCalc.raw === "number" && typeof targetCalc.raw === "number") {
    if (targetCalc.raw === 0) {
      return {
        pct: 100,
        status: "tercapai",
        realFormatted: realCalc.formatted,
        targetFormatted: targetCalc.formatted,
      };
    }
    const pct = Math.round((realCalc.raw / targetCalc.raw) * 1000) / 10;
    return {
      pct,
      status,
      realFormatted: realCalc.formatted,
      targetFormatted: targetCalc.formatted,
    };
  }

  return {
    pct: null,
    status,
    realFormatted: realCalc.formatted,
    targetFormatted: targetCalc.formatted,
  };
}

export function getNumericSeriesValue(
  satuan: SatuanType,
  raw: number | string | null
): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? Math.round(raw * 100) / 100 : null;
  }
  if (satuan === "Ada/Tidak Ada") {
    return raw === "Ada" ? 1 : 0;
  }
  return null;
}

const BULAN_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export function formatTanggalIndonesia(isoDate: string): string {
  if (!isoDate) return "-";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const year = parts[0];
  const monthIdx = Number(parts[1]) - 1;
  const day = parts[2].padStart(2, "0");
  const monthName = BULAN_ID[monthIdx] ?? parts[1];
  return `${day} ${monthName} ${year}`;
}

export function getGoalMeta(goalCode: GoalCode | string) {
  switch (goalCode) {
    case "05":
      return {
        code: "05",
        short: "SDG 5: Kesetaraan Gender",
        title: "05. Mencapai Kesetaraan Gender Dan Memberdayakan Kaum Perempuan",
        color: "#D94326",
        bgSoft: "bg-red-50 text-red-800 border-red-200",
        pillBg: "bg-[#D94326]",
      };
    case "08":
      return {
        code: "08",
        short: "SDG 8: Pekerjaan Layak",
        title:
          "08. Meningkatkan Pertumbuhan Ekonomi Yg Inklusif Dan Berkelanjutan, Kesempatan Kerja Yg Produktif & Pekerjaan Yg Layak Untuk Semua",
        color: "#9F1239",
        bgSoft: "bg-rose-50 text-rose-900 border-rose-200",
        pillBg: "bg-[#9F1239]",
      };
    case "16":
      return {
        code: "16",
        short: "SDG 16: Kelembagaan Kokoh",
        title: "16. Perdamaian, Keadilan Dan Kelembagaan Yang Kokoh",
        color: "#0369A1",
        bgSoft: "bg-sky-50 text-sky-900 border-sky-200",
        pillBg: "bg-[#0369A1]",
      };
    default:
      return {
        code: goalCode,
        short: `SDG ${goalCode}`,
        title: `SDG ${goalCode}`,
        color: "#0F2958",
        bgSoft: "bg-slate-100 text-slate-800 border-slate-200",
        pillBg: "bg-slate-700",
      };
  }
}

export function getFormulaHint(satuan: SatuanType): string {
  switch (satuan) {
    case "Persen":
      return "Persentase = (Pembilang / Penyebut) x 100%";
    case "Orang":
      return "Total = Pembilang + Penyebut";
    case "Rupiah":
      return "Rata-rata = Pembilang / Penyebut";
    case "Rasio":
      return "Rasio = Pembilang : Penyebut";
    case "Ada/Tidak Ada":
      return "Kualitatif = Pilih Ada atau Tidak Ada";
  }
}
