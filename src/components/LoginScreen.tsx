import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Clock,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { isSupabaseConfigured } from '../supabase';
import { AdminStatusResponse, supabaseService } from '../services/supabaseService';

export type AuthGateState = null | {
  mode: 'needs-registration' | 'pending' | 'rejected' | 'error';
  uid?: string;
  email: string;
  namaLengkap: string;
  reason?: string;
};

interface LoginScreenProps {
  authReady: boolean;
  gateState: AuthGateState;
  onRegistrationSubmitted: (namaLengkap: string) => void;
  onSignOut: () => Promise<void>;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  authReady,
  gateState,
  onRegistrationSubmitted,
  onSignOut,
}) => {
  const [roleTab, setRoleTab] = useState<'admin' | 'pendamping'>('admin');
  const [staffMode, setStaffMode] = useState<'login' | 'signup'>('login');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Admin password states
  const [adminStatus, setAdminStatus] = useState<AdminStatusResponse | null>(null);
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);

  // Pendamping email/password states
  const [namaInput, setNamaInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');

  useEffect(() => {
    if (!isSupabaseConfigured || gateState) return;
    let active = true;
    supabaseService
      .getAdminStatus()
      .then((res) => {
        if (active) setAdminStatus(res);
      })
      .catch(() => {
        // Ignore silent status check errors
      });
    return () => {
      active = false;
    };
  }, [gateState]);

  useEffect(() => {
    if (gateState?.mode === 'needs-registration') {
      setNamaInput(gateState.namaLengkap || '');
      setError(null);
    }
  }, [gateState?.mode, gateState?.namaLengkap, gateState?.uid]);

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const isInitialSetup = Boolean(adminStatus?.needsInitialSetup);
    if (isInitialSetup) {
      if (adminPassword.length < 6) {
        setError('Password Admin minimal 6 karakter.');
        return;
      }
      if (adminPassword !== adminConfirmPassword) {
        setError('Konfirmasi password Admin tidak cocok.');
        return;
      }
    }

    setSubmitting(true);
    try {
      await supabaseService.loginAdminWithPassword(
        adminPassword,
        isInitialSetup ? 'setup' : 'login'
      );
      setAdminPassword('');
      setAdminConfirmPassword('');
    } catch (err) {
      const typed = err as Error & { needsInitialSetup?: boolean };
      if (typed.needsInitialSetup) {
        setAdminStatus((prev) => ({
          configured: prev?.configured ?? true,
          hasEnvPassword: false,
          needsInitialSetup: true,
        }));
      }
      setError(typed.message || 'Gagal masuk sebagai Admin.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStaffAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      if (staffMode === 'login') {
        await supabaseService.signInWithEmail(emailInput, passwordInput);
      } else {
        const res = await supabaseService.signUpWithEmail({
          email: emailInput,
          password: passwordInput,
          namaLengkap: namaInput,
        });
        if (res.needsEmailConfirmation) {
          setNotice(
            `Link konfirmasi telah dikirim ke ${res.email}. Buka email Anda lalu klik konfirmasi sebelum masuk.`
          );
          setStaffMode('login');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Autentikasi pendamping gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gateState?.uid) return;
    const trimmed = namaInput.trim();
    if (!trimmed) {
      setError('Nama lengkap wajib diisi.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await supabaseService.registerSelf({
        uid: gateState.uid,
        email: gateState.email,
        namaLengkap: trimmed,
      });
      onRegistrationSubmitted(trimmed);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal mengirim pendaftaran akun.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-7 text-center">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            PP Nurus Salam
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Sistem Dispensasi Santri
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
          {!isSupabaseConfigured ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-slate-800">
                <Database className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <div className="space-y-1.5">
                  <p className="font-semibold text-slate-900">
                    Siap Dihubungkan ke Supabase &amp; Vercel
                  </p>
                  <p className="leading-relaxed text-slate-600">
                    Unduh proyek ini sebagai ZIP, unggah ke GitHub, lalu hubungkan ke Vercel &amp; Supabase dengan 3 langkah sederhana (tanpa perlu setting Google Login):
                  </p>
                </div>
              </div>

              <ol className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
                <li>
                  <strong>1. Jalankan SQL Schema</strong> — Buat proyek di supabase.com, buka{' '}
                  <strong>SQL Editor</strong>, lalu jalankan isi file{' '}
                  <code className="font-mono text-emerald-800">supabase/schema.sql</code>.
                </li>
                <li>
                  <strong>2. Deploy di Vercel</strong> — Hubungkan repository GitHub Anda ke{' '}
                  <strong>vercel.com</strong>.
                </li>
                <li>
                  <strong>3. Isi Environment Variables</strong> di Vercel:{' '}
                  <code className="font-mono text-emerald-800">VITE_SUPABASE_URL</code>,{' '}
                  <code className="font-mono text-emerald-800">VITE_SUPABASE_ANON_KEY</code>,{' '}
                  <code className="font-mono text-emerald-800">SUPABASE_SERVICE_ROLE_KEY</code>, dan{' '}
                  <code className="font-mono text-emerald-800">ADMIN_PASSWORD</code>.
                </li>
              </ol>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                Panduan lengkap tersedia di file <code className="font-mono">README.md</code>.
              </p>
            </div>
          ) : gateState?.mode === 'needs-registration' ? (
            <form onSubmit={handleSubmitRegistration} className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Lengkapi Pendaftaran
                </h2>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Akun Anda belum terdaftar sebagai staf. Kirim permintaan akses pendamping agar Admin dapat menyetujui dalam satu klik.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Email Akun
                </label>
                <div className="mt-1 flex min-h-[44px] items-center rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-700">
                  {gateState.email}
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-nama-lengkap"
                  className="block text-xs font-medium text-slate-700"
                >
                  Nama Lengkap <span className="text-red-600">*</span>
                </label>
                <input
                  id="reg-nama-lengkap"
                  type="text"
                  required
                  maxLength={150}
                  value={namaInput}
                  onChange={(e) => setNamaInput(e.target.value)}
                  placeholder="Contoh: Ustadz Ahmad Hasan"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Nama ini akan tertera pada kolom PENDAMPING di struk dispensasi.
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <UserPlus className="h-4 w-4" />
                {submitting ? 'Mengirim Pendaftaran...' : 'Daftar Sebagai Pendamping'}
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={onSignOut}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4" />
                Kembali ke Login
              </button>
            </form>
          ) : gateState?.mode === 'pending' ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div className="space-y-1.5">
                  <p className="font-semibold">Menunggu Persetujuan Admin</p>
                  <p className="leading-relaxed">
                    Pendaftaran atas nama <strong>{gateState.namaLengkap}</strong> (
                    <span className="font-mono">{gateState.email}</span>) sudah diterima.
                  </p>
                  <p className="leading-relaxed text-amber-800">
                    Minta Admin masuk menggunakan <strong>Password Admin</strong> lalu menyetujui di menu{' '}
                    <strong>Akun &amp; Admin</strong>. Halaman ini otomatis masuk setelah disetujui.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4" />
                Ganti Akun
              </button>
            </div>
          ) : gateState?.mode === 'rejected' ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                <div className="space-y-1.5">
                  <p className="font-semibold">Pendaftaran Ditolak</p>
                  <p className="leading-relaxed">
                    Permintaan akses untuk{' '}
                    <span className="font-mono">{gateState.email}</span> ditolak oleh Admin.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4" />
                Ganti Akun
              </button>
            </div>
          ) : gateState?.mode === 'error' ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                <div className="space-y-1.5">
                  <p className="font-semibold">Gagal Masuk</p>
                  <p className="leading-relaxed">{gateState.reason}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4" />
                Coba Lagi
              </button>
            </div>
          ) : (
            <>
              {/* Role Switcher: Admin vs Pendamping */}
              <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setRoleTab('admin');
                    setError(null);
                    setNotice(null);
                  }}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    roleTab === 'admin'
                      ? 'bg-white text-emerald-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Masuk Admin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRoleTab('pendamping');
                    setError(null);
                    setNotice(null);
                  }}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    roleTab === 'pendamping'
                      ? 'bg-white text-emerald-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <User className="h-3.5 w-3.5" />
                  Pendamping
                </button>
              </div>

              {error && (
                <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {notice && (
                <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                  {notice}
                </div>
              )}

              {roleTab === 'admin' ? (
                adminStatus && !adminStatus.configured ? (
                  <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
                    <p className="font-semibold">Konfigurasi Server Diperlukan</p>
                    <p className="leading-relaxed">
                      Tambahkan <code className="font-mono font-semibold">SUPABASE_SERVICE_ROLE_KEY</code> (dan opsional{' '}
                      <code className="font-mono font-semibold">ADMIN_PASSWORD</code>) pada Environment Variables Vercel / file{' '}
                      <code className="font-mono">.env</code> agar login password Admin aktif.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleAdminSubmit} className="space-y-4">
                    <div>
                      <h2 className="font-display text-lg font-bold text-slate-900">
                        {adminStatus?.needsInitialSetup
                          ? 'Buat Password Admin'
                          : 'Akses Admin'}
                      </h2>
                      <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                        {adminStatus?.needsInitialSetup
                          ? 'Belum ada password admin tersimpan. Buat password admin pertama kali untuk mengunci dan masuk ke panel Admin.'
                          : 'Masukkan Password Admin untuk mengelola santri, menyetujui pendamping, dan menyetujui surat.'}
                      </p>
                    </div>

                    <div>
                      <label htmlFor="admin-password-input" className="block text-xs font-medium text-slate-700">
                        Password Admin
                      </label>
                      <div className="relative mt-1">
                        <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          id="admin-password-input"
                          type={showAdminPass ? 'text' : 'password'}
                          required
                          minLength={adminStatus?.needsInitialSetup ? 6 : 1}
                          value={adminPassword}
                          onChange={(e) => setAdminPassword(e.target.value)}
                          placeholder={
                            adminStatus?.needsInitialSetup
                              ? 'Minimal 6 karakter'
                              : 'Masukkan password admin...'
                          }
                          className="min-h-[46px] w-full rounded-xl border border-slate-200 pl-9 pr-10 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAdminPass((prev) => !prev)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-700"
                          aria-label={showAdminPass ? 'Sembunyikan password' : 'Lihat password'}
                        >
                          {showAdminPass ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {adminStatus?.needsInitialSetup && (
                      <div>
                        <label
                          htmlFor="admin-password-confirm"
                          className="block text-xs font-medium text-slate-700"
                        >
                          Konfirmasi Password Admin
                        </label>
                        <input
                          id="admin-password-confirm"
                          type={showAdminPass ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={adminConfirmPassword}
                          onChange={(e) => setAdminConfirmPassword(e.target.value)}
                          placeholder="Ketik ulang password admin"
                          className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting || !authReady}
                      className="min-h-[48px] w-full rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-emerald-700"
                    >
                      {!authReady
                        ? 'Menghubungkan...'
                        : submitting
                        ? 'Memverifikasi...'
                        : adminStatus?.needsInitialSetup
                        ? 'Simpan Password & Masuk Admin'
                        : 'Masuk Sebagai Admin'}
                    </button>
                  </form>
                )
              ) : (
                <div>
                  <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setStaffMode('login');
                        setError(null);
                      }}
                      className={`min-h-[36px] rounded-lg text-xs font-medium transition-colors ${
                        staffMode === 'login'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Masuk
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStaffMode('signup');
                        setError(null);
                      }}
                      className={`min-h-[36px] rounded-lg text-xs font-medium transition-colors ${
                        staffMode === 'signup'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Daftar Baru
                    </button>
                  </div>

                  <form onSubmit={handleStaffAuth} className="space-y-3.5">
                    {staffMode === 'signup' && (
                      <div>
                        <label htmlFor="email-signup-name" className="block text-xs font-medium text-slate-700">
                          Nama Lengkap <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="email-signup-name"
                          type="text"
                          required
                          maxLength={150}
                          value={namaInput}
                          onChange={(e) => setNamaInput(e.target.value)}
                          placeholder="Contoh: Ustadz Ahmad Hasan"
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                        />
                        <p className="mt-1 text-[11px] text-slate-500">
                          Ditampilkan di kolom PENDAMPING pada struk dispensasi.
                        </p>
                      </div>
                    )}

                    <div>
                      <label htmlFor="email-auth-address" className="block text-xs font-medium text-slate-700">
                        Email <span className="text-red-600">*</span>
                      </label>
                      <div className="relative mt-1">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          id="email-auth-address"
                          type="email"
                          required
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="nama@email.com"
                          className="min-h-[44px] w-full rounded-xl border border-slate-200 pl-9 pr-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="email-auth-password" className="block text-xs font-medium text-slate-700">
                        Kata Sandi <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="email-auth-password"
                        type="password"
                        required
                        minLength={6}
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || !authReady}
                      className="min-h-[46px] w-full rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      {submitting
                        ? 'Memproses...'
                        : staffMode === 'signup'
                        ? 'Daftar Sebagai Pendamping'
                        : 'Masuk Sebagai Pendamping'}
                    </button>
                  </form>
                </div>
              )}

              <div className="mt-5 flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>
                  Data santri dan surat dispensasi dilindungi autentikasi dan kebijakan Row Level Security (RLS) Supabase.
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
