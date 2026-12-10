export type GoalCode = "05" | "08" | "16";

export type BidangType =
  | "Bidang MP"
  | "Bidang PIP"
  | "Bidang Bangkom"
  | "Renval"
  | "Belum Ditentukan";

export type SatuanType =
  | "Persen"
  | "Orang"
  | "Rupiah"
  | "Rasio"
  | "Ada/Tidak Ada";

export type TargetYear = 2025 | 2026 | 2027 | 2028 | 2029 | 2030;
export type RealisasiYear = 2026 | 2027 | 2028 | 2029 | 2030;
export type SemesterNum = 1 | 2;
export type PeriodKey = `${RealisasiYear}-S${SemesterNum}`;

export type TteMode = "srikandi" | "basah" | "preview_qr";
export type SignatureAlign = "right-center" | "right-left" | "left-left";
export type UserRole = "admin" | "operator";

export interface TargetValue {
  pembilang: number | null;
  penyebut: number | null;
  qualitative?: "Ada" | "Tidak Ada" | null;
}

export interface RealisasiValue {
  pembilang: number | null;
  penyebut: number | null;
  qualitative?: "Ada" | "Tidak Ada" | null;
  keterangan?: string;
  // Legacy optional fields kept for migration compatibility
  keteranganPembilang?: string;
  keteranganPenyebut?: string;
  keteranganUmum?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface Baseline2024 {
  target2024: string | number | null;
  capaian2024: string | number | null;
  pembilang2024: number | null;
  penyebut2024: number | null;
  koreksiPembilang2024: number | null;
  koreksiPenyebut2024: number | null;
}

export interface Indicator {
  id: string;
  no: number;
  kode: string;
  goalCode: GoalCode;
  goalName: string;
  indikatorKota: string;
  scopeTag: string;
  definisiOperasional: string;
  sumberData: string;
  tipeCapaian: string;
  satuan: SatuanType;
  bidang: BidangType;
  isActive: boolean;
  inactiveReason?: string;
  defPembilang: string | null;
  defPenyebut: string | null;
  baseline2024: Baseline2024;
  targets: Record<string, TargetValue>;
  realisasi: Record<string, RealisasiValue>;
}

export interface AppSettings {
  appName: string;
  instansi: string;
  sumberDataText: string;
  kota: string;
  tanggalSurat: string;
  jabatanPenandatangan: string;
  namaPenandatangan: string;
  nipPenandatangan: string;
  kopImageDataUrl: string | null;
  tteMode: TteMode;
  signatureAlign: SignatureAlign;
  bsreFooterText: string;
  activeInputPeriods: PeriodKey[];
  allowOperatorViewTarget: boolean;
}

export interface UserAccount {
  id: string;
  username: string;
  pin: string;
  displayName: string;
  role: UserRole;
  bidang: BidangType;
}

export interface SdgsDatabase {
  version: number;
  updatedAt: string;
  indicators: Indicator[];
  settings: AppSettings;
  users: UserAccount[];
}

export interface ExtensionIndicatorItem {
  no: number;
  kode: string;
  goalCode: GoalCode;
  goalName: string;
  indikatorKota: string;
  judul: string;
  definisiOperasional: string;
  satuan: SatuanType;
  bidang: BidangType;
  isActive: boolean;
  defPembilang: string | null;
  defPenyebut: string | null;
  pembilang: number | null;
  penyebut: number | null;
  qualitative: "Ada" | "Tidak Ada" | null;
  hasilRaw: number | string | null;
  hasilFormatted: string;
  isFilled: boolean;
  targetTahunIniFormatted: string;
  keterangan: string;
}

export interface ExtensionExportPayload {
  schema: "sip-sdgs-bkpsdm-extension-v1";
  exportedAt: string;
  instansi: string;
  periodKey: PeriodKey;
  periodLabel: string;
  totalIndicators: number;
  filledIndicators: number;
  items: ExtensionIndicatorItem[];
}
