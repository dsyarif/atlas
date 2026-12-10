import { supabase } from "@/lib/supabase";
import { DEFAULT_SETTINGS } from "@/lib/storage";
import {
  AppSettings,
  Baseline2024,
  BidangType,
  GoalCode,
  Indicator,
  PeriodKey,
  RealisasiValue,
  SatuanType,
  SdgsDatabase,
  SignatureAlign,
  TargetValue,
  TteMode,
  UserAccount,
  UserRole,
} from "@/types/sdgs";

const CLOUD_TOKEN_KEY = "atlas_supabase_token_v1";

export function loadCloudSessionToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(CLOUD_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveCloudSessionToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.localStorage.setItem(CLOUD_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(CLOUD_TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

interface SettingsRow {
  app_name: string;
  instansi: string;
  sumber_data_text: string;
  kota: string;
  tanggal_surat: string;
  jabatan_penandatangan: string;
  nama_penandatangan: string;
  nip_penandatangan: string;
  kop_image_data_url: string | null;
  tte_mode: TteMode;
  signature_align: SignatureAlign;
  bsre_footer_text: string;
  active_input_periods: PeriodKey[];
  allow_operator_view_target: boolean;
  updated_at: string;
}

interface IndicatorRow {
  id: string;
  no: number;
  kode: string;
  goal_code: GoalCode;
  goal_name: string;
  indikator_kota: string;
  scope_tag: string;
  definisi_operasional: string;
  sumber_data: string;
  tipe_capaian: string;
  satuan: SatuanType;
  bidang: BidangType;
  is_active: boolean;
  inactive_reason: string;
  def_pembilang: string | null;
  def_penyebut: string | null;
  baseline_2024: Baseline2024 | null;
}

interface TargetRow {
  indicator_id: string;
  year: number;
  pembilang: number | string | null;
  penyebut: number | string | null;
  qualitative: "Ada" | "Tidak Ada" | null;
}

interface RealisasiRow {
  indicator_id: string;
  period_key: string;
  pembilang: number | string | null;
  penyebut: number | string | null;
  qualitative: "Ada" | "Tidak Ada" | null;
  keterangan: string;
  updated_by: string;
  updated_at: string;
}

function toNullableNumber(v: number | string | null | undefined): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export async function fetchCloudDatabase(sessionToken: string | null): Promise<{
  db: SdgsDatabase;
  verifiedUser: UserAccount | null;
  accountsList: UserAccount[];
}> {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi.");
  }

  const [settingsRes, indRes, targetRes, realRes] = await Promise.all([
    supabase.from("atlas_settings").select("*").eq("id", 1).maybeSingle(),
    supabase
      .from("atlas_indicators")
      .select("*")
      .order("no", { ascending: true }),
    supabase.from("atlas_targets").select("*"),
    supabase.from("atlas_realisasi").select("*"),
  ]);

  if (settingsRes.error) throw new Error(settingsRes.error.message);
  if (indRes.error) throw new Error(indRes.error.message);
  if (targetRes.error) throw new Error(targetRes.error.message);
  if (realRes.error) throw new Error(realRes.error.message);

  const sRow = settingsRes.data as SettingsRow | null;
  const settings: AppSettings = sRow
    ? {
        appName: sRow.app_name || DEFAULT_SETTINGS.appName,
        instansi: sRow.instansi,
        sumberDataText: sRow.sumber_data_text,
        kota: sRow.kota,
        tanggalSurat: sRow.tanggal_surat,
        jabatanPenandatangan: sRow.jabatan_penandatangan,
        namaPenandatangan: sRow.nama_penandatangan,
        nipPenandatangan: sRow.nip_penandatangan,
        kopImageDataUrl: sRow.kop_image_data_url,
        tteMode: sRow.tte_mode,
        signatureAlign: sRow.signature_align ?? "right-center",
        bsreFooterText: sRow.bsre_footer_text ?? "",
        activeInputPeriods: Array.isArray(sRow.active_input_periods)
          ? sRow.active_input_periods
          : DEFAULT_SETTINGS.activeInputPeriods,
        allowOperatorViewTarget:
          typeof sRow.allow_operator_view_target === "boolean"
            ? sRow.allow_operator_view_target
            : true,
      }
    : { ...DEFAULT_SETTINGS };

  const targetsByInd = new Map<string, Record<string, TargetValue>>();
  for (const t of (targetRes.data ?? []) as TargetRow[]) {
    if (!targetsByInd.has(t.indicator_id)) {
      targetsByInd.set(t.indicator_id, {});
    }
    targetsByInd.get(t.indicator_id)![String(t.year)] = {
      pembilang: toNullableNumber(t.pembilang),
      penyebut: toNullableNumber(t.penyebut),
      qualitative: t.qualitative ?? null,
    };
  }

  const realByInd = new Map<string, Record<string, RealisasiValue>>();
  for (const r of (realRes.data ?? []) as RealisasiRow[]) {
    if (!realByInd.has(r.indicator_id)) {
      realByInd.set(r.indicator_id, {});
    }
    realByInd.get(r.indicator_id)![r.period_key] = {
      pembilang: toNullableNumber(r.pembilang),
      penyebut: toNullableNumber(r.penyebut),
      qualitative: r.qualitative ?? null,
      keterangan: r.keterangan ?? "",
      updatedBy: r.updated_by ?? "",
      updatedAt: r.updated_at,
    };
  }

  const indicators: Indicator[] = ((indRes.data ?? []) as IndicatorRow[]).map(
    (row) => ({
      id: row.id,
      no: row.no,
      kode: row.kode,
      goalCode: row.goal_code,
      goalName: row.goal_name,
      indikatorKota: row.indikator_kota,
      scopeTag: row.scope_tag ?? "-- Global --",
      definisiOperasional: row.definisi_operasional,
      sumberData: row.sumber_data ?? "BKPSDM",
      tipeCapaian: row.tipe_capaian ?? "Semakin Tinggi Semakin Baik",
      satuan: row.satuan,
      bidang: row.bidang,
      isActive: row.is_active ?? true,
      inactiveReason: row.inactive_reason ?? "",
      defPembilang: row.def_pembilang ?? null,
      defPenyebut: row.def_penyebut ?? null,
      baseline2024: row.baseline_2024 ?? {
        target2024: null,
        capaian2024: null,
        pembilang2024: null,
        penyebut2024: null,
        koreksiPembilang2024: null,
        koreksiPenyebut2024: null,
      },
      targets: targetsByInd.get(row.id) ?? {},
      realisasi: realByInd.get(row.id) ?? {},
    })
  );

  let verifiedUser: UserAccount | null = null;
  let accountsList: UserAccount[] = [];

  if (sessionToken) {
    const verifyRes = await supabase.rpc("atlas_verify_session", {
      p_token: sessionToken,
    });
    if (!verifyRes.error && verifyRes.data?.user) {
      const u = verifyRes.data.user as {
        id: string;
        username: string;
        displayName: string;
        role: UserRole;
        bidang: BidangType;
      };
      verifiedUser = {
        id: u.id,
        username: u.username,
        pin: "",
        displayName: u.displayName,
        role: u.role,
        bidang: u.bidang,
      };
      if (verifiedUser.role === "admin") {
        const listRes = await supabase.rpc("atlas_admin_list_accounts", {
          p_token: sessionToken,
        });
        if (!listRes.error && Array.isArray(listRes.data)) {
          accountsList = listRes.data as UserAccount[];
        }
      } else {
        accountsList = [verifiedUser];
      }
    } else {
      saveCloudSessionToken(null);
    }
  }

  return {
    db: {
      version: 2,
      updatedAt: sRow?.updated_at ?? "2026-07-01T00:00:00.000Z",
      indicators,
      settings,
      users: accountsList,
    },
    verifiedUser,
    accountsList,
  };
}

export async function rpcLogin(
  username: string,
  pin: string
): Promise<{
  ok: boolean;
  token?: string;
  user?: UserAccount;
  error?: string;
}> {
  if (!supabase) return { ok: false, error: "Supabase belum dikonfigurasi." };
  const { data, error } = await supabase.rpc("atlas_login", {
    p_username: username,
    p_pin: pin,
  });
  if (error) return { ok: false, error: error.message };
  if (!data?.ok) {
    return {
      ok: false,
      error: data?.error ?? "Username atau PIN tidak sesuai.",
    };
  }
  const u = data.user as {
    id: string;
    username: string;
    displayName: string;
    role: UserRole;
    bidang: BidangType;
  };
  return {
    ok: true,
    token: data.token as string,
    user: {
      id: u.id,
      username: u.username,
      pin: "",
      displayName: u.displayName,
      role: u.role,
      bidang: u.bidang,
    },
  };
}

export async function rpcLogout(token: string | null): Promise<void> {
  if (!supabase || !token) return;
  await supabase.rpc("atlas_logout", { p_token: token });
}

export async function rpcUpsertRealisasi(
  token: string,
  updates: {
    indicatorId: string;
    periodKey: PeriodKey;
    pembilang: number | null;
    penyebut: number | null;
    qualitative?: "Ada" | "Tidak Ada" | null;
    keterangan?: string;
  }[]
) {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
  const { error } = await supabase.rpc("atlas_upsert_realisasi", {
    p_token: token,
    p_updates: updates,
  });
  if (error) throw new Error(error.message);
}

export async function rpcSaveSettings(
  token: string,
  settings: Partial<AppSettings>
) {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
  const { error } = await supabase.rpc("atlas_admin_save_settings", {
    p_token: token,
    p_settings: settings,
  });
  if (error) throw new Error(error.message);
}

export async function rpcSaveIndicator(
  token: string,
  indicator: Partial<Indicator>,
  targets?: Record<string, TargetValue>
) {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
  const { data, error } = await supabase.rpc("atlas_admin_save_indicator", {
    p_token: token,
    p_indicator: indicator,
    p_targets: targets ?? null,
  });
  if (error) throw new Error(error.message);
  return data as { ok: boolean; id: string };
}

export async function rpcToggleIndicator(
  token: string,
  indicatorId: string,
  isActive: boolean,
  reason = ""
) {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
  const { error } = await supabase.rpc("atlas_admin_toggle_indicator", {
    p_token: token,
    p_indicator_id: indicatorId,
    p_is_active: isActive,
    p_reason: reason,
  });
  if (error) throw new Error(error.message);
}

export async function rpcDeleteIndicator(token: string, indicatorId: string) {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
  const { error } = await supabase.rpc("atlas_admin_delete_indicator", {
    p_token: token,
    p_indicator_id: indicatorId,
  });
  if (error) throw new Error(error.message);
}

export async function rpcUpdateAccounts(token: string, users: UserAccount[]) {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
  const { error } = await supabase.rpc("atlas_admin_update_accounts", {
    p_token: token,
    p_accounts: users,
  });
  if (error) throw new Error(error.message);
}

export async function rpcImportAll(
  token: string,
  indicators: Indicator[],
  settings?: AppSettings
) {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
  const { error } = await supabase.rpc("atlas_admin_import_all", {
    p_token: token,
    p_indicators: indicators,
    p_settings: settings ?? null,
  });
  if (error) throw new Error(error.message);
}
