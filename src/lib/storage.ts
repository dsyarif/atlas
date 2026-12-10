import seedIndicators from "@/data/seed-indicators.json";
import { getUnifiedKeterangan } from "@/lib/calculations";
import {
  AppSettings,
  Indicator,
  RealisasiValue,
  SdgsDatabase,
  UserAccount,
} from "@/types/sdgs";

const STORAGE_KEY = "sdgs_bkpsdm_db_v1";
const SESSION_KEY = "sdgs_bkpsdm_session_user_id_v1";

export const DEFAULT_SETTINGS: AppSettings = {
  appName: "ATLAS",
  instansi: "BKPSDM Kota Pekalongan",
  sumberDataText: "Sumber: Data diolah oleh BKPSDM Kota Pekalongan",
  kota: "Pekalongan",
  tanggalSurat: "2026-07-01",
  jabatanPenandatangan:
    "Kepala Badan Kepegawaian dan Pengembangan\nSumber Daya Manusia\nKota Pekalongan",
  namaPenandatangan: "RUSMANI BUDIHARJO, A.KS., M.M.",
  nipPenandatangan: "19720913 199803 1 001",
  kopImageDataUrl: null,
  tteMode: "srikandi",
  signatureAlign: "right-center",
  bsreFooterText:
    "Dokumen ini telah ditandatangani secara elektronik menggunakan sertifikat elektronik yang diterbitkan oleh Balai Besar Sertifikasi Elektronik (BSrE), Badan Siber dan Sandi Negara (BSSN).",
  activeInputPeriods: ["2026-S1"],
  allowOperatorViewTarget: true,
};

export const DEFAULT_USERS: UserAccount[] = [
  {
    id: "user-admin",
    username: "admin",
    pin: "1234",
    displayName: "Admin Renval",
    role: "admin",
    bidang: "Renval",
  },
  {
    id: "user-mp",
    username: "mp",
    pin: "1234",
    displayName: "Operator Bidang MP",
    role: "operator",
    bidang: "Bidang MP",
  },
  {
    id: "user-pip",
    username: "pip",
    pin: "1234",
    displayName: "Operator Bidang PIP",
    role: "operator",
    bidang: "Bidang PIP",
  },
  {
    id: "user-bangkom",
    username: "bangkom",
    pin: "1234",
    displayName: "Operator Bidang Bangkom",
    role: "operator",
    bidang: "Bidang Bangkom",
  },
  {
    id: "user-renval",
    username: "renval",
    pin: "1234",
    displayName: "Operator Renval",
    role: "operator",
    bidang: "Renval",
  },
];

export function normalizeIndicators(rawList: unknown[]): Indicator[] {
  return rawList.map((raw) => {
    const ind = raw as Partial<Indicator>;
    const normalizedRealisasi: Record<string, RealisasiValue> = {};
    if (ind.realisasi && typeof ind.realisasi === "object") {
      for (const [period, val] of Object.entries(ind.realisasi)) {
        if (!val) continue;
        normalizedRealisasi[period] = {
          ...val,
          keterangan: getUnifiedKeterangan(val),
        };
      }
    }
    return {
      ...(ind as Indicator),
      isActive: ind.isActive !== undefined ? Boolean(ind.isActive) : true,
      inactiveReason: ind.inactiveReason ?? "",
      realisasi: normalizedRealisasi,
    };
  });
}

const SEED_UPDATED_AT = "2026-07-01T00:00:00.000Z";

export function createSeedDatabase(): SdgsDatabase {
  const rawSeed = JSON.parse(JSON.stringify(seedIndicators)) as unknown[];
  return {
    version: 2,
    updatedAt: SEED_UPDATED_AT,
    indicators: normalizeIndicators(rawSeed),
    settings: { ...DEFAULT_SETTINGS },
    users: JSON.parse(JSON.stringify(DEFAULT_USERS)) as UserAccount[],
  };
}

/**
 * Storage adapter abstraction so LocalStorage can later be swapped
 * with a SupabaseStorageAdapter without touching UI components.
 */
export interface SdgsStorageAdapter {
  load(): SdgsDatabase;
  save(db: SdgsDatabase): void;
  reset(): SdgsDatabase;
}

class LocalStorageAdapter implements SdgsStorageAdapter {
  load(): SdgsDatabase {
    if (typeof window === "undefined") {
      return createSeedDatabase();
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seeded = createSeedDatabase();
        this.save(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw) as Partial<SdgsDatabase>;
      const fallback = createSeedDatabase();
      const rawAppName = parsed.settings?.appName?.trim();
      const migratedAppName =
        !rawAppName || rawAppName === "SIP-SDG's"
          ? DEFAULT_SETTINGS.appName
          : rawAppName;
      const mergedSettings: AppSettings = {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        appName: migratedAppName,
        signatureAlign:
          parsed.settings?.signatureAlign ?? DEFAULT_SETTINGS.signatureAlign,
        activeInputPeriods: Array.isArray(parsed.settings?.activeInputPeriods)
          ? parsed.settings.activeInputPeriods
          : DEFAULT_SETTINGS.activeInputPeriods,
        allowOperatorViewTarget:
          typeof parsed.settings?.allowOperatorViewTarget === "boolean"
            ? parsed.settings.allowOperatorViewTarget
            : DEFAULT_SETTINGS.allowOperatorViewTarget,
      };
      return {
        version: 2,
        updatedAt: parsed.updatedAt ?? fallback.updatedAt,
        indicators:
          Array.isArray(parsed.indicators) && parsed.indicators.length > 0
            ? normalizeIndicators(parsed.indicators)
            : fallback.indicators,
        settings: mergedSettings,
        users:
          Array.isArray(parsed.users) && parsed.users.length > 0
            ? parsed.users
            : fallback.users,
      };
    } catch {
      return createSeedDatabase();
    }
  }

  save(db: SdgsDatabase): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore quota errors cleanly
    }
  }

  reset(): SdgsDatabase {
    const seeded = createSeedDatabase();
    this.save(seeded);
    return seeded;
  }
}

export const storageAdapter: SdgsStorageAdapter = new LocalStorageAdapter();

export function loadSavedSessionUserId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function saveSessionUserId(userId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (userId) {
      window.localStorage.setItem(SESSION_KEY, userId);
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore
  }
}
