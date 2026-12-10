"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  AppSettings,
  Indicator,
  PeriodKey,
  RealisasiValue,
  SdgsDatabase,
  TargetValue,
  UserAccount,
} from "@/types/sdgs";
import {
  createSeedDatabase,
  loadSavedSessionUserId,
  normalizeIndicators,
  saveSessionUserId,
  storageAdapter,
} from "@/lib/storage";
import { formatPeriodLabel } from "@/lib/calculations";

interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  text: string;
}

interface EditPermission {
  allowed: boolean;
  reason?: string;
}

interface SdgsContextValue {
  hydrated: boolean;
  db: SdgsDatabase;
  currentUser: UserAccount | null;
  activePeriod: PeriodKey;
  setActivePeriod: (period: PeriodKey) => void;
  login: (username: string, pin: string) => { ok: boolean; error?: string };
  logout: () => void;
  isPeriodActiveForInput: (periodKey: PeriodKey) => boolean;
  canAccessRoute: (pathname: string) => boolean;
  canEditIndicatorInPeriod: (
    indicator: Indicator,
    periodKey: PeriodKey
  ) => EditPermission;
  toggleInputPeriod: (periodKey: PeriodKey) => void;
  toggleIndicatorActive: (
    indicatorId: string,
    isActive: boolean,
    inactiveReason?: string
  ) => void;
  updateRealisasi: (
    indicatorId: string,
    periodKey: PeriodKey,
    value: RealisasiValue
  ) => void;
  batchUpdateRealisasi: (
    updates: {
      indicatorId: string;
      periodKey: PeriodKey;
      value: RealisasiValue;
    }[]
  ) => void;
  updateTarget: (indicatorId: string, year: string, value: TargetValue) => void;
  addIndicator: (indicator: Omit<Indicator, "id" | "no">) => void;
  updateIndicator: (indicatorId: string, patch: Partial<Indicator>) => void;
  deleteIndicator: (indicatorId: string) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  updateUsers: (users: UserAccount[]) => void;
  importDatabase: (indicators: Indicator[], settings?: AppSettings) => void;
  resetDatabase: () => void;
  toast: ToastMessage | null;
  notify: (text: string, type?: "success" | "error" | "info") => void;
}

const SdgsContext = createContext<SdgsContextValue | null>(null);

