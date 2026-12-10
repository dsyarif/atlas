"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  CalendarCheck,
  FileSignature,
  Image as ImageIcon,
  RotateCcw,
  Save,
  Shield,
  Users,
} from "lucide-react";
import { useSdgs } from "@/context/SdgsContext";
import { BIDANG_OPTIONS, PERIOD_OPTIONS } from "@/lib/calculations";
import { BidangType, SignatureAlign, TteMode, UserAccount } from "@/types/sdgs";

export default function PengaturanPage() {
  const {
    db,
    dataSource,
    currentUser,
    isPeriodActiveForInput,
    toggleInputPeriod,
    updateSettings,
    updateUsers,
    resetDatabase,
    notify,
  } = useSdgs();

  const isAdmin = currentUser?.role === "admin";

  const [appName, setAppName] = useState(db.settings.appName);
  const [instansi, setInstansi] = useState(db.settings.instansi);
  const [sumberDataText, setSumberDataText] = useState(
    db.settings.sumberDataText
  );
  const [kota, setKota] = useState(db.settings.kota);
  const [tanggalSurat, setTanggalSurat] = useState(db.settings.tanggalSurat);
  const [jabatan, setJabatan] = useState(db.settings.jabatanPenandatangan);
  const [nama, setNama] = useState(db.settings.namaPenandatangan);
  const [nip, setNip] = useState(db.settings.nipPenandatangan);
  const [tteMode, setTteMode] = useState<TteMode>(db.settings.tteMode);
  const [signatureAlign, setSignatureAlign] = useState<SignatureAlign>(
    db.settings.signatureAlign ?? "right-center"
  );
  const [bsreFooter, setBsreFooter] = useState(db.settings.bsreFooterText);
  const [kopPreview, setKopPreview] = useState<string | null>(
    db.settings.kopImageDataUrl
  );
  const [allowOperatorViewTarget, setAllowOperatorViewTarget] = useState<boolean>(
    db.settings.allowOperatorViewTarget
  );

  const [usersDraft, setUsersDraft] = useState<UserAccount[]>(
    JSON.parse(JSON.stringify(db.users))
  );

  // Sync draft states when db changes (e.g. after reset or import)
  useEffect(() => {
    setAppName(db.settings.appName);
    setInstansi(db.settings.instansi);
    setSumberDataText(db.settings.sumberDataText);
    setKota(db.settings.kota);
    setTanggalSurat(db.settings.tanggalSurat);
    setJabatan(db.settings.jabatanPenandatangan);
    setNama(db.settings.namaPenandatangan);
    setNip(db.settings.nipPenandatangan);
    setTteMode(db.settings.tteMode);
    setSignatureAlign(db.settings.signatureAlign ?? "right-center");
    setBsreFooter(db.settings.bsreFooterText);
    setKopPreview(db.settings.kopImageDataUrl);
    setAllowOperatorViewTarget(db.settings.allowOperatorViewTarget);
  }, [db.settings]);

  useEffect(() => {
    setUsersDraft(JSON.parse(JSON.stringify(db.users)));
  }, [db.users]);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      appName: appName.trim() || "ATLAS",
      instansi: instansi.trim(),
      sumberDataText: sumberDataText.trim(),
      kota: kota.trim(),
      tanggalSurat,
      jabatanPenandatangan: jabatan,
      namaPenandatangan: nama.trim(),
      nipPenandatangan: nip.trim(),
      tteMode,
      signatureAlign,
      bsreFooterText: bsreFooter.trim(),
      kopImageDataUrl: kopPreview,
      allowOperatorViewTarget,
    });
  };

  const handleKopUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      notify(
        "Ukuran gambar maksimal 1.5 MB agar penyimpanan tetap ringan.",
        "error"
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setKopPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUserChange = (
    idx: number,
    field: keyof UserAccount,
    val: string
  ) => {
    setUsersDraft((prev) =>
      prev.map((u, i) => (i === idx ? { ...u, [field]: val } : u))
    );
  };

  const handleSaveUsers = () => {
    if (!isAdmin) return;
    updateUsers(usersDraft);
  };

  const handleReset = () => {
    if (!isAdmin) return;
    if (
      window.confirm(
        "Kembalikan seluruh 19 indikator dan realisasi awal sesuai file Excel BKPSDM? Perubahan lokal saat ini akan ditimpa."
      )
    ) {
      resetDatabase();
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Pengaturan Sistem, Periode Input &amp; Akun
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Atur periode penginputan aktif untuk Operator Bidang, nama inovasi,
          kop surat, pejabat penandatangan, serta PIN akun.
        </p>
      </div>

      {/* Kontrol Periode Penginputan & Akses Operator */}
      <section
        id="kontrol-periode"
        className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <CalendarCheck
              className="w-5 h-5 text-[#0F2958]"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Kontrol Periode Penginputan &amp; Akses Operator
              </h2>
              <p className="text-xs text-slate-600">
                Aktifkan periode yang boleh diisi oleh Operator Bidang agar
                fokus pada periode berjalan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                updateSettings({ activeInputPeriods: ["2026-S1"] })
              }
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800"
            >
              Hanya 2026 S1
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ activeInputPeriods: [] })}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-800"
            >
              Tutup Semua Periode
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {PERIOD_OPTIONS.map((p) => {
            const open = isPeriodActiveForInput(p.key);
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => toggleInputPeriod(p.key)}
                aria-pressed={open}
                className={`min-h-[54px] p-3 rounded-xl border text-left transition ${
                  open
                    ? "bg-emerald-50 border-emerald-400 text-emerald-900"
                    : "bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <div className="text-xs font-bold">{p.label}</div>
                <div className="text-[11px] font-semibold mt-0.5">
                  {open ? "Aktif (Dibuka)" : "Nonaktif (Tutup)"}
                </div>
              </button>
            );
          })}
        </div>

        <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-slate-900">
              Izin Menu Target &amp; Master untuk Operator Bidang
            </div>
            <p className="text-xs text-slate-600">
              Jika dimatikan, Operator hanya dapat membuka halaman Dashboard dan
              Input Realisasi.
            </p>
          </div>
          <label
            htmlFor="toggle-op-target"
            className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-900"
          >
            <input
              id="toggle-op-target"
              type="checkbox"
              checked={allowOperatorViewTarget}
              onChange={(e) => {
                const next = e.target.checked;
                setAllowOperatorViewTarget(next);
                updateSettings({ allowOperatorViewTarget: next });
              }}
              className="rounded text-[#0F2958]"
            />
            <span>
              {allowOperatorViewTarget
                ? "Operator Boleh Lihat Target"
                : "Halaman Target Ditutup untuk Operator"}
            </span>
          </label>
        </div>
      </section>

      {/* Instansi & Pejabat Penandatangan */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6"
      >
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200">
          <Building2 className="w-5 h-5 text-[#0F2958]" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900">
            Identitas Aplikasi, Kop Surat &amp; Penandatangan Eviden
          </h2>
        </div>

        {/* Kop Surat */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-800">
            Kop Surat Resmi
          </div>
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
            <img
              src={kopPreview || "/images/kop-bkpsdm.png"}
              alt="Preview Kop Surat Instansi"
              width={1972}
              height={344}
              className="w-full max-w-2xl h-auto bg-white border border-slate-200 rounded-lg p-2"
            />
            <div className="flex flex-wrap gap-2">
              <label
                htmlFor="kop-upload-input"
                className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-slate-800"
              >
                <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ganti Gambar Kop (PNG/JPG)</span>
                <input
                  id="kop-upload-input"
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={handleKopUpload}
                  className="hidden"
                />
              </label>
              {kopPreview && (
                <button
                  type="button"
                  onClick={() => setKopPreview(null)}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Pakai Kop Default BKPSDM
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="set-appname"
              className="block text-xs font-bold text-slate-800 mb-1"
            >
              Nama Aplikasi / Inovasi
            </label>
            <input
              id="set-appname"
              type="text"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              placeholder="Contoh: ATLAS"
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900"
            />
          </div>
          <div>
            <label
              htmlFor="set-instansi"
              className="block text-xs font-bold text-slate-800 mb-1"
            >
              Nama Instansi
            </label>
            <input
              id="set-instansi"
              type="text"
              value={instansi}
              onChange={(e) => setInstansi(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="set-sumber"
              className="block text-xs font-bold text-slate-800 mb-1"
            >
              Teks Sumber Data pada Dokumen Eviden
            </label>
            <input
              id="set-sumber"
              type="text"
              value={sumberDataText}
              onChange={(e) => setSumberDataText(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="set-kota"
              className="block text-xs font-bold text-slate-800 mb-1"
            >
              Kota Penetapan
            </label>
            <input
              id="set-kota"
              type="text"
              value={kota}
              onChange={(e) => setKota(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
            />
          </div>
          <div>
            <label
              htmlFor="set-tanggal"
              className="block text-xs font-bold text-slate-800 mb-1"
            >
              Tanggal Surat Default
            </label>
            <input
              id="set-tanggal"
              type="date"
              value={tanggalSurat}
              onChange={(e) => setTanggalSurat(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="set-nama-pejabat"
              className="block text-xs font-bold text-slate-800 mb-1"
            >
              Nama Pejabat Penandatangan
            </label>
            <input
              id="set-nama-pejabat"
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900"
            />
          </div>
          <div>
            <label
              htmlFor="set-nip-pejabat"
              className="block text-xs font-bold text-slate-800 mb-1"
            >
              NIP Pejabat
            </label>
            <input
              id="set-nip-pejabat"
              type="text"
              value={nip}
              onChange={(e) => setNip(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="set-jabatan"
              className="block text-xs font-bold text-slate-800 mb-1"
            >
              Jabatan Penandatangan (Multi-baris)
            </label>
            <textarea
              id="set-jabatan"
              rows={3}
              value={jabatan}
              onChange={(e) => setJabatan(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
            />
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="set-tte"
                className="block text-xs font-bold text-slate-800 mb-1"
              >
                <span className="inline-flex items-center gap-1.5">
                  <FileSignature className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mode Tanda Tangan Default</span>
                </span>
              </label>
              <select
                id="set-tte"
                value={tteMode}
                onChange={(e) => setTteMode(e.target.value as TteMode)}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white text-slate-900"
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
                htmlFor="set-sig-align"
                className="block text-xs font-bold text-slate-800 mb-1"
              >
                Posisi &amp; Perataan Tanda Tangan Default
              </label>
              <select
                id="set-sig-align"
                value={signatureAlign}
                onChange={(e) =>
                  setSignatureAlign(e.target.value as SignatureAlign)
                }
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white text-slate-900"
              >
                <option value="right-center">Kanan (Rata Tengah)</option>
                <option value="right-left">Kanan (Rata Kiri)</option>
                <option value="left-left">Kiri (Rata Kiri)</option>
              </select>
            </div>
            {tteMode === "preview_qr" && (
              <div>
                <label
                  htmlFor="set-bsre"
                  className="block text-xs font-bold text-slate-800 mb-1"
                >
                  Footer Elektronik BSrE (Khusus Mode Preview QR)
                </label>
                <input
                  id="set-bsre"
                  type="text"
                  value={bsreFooter}
                  onChange={(e) => setBsreFooter(e.target.value)}
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F2958] hover:bg-[#173773] text-white text-xs font-semibold"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>Simpan Pengaturan Dokumen</span>
          </button>
        </div>
      </form>

      {/* Manajemen Akun & PIN with Sticky Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#0F2958]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Manajemen Akun &amp; PIN Bidang
              </h2>
              <p className="text-xs text-slate-600">
                Ubah username, nama tampilan, atau PIN akses untuk masing-masing
                Bidang.
              </p>
            </div>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={handleSaveUsers}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F2958] hover:bg-[#173773] text-white text-xs font-semibold"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Simpan Akun</span>
            </button>
          )}
        </div>

        <div className="relative max-h-[340px] overflow-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 z-10 bg-[#0F2958] text-white uppercase">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Nama Tampilan</th>
                <th className="px-3 py-2.5 font-semibold">Username</th>
                <th className="px-3 py-2.5 font-semibold">
                  {dataSource === "supabase" ? "PIN Baru (Opsional)" : "PIN"}
                </th>
                <th className="px-3 py-2.5 font-semibold">Peran</th>
                <th className="px-3 py-2.5 font-semibold">Bidang</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {usersDraft.map((u, idx) => (
                <tr key={u.id}>
                  <td className="px-3 py-2.5">
                    <input
                      type="text"
                      aria-label={`Nama tampilan ${u.username}`}
                      disabled={!isAdmin}
                      value={u.displayName}
                      onChange={(e) =>
                        handleUserChange(idx, "displayName", e.target.value)
                      }
                      className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-300 w-full disabled:bg-slate-50 text-slate-900"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      type="text"
                      aria-label={`Username ${u.displayName}`}
                      disabled={!isAdmin}
                      value={u.username}
                      onChange={(e) =>
                        handleUserChange(idx, "username", e.target.value)
                      }
                      className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-300 w-28 font-mono disabled:bg-slate-50 text-slate-900"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      type="text"
                      aria-label={`PIN ${u.displayName}`}
                      disabled={!isAdmin}
                      value={u.pin}
                      placeholder={
                        dataSource === "supabase" ? "Kosongkan jika tetap" : ""
                      }
                      onChange={(e) =>
                        handleUserChange(idx, "pin", e.target.value)
                      }
                      className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-300 w-36 font-mono disabled:bg-slate-50 text-slate-900"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 text-slate-800 font-semibold">
                      <Shield className="w-3 h-3" aria-hidden="true" />
                      {u.role === "admin" ? "Admin" : "Operator"}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <select
                      aria-label={`Bidang ${u.displayName}`}
                      disabled={!isAdmin}
                      value={u.bidang}
                      onChange={(e) =>
                        handleUserChange(
                          idx,
                          "bidang",
                          e.target.value as BidangType
                        )
                      }
                      className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white disabled:bg-slate-50 text-slate-900"
                    >
                      {BIDANG_OPTIONS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reset Database */}
      {isAdmin && (
        <div className="bg-rose-50 rounded-2xl border border-rose-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-rose-900">
              Reset Data ke Seed Awal Excel BKPSDM
            </h3>
            <p className="text-xs text-rose-800 mt-0.5">
              Mengembalikan 19 indikator dan data realisasi awal sesuai file
              Excel 2025-2030.
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Database</span>
          </button>
        </div>
      )}
    </div>
  );
}
