import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FilePlus2,
  FileSpreadsheet,
  LogOut,
  Mail,
  Pencil,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { KELAS_LIST } from '../data/masterSantriSeed';
import { supabaseService } from '../services/supabaseService';
import {
  AuthSession,
  SantriRecord,
  StaffInviteRecord,
  UserApprovalStatus,
  UserRecord,
  UserRole,
} from '../types/rtdb';
import {
  ParsedSantriImport,
  downloadSantriExcelTemplate,
  parseSantriExcelFile,
} from '../utils/excelSantriParser';

interface AkunAdminViewProps {
  session: AuthSession;
  usersMap: Record<string, UserRecord>;
  invitesMap: Record<string, StaffInviteRecord>;
  santriMap: Record<string, SantriRecord>;
  onLogout: () => Promise<void>;
  onProfileUpdated: (nextNama: string) => void;
  onRequestDispensasi: (santriId: string) => void;
}

const SANTRI_PAGE_SIZE = 15;

export const AkunAdminView: React.FC<AkunAdminViewProps> = ({
  session,
  usersMap,
  invitesMap,
  santriMap,
  onLogout,
  onProfileUpdated,
  onRequestDispensasi,
}) => {
  const [adminTab, setAdminTab] = useState<'users' | 'santri'>('users');

  // Self profile name edit
  const [editingProfileName, setEditingProfileName] = useState(false);
  const [profileNameInput, setProfileNameInput] = useState(session.namaLengkap);
  const [savingProfile, setSavingProfile] = useState(false);

  // Add Staff Invite Form states
  const [newEmail, setNewEmail] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('pendamping');
  const [savingInvite, setSavingInvite] = useState(false);
  const [processingUid, setProcessingUid] = useState<string | null>(null);
  const [userNotice, setUserNotice] = useState<string | null>(null);
  const [userError, setUserError] = useState<string | null>(null);
  const [confirmDeleteInviteId, setConfirmDeleteInviteId] = useState<string | null>(null);
  const [confirmDeleteUserUid, setConfirmDeleteUserUid] = useState<string | null>(null);

  // Add Santri Form states
  const [santriInputMode, setSantriInputMode] = useState<'single' | 'excel'>('single');
  const [newSantriNama, setNewSantriNama] = useState('');
  const [newSantriKelas, setNewSantriKelas] = useState<string>(KELAS_LIST[0]);
  const [savingSantri, setSavingSantri] = useState(false);
  const [santriNotice, setSantriNotice] = useState<string | null>(null);
  const [santriError, setSantriError] = useState<string | null>(null);

  // Excel upload states
  const [parsedExcel, setParsedExcel] = useState<ParsedSantriImport | null>(null);
  const [excelFileName, setExcelFileName] = useState<string>('');
  const [excelReplaceMode, setExcelReplaceMode] = useState<boolean>(false);
  const [uploadingExcel, setUploadingExcel] = useState<boolean>(false);

  // Santri search & pagination
  const [santriSearch, setSantriSearch] = useState('');
  const [santriKelasFilter, setSantriKelasFilter] = useState('semua');
  const [santriPage, setSantriPage] = useState(1);
  const [confirmDeleteSantriId, setConfirmDeleteSantriId] = useState<string | null>(null);
  const [confirmClearAllSantri, setConfirmClearAllSantri] = useState(false);
  const [clearingAllSantri, setClearingAllSantri] = useState(false);

  const inviteEntries = useMemo(() => {
    return Object.entries(invitesMap).sort((a, b) => a[1].email.localeCompare(b[1].email));
  }, [invitesMap]);

  const pendingUserEntries = useMemo(() => {
    return Object.entries(usersMap)
      .filter(([, u]) => u.status === 'pending')
      .sort((a, b) => b[1].createdAt - a[1].createdAt);
  }, [usersMap]);

  const activeUserEntries = useMemo(() => {
    return Object.entries(usersMap)
      .filter(([, u]) => u.status === 'active')
      .sort((a, b) => a[1].namaLengkap.localeCompare(b[1].namaLengkap, 'id'));
  }, [usersMap]);

  const rejectedUserEntries = useMemo(() => {
    return Object.entries(usersMap)
      .filter(([, u]) => u.status === 'rejected')
      .sort((a, b) => b[1].updatedAt - a[1].updatedAt);
  }, [usersMap]);

  const santriEntries = useMemo(() => {
    return Object.entries(santriMap).sort((a, b) => a[1].nama.localeCompare(b[1].nama, 'id'));
  }, [santriMap]);

  const availableClasses = useMemo(() => {
    const set = new Set<string>(KELAS_LIST);
    santriEntries.forEach(([, s]) => {
      if (s.kelas) set.add(s.kelas);
    });
    return Array.from(set);
  }, [santriEntries]);

  const filteredSantri = useMemo(() => {
    const q = santriSearch.trim().toLowerCase();
    return santriEntries.filter(([id, s]) => {
      if (santriKelasFilter !== 'semua' && s.kelas !== santriKelasFilter) return false;
      if (!q) return true;
      return (
        s.nama.toLowerCase().includes(q) ||
        s.kelas.toLowerCase().includes(q) ||
        id.toLowerCase().includes(q)
      );
    });
  }, [santriEntries, santriSearch, santriKelasFilter]);

  const totalSantriPages = Math.max(1, Math.ceil(filteredSantri.length / SANTRI_PAGE_SIZE));
  const safeSantriPage = Math.min(santriPage, totalSantriPages);
  const visibleSantri = filteredSantri.slice(
    (safeSantriPage - 1) * SANTRI_PAGE_SIZE,
    safeSantriPage * SANTRI_PAGE_SIZE
  );

  React.useEffect(() => {
    setSantriPage(1);
  }, [santriSearch, santriKelasFilter]);

  const handleSaveProfileName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = profileNameInput.trim();
    if (!trimmed) return;
    setSavingProfile(true);
    try {
      await supabaseService.updateUserProfile(session.uid, { namaLengkap: trimmed });
      onProfileUpdated(trimmed);
      setEditingProfileName(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = newEmail.trim().toLowerCase();
    const cleanName = newFullName.trim();
    if (!cleanEmail || !cleanEmail.includes('@') || !cleanName) {
      setUserError('Email dan Nama Lengkap wajib diisi dengan benar.');
      return;
    }

    setSavingInvite(true);
    setUserError(null);
    setUserNotice(null);
    try {
      await supabaseService.addStaffInvite({
        email: cleanEmail,
        namaLengkap: cleanName,
        role: newRole,
        uid: session.uid,
      });
      setNewEmail('');
      setNewFullName('');
      setUserNotice(
        `Email "${cleanEmail}" (${newRole}) didaftarkan. Staf dapat langsung masuk memakai tombol Login.`
      );
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Gagal mendaftarkan staf.');
    } finally {
      setSavingInvite(false);
    }
  };

  const handleDeleteInvite = async (inviteId: string) => {
    await supabaseService.deleteStaffInvite(inviteId);
    setConfirmDeleteInviteId(null);
    setUserNotice('Undangan email staf berhasil dihapus.');
  };

  const handleDecisionRegistration = async (
    uid: string,
    u: UserRecord,
    role: UserRole,
    status: UserApprovalStatus
  ) => {
    setProcessingUid(uid);
    setUserError(null);
    setUserNotice(null);
    try {
      await supabaseService.approveOrRejectRegistration({
        uid,
        namaLengkap: u.namaLengkap,
        role,
        status,
      });
      if (status === 'active') {
        setUserNotice(`Akun "${u.namaLengkap}" disetujui sebagai ${role}.`);
      } else if (status === 'rejected') {
        setUserNotice(`Pendaftaran "${u.namaLengkap}" ditolak.`);
      }
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Gagal memproses persetujuan akun.');
    } finally {
      setProcessingUid(null);
    }
  };

  const handleToggleUserRole = async (uid: string, u: UserRecord) => {
    if (uid === session.uid) return;
    const nextRole: UserRole = u.role === 'admin' ? 'pendamping' : 'admin';
    setProcessingUid(uid);
    setUserError(null);
    setUserNotice(null);
    try {
      await supabaseService.updateUserProfile(uid, {
        namaLengkap: u.namaLengkap,
        role: nextRole,
        status: u.status || 'active',
      });
      setUserNotice(`Role "${u.namaLengkap}" diubah menjadi ${nextRole}.`);
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Gagal mengubah role user.');
    } finally {
      setProcessingUid(null);
    }
  };

  const handleDeleteUser = async (uid: string) => {
    if (uid === session.uid) return;
    await supabaseService.deleteUserProfile(uid);
    setConfirmDeleteUserUid(null);
    setUserNotice('Profil staf berhasil dihapus.');
  };

  const handleAddSantri = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSantriNama.trim() || !newSantriKelas.trim()) return;

    setSavingSantri(true);
    setSantriNotice(null);
    setSantriError(null);
    try {
      await supabaseService.addSantri({
        nama: newSantriNama.trim(),
        kelas: newSantriKelas.trim(),
        uid: session.uid,
        existingCount: santriEntries.length,
      });
      setNewSantriNama('');
      setSantriNotice('Santri baru berhasil ditambahkan.');
    } catch (err) {
      setSantriError(err instanceof Error ? err.message : 'Gagal menambah santri.');
    } finally {
      setSavingSantri(false);
    }
  };

  const handleDeleteSantri = async (id: string) => {
    await supabaseService.deleteSantri(id);
    setConfirmDeleteSantriId(null);
    setSantriNotice(`Data siswa ${id} dihapus.`);
  };

  const handleClearAllSantri = async () => {
    setClearingAllSantri(true);
    setSantriError(null);
    setSantriNotice(null);
    try {
      await supabaseService.clearAllSantri();
      setConfirmClearAllSantri(false);
      setSantriNotice('Seluruh data siswa berhasil dihapus. Silakan import data siswa via Excel.');
    } catch (err) {
      setSantriError(err instanceof Error ? err.message : 'Gagal menghapus seluruh data siswa.');
    } finally {
      setClearingAllSantri(false);
    }
  };

  const handleSelectExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSantriError(null);
    setSantriNotice(null);
    setExcelFileName(file.name);

    try {
      const parsed = await parseSantriExcelFile(file);
      setParsedExcel(parsed);
    } catch (err) {
      setParsedExcel(null);
      setSantriError(err instanceof Error ? err.message : 'Gagal membaca file Excel.');
    } finally {
      e.target.value = '';
    }
  };

  const handleUploadExcelToSupabase = async () => {
    if (!parsedExcel || parsedExcel.rows.length === 0) return;
    setUploadingExcel(true);
    setSantriError(null);
    setSantriNotice(null);

    try {
      const startTime = performance.now();
      const count = await supabaseService.importSantriBatch({
        rows: parsedExcel.rows,
        existingIds: Object.keys(santriMap),
        replaceAll: excelReplaceMode,
        uid: session.uid,
      });
      const elapsed = Math.round(performance.now() - startTime);
      setSantriNotice(
        `Berhasil mengunggah ${count} siswa dari "${excelFileName}" (${elapsed} ms).`
      );
      setParsedExcel(null);
      setExcelFileName('');
    } catch (err) {
      setSantriError(
        err instanceof Error ? err.message : 'Gagal mengunggah data Excel ke Supabase.'
      );
    } finally {
      setUploadingExcel(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Profil Pendamping / Admin Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <UserCheck className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              {editingProfileName ? (
                <form onSubmit={handleSaveProfileName} className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    maxLength={150}
                    value={profileNameInput}
                    onChange={(e) => setProfileNameInput(e.target.value)}
                    className="min-h-[38px] rounded-xl border border-slate-300 px-3 text-xs font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="min-h-[38px] rounded-xl bg-emerald-700 px-3 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    Simpan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProfileName(false);
                      setProfileNameInput(session.namaLengkap);
                    }}
                    className="min-h-[38px] rounded-xl border border-slate-200 px-2.5 text-xs text-slate-600"
                  >
                    Batal
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-2">
                  <h2 className="truncate font-display text-base font-bold text-slate-900">
                    {session.namaLengkap}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileNameInput(session.namaLengkap);
                      setEditingProfileName(true);
                    }}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    title="Ubah Nama Lengkap"
                    aria-label="Ubah Nama Lengkap"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <p className="mt-0.5 truncate text-xs text-slate-500">
                <span className="font-mono text-slate-800">{session.email}</span> · Role:{' '}
                <span className="font-mono font-semibold text-emerald-700">{session.role}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-xs font-semibold text-red-700 hover:bg-red-100 shrink-0"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </section>

      {/* Admin Management Suite */}
      {session.role === 'admin' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1 rounded-2xl border border-slate-200 bg-white p-1.5">
            <button
              type="button"
              onClick={() => setAdminTab('users')}
              className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                adminTab === 'users'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <UserPlus className="h-4 w-4" />
              Kelola User ({activeUserEntries.length + pendingUserEntries.length})
              {pendingUserEntries.length > 0 && (
                <span className="font-mono text-[11px] opacity-90">
                  · {pendingUserEntries.length} baru
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('santri')}
              className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                adminTab === 'santri'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Users className="h-4 w-4" />
              Kelola Siswa ({santriEntries.length})
            </button>
          </div>

          {/* Admin Tab 1: Self-Registration Approvals, Staff Invites & Active Users */}
          {adminTab === 'users' && (
            <div className="space-y-5">
              {/* Highlighted Self-Registration Approval Queue */}
              <section
                className={`rounded-2xl border p-5 ${
                  pendingUserEntries.length > 0
                    ? 'border-amber-300 bg-amber-50/50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <Clock
                      className={`h-4 w-4 shrink-0 ${
                        pendingUserEntries.length > 0 ? 'text-amber-700' : 'text-slate-400'
                      }`}
                    />
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Pendaftaran Pendamping Menunggu Persetujuan ({pendingUserEntries.length})
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Pendamping mendaftar melalui menu Daftar Baru lalu Admin tinggal menyetujui di sini.
                  </p>
                </div>

                {userError && (
                  <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {userError}
                  </p>
                )}
                {userNotice && (
                  <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                    {userNotice}
                  </p>
                )}

                <div className="mt-3.5 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white overflow-hidden">
                  {pendingUserEntries.length === 0 ? (
                    <div className="px-4 py-5 text-center text-xs text-slate-500">
                      Tidak ada pendaftaran baru yang menunggu persetujuan.
                    </div>
                  ) : (
                    pendingUserEntries.map(([uid, u]) => {
                      const email = u.email;
                      const busy = processingUid === uid;
                      return (
                        <div
                          key={uid}
                          className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-900">
                              {u.namaLengkap}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500">
                              {email ? (
                                <span className="font-mono text-slate-700">{email}</span>
                              ) : (
                                <span className="font-mono text-slate-500">UID: {uid}</span>
                              )}
                              {' · '}
                              <span className="text-amber-700 font-medium">Menunggu persetujuan</span>
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                handleDecisionRegistration(uid, u, 'pendamping', 'active')
                              }
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Setujui (Pendamping)
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                handleDecisionRegistration(uid, u, 'admin', 'active')
                              }
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                            >
                              <Shield className="h-3.5 w-3.5 text-emerald-700" />
                              Jadikan Admin
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                handleDecisionRegistration(uid, u, 'pendamping', 'rejected')
                              }
                              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
                            >
                              <X className="h-3.5 w-3.5" />
                              Tolak
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5">
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Daftarkan Staf Manual (Opsional)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Jika ingin memberi akses langsung tanpa menunggu persetujuan, masukkan email staf di sini.
                  </p>

                  <form onSubmit={handleAddInvite} className="mt-4 space-y-3.5">
                    <div>
                      <label htmlFor="add-staff-email" className="block text-xs font-medium text-slate-700">
                        Email Staf <span className="text-red-600">*</span>
                      </label>
                      <div className="relative mt-1">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          id="add-staff-email"
                          type="email"
                          required
                          maxLength={160}
                          value={newEmail}
                          onChange={(e) => setNewEmail(e.target.value)}
                          placeholder="contoh: ustadz.ahmad@gmail.com"
                          className="min-h-[44px] w-full rounded-xl border border-slate-200 pl-9 pr-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="add-staff-fullname" className="block text-xs font-medium text-slate-700">
                        Nama Lengkap <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="add-staff-fullname"
                        type="text"
                        required
                        maxLength={150}
                        value={newFullName}
                        onChange={(e) => setNewFullName(e.target.value)}
                        placeholder="Contoh: Ustadz Ahmad Hasan"
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                      />
                      <p className="mt-1 text-[11px] text-slate-500">
                        Ditampilkan pada kolom PENDAMPING di struk dispensasi.
                      </p>
                    </div>

                    <div>
                      <label htmlFor="add-staff-role" className="block text-xs font-medium text-slate-700">
                        Role
                      </label>
                      <select
                        id="add-staff-role"
                        value={newRole}
                        onChange={(e) => setNewRole(e.target.value as UserRole)}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                      >
                        <option value="pendamping">pendamping</option>
                        <option value="admin">admin</option>
                      </select>
                    </div>

                    <button
                      type="submit"
                      disabled={savingInvite}
                      className="min-h-[46px] w-full rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      {savingInvite ? 'Menyimpan...' : 'Daftarkan Akses Staf'}
                    </button>
                  </form>
                </section>

                <div className="space-y-5 lg:col-span-7">
                  {/* Daftar Akun Staf Aktif */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-5">
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Akun Staf Aktif ({activeUserEntries.length})
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Staf yang sudah aktif menggunakan aplikasi.
                    </p>

                    <div className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 overflow-hidden">
                      {activeUserEntries.map(([uid, u]) => {
                        const isSelf = uid === session.uid;
                        const isConfirming = confirmDeleteUserUid === uid;
                        const email = u.email;
                        const busy = processingUid === uid;
                        return (
                          <div
                            key={uid}
                            className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-slate-900">
                                {u.namaLengkap}{' '}
                                {isSelf && (
                                  <span className="font-normal text-emerald-700">(Anda)</span>
                                )}
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                {email && (
                                  <>
                                    <span className="font-mono text-slate-700">{email}</span>
                                    {' · '}
                                  </>
                                )}
                                Role: <span className="font-mono font-semibold text-slate-800">{u.role}</span>
                              </p>
                            </div>

                            {isConfirming ? (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUser(uid)}
                                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-red-600 text-white"
                                  aria-label="Konfirmasi hapus staf"
                                >
                                  <Check className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserUid(null)}
                                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600"
                                  aria-label="Batal hapus staf"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 shrink-0">
                                {!isSelf && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleToggleUserRole(uid, u)}
                                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                  >
                                    <Shield className="h-3.5 w-3.5 text-emerald-700" />
                                    {u.role === 'admin' ? 'Jadikan Pendamping' : 'Jadikan Admin'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={isSelf}
                                  onClick={() => setConfirmDeleteUserUid(uid)}
                                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-30"
                                  aria-label={`Hapus profil ${u.namaLengkap}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                  <span className="hidden sm:inline">Hapus</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {/* Daftar Email Undangan Manual */}
                  {inviteEntries.length > 0 && (
                    <section className="rounded-2xl border border-slate-200 bg-white p-5">
                      <h3 className="font-display text-sm font-bold text-slate-900">
                        Undangan Email Manual ({inviteEntries.length})
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Email di bawah ini otomatis aktif saat pertama kali mendaftar.
                      </p>

                      <div className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 overflow-hidden">
                        {inviteEntries.map(([inviteId, inv]) => {
                          const isConfirming = confirmDeleteInviteId === inviteId;
                          return (
                            <div
                              key={inviteId}
                              className="flex items-center justify-between gap-3 px-4 py-3"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-slate-900">
                                  {inv.namaLengkap}
                                </p>
                                <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                  <span className="font-mono text-slate-700">{inv.email}</span> · Role:{' '}
                                  <span className="font-mono font-semibold text-emerald-700">
                                    {inv.role}
                                  </span>
                                </p>
                              </div>

                              {isConfirming ? (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteInvite(inviteId)}
                                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-red-600 text-white"
                                    aria-label="Konfirmasi hapus akses email"
                                  >
                                    <Check className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteInviteId(null)}
                                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600"
                                    aria-label="Batal hapus akses"
                                  >
                                    <X className="h-4 w-4" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteInviteId(inviteId)}
                                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-red-700 hover:bg-red-50 shrink-0"
                                  aria-label={`Hapus undangan ${inv.email}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                  <span className="hidden sm:inline">Hapus</span>
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Pendaftaran Ditolak (Jika Ada) */}
                  {rejectedUserEntries.length > 0 && (
                    <section className="rounded-2xl border border-slate-200 bg-white p-5">
                      <h3 className="font-display text-sm font-bold text-slate-900">
                        Pendaftaran Ditolak ({rejectedUserEntries.length})
                      </h3>
                      <div className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200 overflow-hidden">
                        {rejectedUserEntries.map(([uid, u]) => {
                          const email = u.email;
                          const busy = processingUid === uid;
                          return (
                            <div
                              key={uid}
                              className="flex items-center justify-between gap-3 px-4 py-3"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-slate-900">
                                  {u.namaLengkap}
                                </p>
                                <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                  {email && (
                                    <span className="font-mono text-slate-700">{email}</span>
                                  )}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    handleDecisionRegistration(uid, u, 'pendamping', 'active')
                                  }
                                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  Pulihkan
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleDeleteUser(uid)}
                                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Hapus
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Admin Tab 2: Master Santri CRUD */}
          {adminTab === 'santri' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-4">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Tambah Santri Baru
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Input satuan atau unggah daftar santri melalui file Excel.
                </p>

                <div className="mt-3.5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSantriInputMode('single');
                      setSantriError(null);
                    }}
                    className={`min-h-[38px] rounded-lg px-2.5 text-xs font-medium transition-colors ${
                      santriInputMode === 'single'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Input Satuan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSantriInputMode('excel');
                      setSantriError(null);
                    }}
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                      santriInputMode === 'excel'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Upload Excel
                  </button>
                </div>

                {santriInputMode === 'single' ? (
                  <form onSubmit={handleAddSantri} className="mt-4 space-y-3.5">
                    <div>
                      <label htmlFor="add-santri-nama" className="block text-xs font-medium text-slate-700">
                        Nama Santri <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="add-santri-nama"
                        type="text"
                        required
                        maxLength={150}
                        value={newSantriNama}
                        onChange={(e) => setNewSantriNama(e.target.value)}
                        placeholder="Contoh: Muhammad Zaenal Abidin"
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="add-santri-kelas" className="block text-xs font-medium text-slate-700">
                        Kelas <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="add-santri-kelas"
                        list="admin-kelas-list"
                        required
                        maxLength={50}
                        value={newSantriKelas}
                        onChange={(e) => setNewSantriKelas(e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                      />
                      <datalist id="admin-kelas-list">
                        {availableClasses.map((k) => (
                          <option key={k} value={k} />
                        ))}
                      </datalist>
                    </div>

                    {santriError && (
                      <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                        {santriError}
                      </p>
                    )}
                    {santriNotice && (
                      <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                        {santriNotice}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={savingSantri}
                      className="min-h-[46px] w-full rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      {savingSantri ? 'Menyimpan...' : 'Tambah Santri'}
                    </button>
                  </form>
                ) : (
                  <div className="mt-4 space-y-3.5">
                    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
                      <FileSpreadsheet className="mx-auto h-7 w-7 text-emerald-700" />
                      <p className="mt-2 text-xs font-semibold text-slate-900">
                        Pilih File Excel (.xlsx, .xls, .csv)
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Wajib memiliki kolom header <code className="font-mono">nama</code> dan{' '}
                        <code className="font-mono">kelas</code>.
                      </p>
                      <label className="mt-3 inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-medium text-white hover:bg-slate-800">
                        <Upload className="h-3.5 w-3.5" />
                        Pilih File Excel
                        <input
                          type="file"
                          accept=".xlsx,.xls,.csv"
                          onChange={handleSelectExcelFile}
                          className="sr-only"
                        />
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={downloadSantriExcelTemplate}
                      className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5 text-emerald-700" />
                      Unduh Template Excel (.xlsx)
                    </button>

                    {parsedExcel && (
                      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-900 truncate">
                            {excelFileName}
                          </span>
                          <span className="font-mono font-semibold text-emerald-700 tabular-nums shrink-0">
                            {parsedExcel.rows.length} siswa
                          </span>
                        </div>
                        {parsedExcel.skippedCount > 0 && (
                          <p className="text-[11px] text-amber-700">
                            {parsedExcel.skippedCount} baris kosong/tidak lengkap dilewati.
                          </p>
                        )}

                        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white text-[11px]">
                          {parsedExcel.rows.slice(0, 4).map((r, i) => (
                            <div key={i} className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                              <span className="truncate font-medium text-slate-900">
                                {r.data.nama}
                              </span>
                              <span className="shrink-0 font-mono text-slate-500">
                                {r.data.kelas}
                              </span>
                            </div>
                          ))}
                          {parsedExcel.rows.length > 4 && (
                            <div className="px-2.5 py-1 text-center text-[10px] text-slate-500">
                              +{parsedExcel.rows.length - 4} siswa lainnya
                            </div>
                          )}
                        </div>

                        <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={excelReplaceMode}
                            onChange={(e) => setExcelReplaceMode(e.target.checked)}
                            className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                          />
                          Timpa seluruh data siswa yang ada
                        </label>

                        <button
                          type="button"
                          disabled={uploadingExcel}
                          onClick={handleUploadExcelToSupabase}
                          className="min-h-[44px] w-full rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          {uploadingExcel
                            ? 'Mengunggah...'
                            : `Unggah ${parsedExcel.rows.length} Siswa`}
                        </button>
                      </div>
                    )}

                    {santriError && (
                      <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                        {santriError}
                      </p>
                    )}

                    {santriNotice && (
                      <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                        {santriNotice}
                      </p>
                    )}
                  </div>
                )}

                {santriEntries.length > 0 && (
                  <div className="mt-5 border-t border-slate-200 pt-4">
                    {confirmClearAllSantri ? (
                      <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3">
                        <p className="text-xs font-medium text-red-800">
                          Hapus seluruh {santriEntries.length} data siswa?
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={clearingAllSantri}
                            onClick={handleClearAllSantri}
                            className="min-h-[40px] flex-1 rounded-xl bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            {clearingAllSantri ? 'Menghapus...' : 'Ya, Hapus Semua'}
                          </button>
                          <button
                            type="button"
                            disabled={clearingAllSantri}
                            onClick={() => setConfirmClearAllSantri(false)}
                            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Batal
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClearAllSantri(true)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50/70 px-3 text-xs font-medium text-red-700 hover:bg-red-100"
                      >
                        <Trash2 className="h-4 w-4" />
                        Hapus Semua Data Siswa ({santriEntries.length})
                      </button>
                    )}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-8">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={santriSearch}
                      onChange={(e) => setSantriSearch(e.target.value)}
                      placeholder="Cari nama siswa atau kelas..."
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 pl-9 pr-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                  <select
                    aria-label="Filter kelas siswa"
                    value={santriKelasFilter}
                    onChange={(e) => setSantriKelasFilter(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                  >
                    <option value="semua">Semua Kelas ({santriEntries.length})</option>
                    {availableClasses.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 overflow-hidden">
                  {visibleSantri.length === 0 ? (
                    <div className="px-4 py-10 text-center text-xs text-slate-500">
                      {santriEntries.length === 0
                        ? 'Data siswa masih kosong. Silakan unggah file Excel atau tambah siswa baru di panel kiri.'
                        : 'Tidak ada data santri yang cocok.'}
                    </div>
                  ) : (
                    visibleSantri.map(([id, s]) => {
                      const isConfirming = confirmDeleteSantriId === id;
                      return (
                        <div
                          key={id}
                          className="flex items-center justify-between gap-3 px-4 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900">{s.nama}</p>
                            <p className="mt-0.5 text-[11px] text-slate-500">{s.kelas}</p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onRequestDispensasi(id)}
                              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50"
                            >
                              <FilePlus2 className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Izin</span>
                            </button>

                            {isConfirming ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSantri(id)}
                                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-red-600 text-white"
                                  aria-label="Konfirmasi hapus siswa"
                                >
                                  <Check className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSantriId(null)}
                                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600"
                                  aria-label="Batal hapus siswa"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteSantriId(id)}
                                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-red-700 hover:bg-red-50"
                                aria-label={`Hapus siswa ${s.nama}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Hapus</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span className="tabular-nums">
                    Hal {safeSantriPage} / {totalSantriPages} ({filteredSantri.length} siswa)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safeSantriPage <= 1}
                      onClick={() => setSantriPage((p) => Math.max(1, p - 1))}
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={safeSantriPage >= totalSantriPages}
                      onClick={() => setSantriPage((p) => Math.min(totalSantriPages, p + 1))}
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white disabled:opacity-40"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Direktori Santri PP Nurus Salam ({santriEntries.length} Santri)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Cari santri untuk langsung membuat pengajuan dispensasi.
              </p>
            </div>
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={santriSearch}
                onChange={(e) => setSantriSearch(e.target.value)}
                placeholder="Cari nama atau kelas..."
                className="min-h-[44px] w-full rounded-xl border border-slate-200 pl-9 pr-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 overflow-hidden">
            {visibleSantri.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-slate-500">
                Data siswa belum tersedia.
              </div>
            ) : (
              visibleSantri.map(([id, s]) => (
                <div key={id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">{s.nama}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{s.kelas}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRequestDispensasi(id)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3 text-xs font-medium text-white hover:bg-emerald-800 shrink-0"
                  >
                    <FilePlus2 className="h-3.5 w-3.5" />
                    Ajukan Izin
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums">
              Hal {safeSantriPage} / {totalSantriPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeSantriPage <= 1}
                onClick={() => setSantriPage((p) => Math.max(1, p - 1))}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={safeSantriPage >= totalSantriPages}
                onClick={() => setSantriPage((p) => Math.min(totalSantriPages, p + 1))}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