export function SdgsProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [db, setDb] = useState<SdgsDatabase>(() => createSeedDatabase());
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [activePeriod, setActivePeriod] = useState<PeriodKey>("2026-S1");
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    const loaded = storageAdapter.load();
    setDb(loaded);
    if (loaded.settings.activeInputPeriods.length > 0) {
      setActivePeriod(loaded.settings.activeInputPeriods[0]);
    }
    const savedUid = loadSavedSessionUserId();
    if (savedUid && loaded.users.some((u) => u.id === savedUid)) {
      setCurrentUserId(savedUid);
    }
    setHydrated(true);
  }, []);

  const notify = useCallback(
    (text: string, type: "success" | "error" | "info" = "success") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToast({ id, type, text });
      setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3200);
    },
    []
  );

  const commitDb = useCallback((updater: (prev: SdgsDatabase) => SdgsDatabase) => {
    setDb((prev) => {
      const next = {
        ...updater(prev),
        updatedAt: new Date().toISOString(),
      };
      storageAdapter.save(next);
      return next;
    });
  }, []);

  const currentUser = db.users.find((u) => u.id === currentUserId) ?? null;

  const login = useCallback(
    (username: string, pin: string) => {
      const normalized = username.trim().toLowerCase();
      const found = db.users.find(
        (u) => u.username.toLowerCase() === normalized && u.pin === pin.trim()
      );
      if (!found) {
        return { ok: false, error: "Username atau PIN tidak sesuai." };
      }
      setCurrentUserId(found.id);
      saveSessionUserId(found.id);
      if (
        found.role === "operator" &&
        db.settings.activeInputPeriods.length > 0
      ) {
        setActivePeriod(db.settings.activeInputPeriods[0]);
      }
      notify(`Selamat datang, ${found.displayName}`, "success");
      return { ok: true };
    },
    [db.users, db.settings.activeInputPeriods, notify]
  );

  const logout = useCallback(() => {
    setCurrentUserId(null);
    saveSessionUserId(null);
  }, []);

  const isPeriodActiveForInput = useCallback(
    (periodKey: PeriodKey) => {
      return db.settings.activeInputPeriods.includes(periodKey);
    },
    [db.settings.activeInputPeriods]
  );

  const canAccessRoute = useCallback(
    (pathname: string) => {
      if (!currentUser) return false;
      if (currentUser.role === "admin") return true;
      if (pathname === "/" || pathname.startsWith("/realisasi")) return true;
      if (pathname.startsWith("/target")) {
        return db.settings.allowOperatorViewTarget;
      }
      return false;
    },
    [currentUser, db.settings.allowOperatorViewTarget]
  );

  const canEditIndicatorInPeriod = useCallback(
    (indicator: Indicator, periodKey: PeriodKey): EditPermission => {
      if (!currentUser) return { allowed: false, reason: "Belum masuk" };
      if (!indicator.isActive) {
        return {
          allowed: false,
          reason: indicator.inactiveReason?.trim()
            ? `Nonaktif: ${indicator.inactiveReason}`
            : "Indikator nonaktif / tidak relevan",
        };
      }
      if (currentUser.role === "admin") {
        return { allowed: true };
      }
      if (indicator.bidang !== currentUser.bidang) {
        return { allowed: false, reason: `Khusus ${indicator.bidang}` };
      }
      if (!db.settings.activeInputPeriods.includes(periodKey)) {
        return { allowed: false, reason: "Periode ditutup oleh Admin" };
      }
      return { allowed: true };
    },
    [currentUser, db.settings.activeInputPeriods]
  );

  const toggleInputPeriod = useCallback(
    (periodKey: PeriodKey) => {
      if (currentUser?.role !== "admin") return;
      const exists = db.settings.activeInputPeriods.includes(periodKey);
      const nextPeriods = exists
        ? db.settings.activeInputPeriods.filter((p) => p !== periodKey)
        : [...db.settings.activeInputPeriods, periodKey];

      commitDb((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          activeInputPeriods: nextPeriods,
        },
      }));
      notify(
        exists
          ? `Periode ${formatPeriodLabel(periodKey)} ditutup untuk operator.`
          : `Periode ${formatPeriodLabel(periodKey)} dibuka untuk penginputan.`,
        "info"
      );
    },
    [commitDb, currentUser?.role, db.settings.activeInputPeriods, notify]
  );

  const toggleIndicatorActive = useCallback(
    (indicatorId: string, isActive: boolean, inactiveReason = "") => {
      if (currentUser?.role !== "admin") return;
      commitDb((prev) => ({
        ...prev,
        indicators: prev.indicators.map((ind) =>
          ind.id === indicatorId
            ? {
                ...ind,
                isActive,
                inactiveReason: isActive ? "" : inactiveReason.trim(),
              }
            : ind
        ),
      }));
      notify(
        isActive
          ? "Indikator diaktifkan kembali."
          : "Indikator ditandai tidak aktif / tidak relevan.",
        "info"
      );
    },
    [commitDb, currentUser?.role, notify]
  );

  const updateRealisasi = useCallback(
    (indicatorId: string, periodKey: PeriodKey, value: RealisasiValue) => {
      commitDb((prev) => ({
        ...prev,
        indicators: prev.indicators.map((ind) => {
          if (ind.id !== indicatorId) return ind;
          const cleanNote = value.keterangan ?? "";
          return {
            ...ind,
            realisasi: {
              ...ind.realisasi,
              [periodKey]: {
                pembilang: value.pembilang,
                penyebut: value.penyebut,
                qualitative: value.qualitative ?? null,
                keterangan: cleanNote,
                updatedAt: new Date().toISOString(),
                updatedBy: currentUser?.displayName ?? "Pengguna",
              },
            },
          };
        }),
      }));
      notify("Data realisasi berhasil disimpan.");
    },
    [commitDb, currentUser?.displayName, notify]
  );

  const batchUpdateRealisasi = useCallback(
    (
      updates: {
        indicatorId: string;
        periodKey: PeriodKey;
        value: RealisasiValue;
      }[]
    ) => {
      if (updates.length === 0) return;
      commitDb((prev) => {
        const byId = new Map(updates.map((u) => [u.indicatorId, u]));
        return {
          ...prev,
          indicators: prev.indicators.map((ind) => {
            const u = byId.get(ind.id);
            if (!u) return ind;
            return {
              ...ind,
              realisasi: {
                ...ind.realisasi,
                [u.periodKey]: {
                  pembilang: u.value.pembilang,
                  penyebut: u.value.penyebut,
                  qualitative: u.value.qualitative ?? null,
                  keterangan: u.value.keterangan ?? "",
                  updatedAt: new Date().toISOString(),
                  updatedBy: currentUser?.displayName ?? "Pengguna",
                },
              },
            };
          }),
        };
      });
      notify(`${updates.length} indikator berhasil disimpan.`);
    },
    [commitDb, currentUser?.displayName, notify]
  );

  const updateTarget = useCallback(
    (indicatorId: string, year: string, value: TargetValue) => {
      commitDb((prev) => ({
        ...prev,
        indicators: prev.indicators.map((ind) => {
          if (ind.id !== indicatorId) return ind;
          return {
            ...ind,
            targets: {
              ...ind.targets,
              [year]: value,
            },
          };
        }),
      }));
      notify(`Target tahun ${year} diperbarui.`);
    },
    [commitDb, notify]
  );

  const addIndicator = useCallback(
    (indicator: Omit<Indicator, "id" | "no">) => {
      commitDb((prev) => {
        const nextNo =
          prev.indicators.reduce((max, item) => Math.max(max, item.no), 0) + 1;
        const newItem: Indicator = {
          ...indicator,
          isActive: indicator.isActive ?? true,
          id: `ind-${Date.now()}`,
          no: nextNo,
        };
        return {
          ...prev,
          indicators: [...prev.indicators, newItem],
        };
      });
      notify("Indikator baru berhasil ditambahkan.");
    },
    [commitDb, notify]
  );

  const updateIndicator = useCallback(
    (indicatorId: string, patch: Partial<Indicator>) => {
      commitDb((prev) => ({
        ...prev,
        indicators: prev.indicators.map((ind) =>
          ind.id === indicatorId ? { ...ind, ...patch } : ind
        ),
      }));
      notify("Data indikator diperbarui.");
    },
    [commitDb, notify]
  );

  const deleteIndicator = useCallback(
    (indicatorId: string) => {
      commitDb((prev) => {
        const remaining = prev.indicators
          .filter((ind) => ind.id !== indicatorId)
          .map((ind, idx) => ({ ...ind, no: idx + 1 }));
        return {
          ...prev,
          indicators: remaining,
        };
      });
      notify("Indikator dihapus.", "info");
    },
    [commitDb, notify]
  );

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      commitDb((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          ...patch,
        },
      }));
      notify("Pengaturan sistem disimpan.");
    },
    [commitDb, notify]
  );

  const updateUsers = useCallback(
    (users: UserAccount[]) => {
      commitDb((prev) => ({
        ...prev,
        users,
      }));
      notify("Daftar akun & PIN berhasil diperbarui.");
    },
    [commitDb, notify]
  );

  const importDatabase = useCallback(
    (indicators: Indicator[], settings?: AppSettings) => {
      commitDb((prev) => ({
        ...prev,
        indicators: normalizeIndicators(indicators),
        settings: settings ? { ...prev.settings, ...settings } : prev.settings,
      }));
      notify(`Berhasil mengimpor ${indicators.length} indikator.`);
    },
    [commitDb, notify]
  );

  const resetDatabase = useCallback(() => {
    const reset = storageAdapter.reset();
    setDb(reset);
    notify("Database dikembalikan ke data awal Excel BKPSDM.", "info");
  }, [notify]);

  return (
    <SdgsContext.Provider
      value={{
        hydrated,
        db,
        currentUser,
        activePeriod,
        setActivePeriod,
        login,
        logout,
        isPeriodActiveForInput,
        canAccessRoute,
        canEditIndicatorInPeriod,
        toggleInputPeriod,
        toggleIndicatorActive,
        updateRealisasi,
        batchUpdateRealisasi,
        updateTarget,
        addIndicator,
        updateIndicator,
        deleteIndicator,
        updateSettings,
        updateUsers,
        importDatabase,
        resetDatabase,
        toast,
        notify,
      }}
    >
      {children}
    </SdgsContext.Provider>
  );
}

export function useSdgs() {
  const ctx = useContext(SdgsContext);
  if (!ctx) {
    throw new Error("useSdgs must be used inside SdgsProvider");
  }
  return ctx;
}
