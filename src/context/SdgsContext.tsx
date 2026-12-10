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
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  fetchCloudDatabase,
  loadCloudSessionToken,
  rpcDeleteIndicator,
  rpcImportAll,
  rpcLogin,
  rpcLogout,
  rpcSaveIndicator,
  rpcSaveSettings,
  rpcToggleIndicator,
  rpcUpdateAccounts,
  rpcUpsertRealisasi,
  saveCloudSessionToken,
} from "@/lib/supabase-repo";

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
  dataSource: "supabase" | "local";
  isSyncing: boolean;
  refreshFromCloud: () => Promise<void>;
  db: SdgsDatabase;
  currentUser: UserAccount | null;
  activePeriod: PeriodKey;
  setActivePeriod: (period: PeriodKey) => void;
  login: (
    username: string,
    pin: string
  ) => Promise<{ ok: boolean; error?: string }>;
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
  const [dataSource] = useState<"supabase" | "local">(
    isSupabaseConfigured ? "supabase" : "local"
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [db, setDb] = useState<SdgsDatabase>(() => createSeedDatabase());
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [cloudUser, setCloudUser] = useState<UserAccount | null>(null);
  const [cloudToken, setCloudToken] = useState<string | null>(null);
  const [activePeriod, setActivePeriod] = useState<PeriodKey>("2026-S1");
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback(
    (text: string, type: "success" | "error" | "info" = "success") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToast({ id, type, text });
      setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3400);
    },
    []
  );

  const loadCloud = useCallback(
    async (tokenOverride?: string | null) => {
      const token =
        tokenOverride !== undefined ? tokenOverride : loadCloudSessionToken();
      setIsSyncing(true);
      try {
        const res = await fetchCloudDatabase(token);
        setDb(res.db);
        setCloudUser(res.verifiedUser);
        setCloudToken(res.verifiedUser ? token : null);
        setCurrentUserId(res.verifiedUser?.id ?? null);
        if (res.db.settings.activeInputPeriods.length > 0) {
          setActivePeriod((prev) =>
            res.db.settings.activeInputPeriods.includes(prev)
              ? prev
              : res.db.settings.activeInputPeriods[0]
          );
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Gagal memuat data dari Supabase.";
        notify(msg, "error");
      } finally {
        setIsSyncing(false);
        setHydrated(true);
      }
    },
    [notify]
  );

  useEffect(() => {
    if (isSupabaseConfigured) {
      void loadCloud();
      return;
    }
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
  }, [loadCloud]);

  const refreshFromCloud = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    await loadCloud(cloudToken);
    notify("Data berhasil disinkronkan dari Supabase.", "info");
  }, [cloudToken, loadCloud, notify]);

  const commitLocalDb = useCallback(
    (updater: (prev: SdgsDatabase) => SdgsDatabase) => {
      setDb((prev) => {
        const next = {
          ...updater(prev),
          updatedAt: new Date().toISOString(),
        };
        if (!isSupabaseConfigured) {
          storageAdapter.save(next);
        }
        return next;
      });
    },
    []
  );

  const currentUser = isSupabaseConfigured
    ? cloudUser
    : db.users.find((u) => u.id === currentUserId) ?? null;

  const login = useCallback(
    async (username: string, pin: string) => {
      if (isSupabaseConfigured) {
        const res = await rpcLogin(username, pin);
        if (!res.ok || !res.token || !res.user) {
          return {
            ok: false,
            error: res.error ?? "Username atau PIN tidak sesuai.",
          };
        }
        saveCloudSessionToken(res.token);
        setCloudToken(res.token);
        setCloudUser(res.user);
        setCurrentUserId(res.user.id);
        await loadCloud(res.token);
        notify(`Selamat datang, ${res.user.displayName}`, "success");
        return { ok: true };
      }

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
    [db.users, db.settings.activeInputPeriods, loadCloud, notify]
  );

  const logout = useCallback(() => {
    if (isSupabaseConfigured) {
      const tok = cloudToken;
      saveCloudSessionToken(null);
      setCloudToken(null);
      setCloudUser(null);
      setCurrentUserId(null);
      void rpcLogout(tok);
      return;
    }
    setCurrentUserId(null);
    saveSessionUserId(null);
  }, [cloudToken]);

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

  const handleCloudError = useCallback(
    (err: unknown) => {
      const msg =
        err instanceof Error ? err.message : "Gagal menyimpan ke Supabase.";
      notify(msg, "error");
      void loadCloud(cloudToken);
    },
    [cloudToken, loadCloud, notify]
  );

  const toggleInputPeriod = useCallback(
    (periodKey: PeriodKey) => {
      if (currentUser?.role !== "admin") return;
      const exists = db.settings.activeInputPeriods.includes(periodKey);
      const nextPeriods = exists
        ? db.settings.activeInputPeriods.filter((p) => p !== periodKey)
        : [...db.settings.activeInputPeriods, periodKey];

      commitLocalDb((prev) => ({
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

      if (isSupabaseConfigured && cloudToken) {
        void rpcSaveSettings(cloudToken, {
          activeInputPeriods: nextPeriods,
        }).catch(handleCloudError);
      }
    },
    [
      cloudToken,
      commitLocalDb,
      currentUser?.role,
      db.settings.activeInputPeriods,
      handleCloudError,
      notify,
    ]
  );

  const toggleIndicatorActive = useCallback(
    (indicatorId: string, isActive: boolean, inactiveReason = "") => {
      if (currentUser?.role !== "admin") return;
      commitLocalDb((prev) => ({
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

      if (isSupabaseConfigured && cloudToken) {
        void rpcToggleIndicator(
          cloudToken,
          indicatorId,
          isActive,
          inactiveReason
        ).catch(handleCloudError);
      }
    },
    [
      cloudToken,
      commitLocalDb,
      currentUser?.role,
      handleCloudError,
      notify,
    ]
  );

  const updateRealisasi = useCallback(
    (indicatorId: string, periodKey: PeriodKey, value: RealisasiValue) => {
      const cleanNote = value.keterangan ?? "";
      commitLocalDb((prev) => ({
        ...prev,
        indicators: prev.indicators.map((ind) => {
          if (ind.id !== indicatorId) return ind;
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

      if (isSupabaseConfigured && cloudToken) {
        void rpcUpsertRealisasi(cloudToken, [
          {
            indicatorId,
            periodKey,
            pembilang: value.pembilang,
            penyebut: value.penyebut,
            qualitative: value.qualitative ?? null,
            keterangan: cleanNote,
          },
        ]).catch(handleCloudError);
      }
    },
    [
      cloudToken,
      commitLocalDb,
      currentUser?.displayName,
      handleCloudError,
      notify,
    ]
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
      commitLocalDb((prev) => {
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

      if (isSupabaseConfigured && cloudToken) {
        void rpcUpsertRealisasi(
          cloudToken,
          updates.map((u) => ({
            indicatorId: u.indicatorId,
            periodKey: u.periodKey,
            pembilang: u.value.pembilang,
            penyebut: u.value.penyebut,
            qualitative: u.value.qualitative ?? null,
            keterangan: u.value.keterangan ?? "",
          }))
        ).catch(handleCloudError);
      }
    },
    [
      cloudToken,
      commitLocalDb,
      currentUser?.displayName,
      handleCloudError,
      notify,
    ]
  );

  const updateTarget = useCallback(
    (indicatorId: string, year: string, value: TargetValue) => {
      let updatedInd: Indicator | null = null;
      commitLocalDb((prev) => ({
        ...prev,
        indicators: prev.indicators.map((ind) => {
          if (ind.id !== indicatorId) return ind;
          updatedInd = {
            ...ind,
            targets: {
              ...ind.targets,
              [year]: value,
            },
          };
          return updatedInd;
        }),
      }));
      notify(`Target tahun ${year} diperbarui.`);

      if (isSupabaseConfigured && cloudToken && updatedInd) {
        const targetInd = updatedInd as Indicator;
        void rpcSaveIndicator(cloudToken, targetInd, {
          [year]: value,
        }).catch(handleCloudError);
      }
    },
    [cloudToken, commitLocalDb, handleCloudError, notify]
  );

  const addIndicator = useCallback(
    (indicator: Omit<Indicator, "id" | "no">) => {
      const nextNo =
        db.indicators.reduce((max, item) => Math.max(max, item.no), 0) + 1;
      const newItem: Indicator = {
        ...indicator,
        isActive: indicator.isActive ?? true,
        id: `ind-${Date.now()}`,
        no: nextNo,
      };
      commitLocalDb((prev) => ({
        ...prev,
        indicators: [...prev.indicators, newItem],
      }));
      notify("Indikator baru berhasil ditambahkan.");

      if (isSupabaseConfigured && cloudToken) {
        void rpcSaveIndicator(cloudToken, newItem, newItem.targets).catch(
          handleCloudError
        );
      }
    },
    [cloudToken, commitLocalDb, db.indicators, handleCloudError, notify]
  );

  const updateIndicator = useCallback(
    (indicatorId: string, patch: Partial<Indicator>) => {
      let merged: Indicator | null = null;
      commitLocalDb((prev) => ({
        ...prev,
        indicators: prev.indicators.map((ind) => {
          if (ind.id !== indicatorId) return ind;
          merged = { ...ind, ...patch };
          return merged;
        }),
      }));
      notify("Data indikator diperbarui.");

      if (isSupabaseConfigured && cloudToken && merged) {
        const targetInd = merged as Indicator;
        void rpcSaveIndicator(cloudToken, targetInd, targetInd.targets).catch(
          handleCloudError
        );
      }
    },
    [cloudToken, commitLocalDb, handleCloudError, notify]
  );

  const deleteIndicator = useCallback(
    (indicatorId: string) => {
      commitLocalDb((prev) => {
        const remaining = prev.indicators
          .filter((ind) => ind.id !== indicatorId)
          .map((ind, idx) => ({ ...ind, no: idx + 1 }));
        return {
          ...prev,
          indicators: remaining,
        };
      });
      notify("Indikator dihapus.", "info");

      if (isSupabaseConfigured && cloudToken) {
        void rpcDeleteIndicator(cloudToken, indicatorId).catch(
          handleCloudError
        );
      }
    },
    [cloudToken, commitLocalDb, handleCloudError, notify]
  );

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      commitLocalDb((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          ...patch,
        },
      }));
      notify("Pengaturan sistem disimpan.");

      if (isSupabaseConfigured && cloudToken) {
        void rpcSaveSettings(cloudToken, patch).catch(handleCloudError);
      }
    },
    [cloudToken, commitLocalDb, handleCloudError, notify]
  );

  const updateUsers = useCallback(
    (users: UserAccount[]) => {
      commitLocalDb((prev) => ({
        ...prev,
        users,
      }));
      notify("Daftar akun & PIN berhasil diperbarui.");

      if (isSupabaseConfigured && cloudToken) {
        void rpcUpdateAccounts(cloudToken, users)
          .then(() => loadCloud(cloudToken))
          .catch(handleCloudError);
      }
    },
    [cloudToken, commitLocalDb, handleCloudError, loadCloud, notify]
  );

  const importDatabase = useCallback(
    (indicators: Indicator[], settings?: AppSettings) => {
      const normalized = normalizeIndicators(indicators);
      commitLocalDb((prev) => ({
        ...prev,
        indicators: normalized,
        settings: settings ? { ...prev.settings, ...settings } : prev.settings,
      }));
      notify(`Berhasil mengimpor ${indicators.length} indikator.`);

      if (isSupabaseConfigured && cloudToken) {
        void rpcImportAll(cloudToken, normalized, settings)
          .then(() => loadCloud(cloudToken))
          .catch(handleCloudError);
      }
    },
    [cloudToken, commitLocalDb, handleCloudError, loadCloud, notify]
  );

  const resetDatabase = useCallback(() => {
    const seeded = createSeedDatabase();
    if (isSupabaseConfigured && cloudToken) {
      setDb((prev) => ({
        ...seeded,
        users: prev.users,
      }));
      notify("Mengembalikan database Supabase ke data awal Excel...", "info");
      void rpcImportAll(cloudToken, seeded.indicators, seeded.settings)
        .then(() => loadCloud(cloudToken))
        .catch(handleCloudError);
      return;
    }

    const reset = storageAdapter.reset();
    setDb(reset);
    notify("Database dikembalikan ke data awal Excel BKPSDM.", "info");
  }, [cloudToken, handleCloudError, loadCloud, notify]);

  return (
    <SdgsContext.Provider
      value={{
        hydrated,
        dataSource,
        isSyncing,
        refreshFromCloud,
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
