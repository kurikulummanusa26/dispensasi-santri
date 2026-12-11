import React, { useEffect, useState } from 'react';
import {
  History,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Plus,
  UserCog,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from './supabase';
import { supabaseService } from './services/supabaseService';
import { AjukanDispensasiSheet } from './components/AjukanDispensasiSheet';
import { AkunAdminView } from './components/AkunAdminView';
import { DashboardView } from './components/DashboardView';
import { AuthGateState, LoginScreen } from './components/LoginScreen';
import { RiwayatView } from './components/RiwayatView';
import { StrukPrintModal } from './components/StrukPrintModal';
import { ThumbnailFeedView } from './components/ThumbnailFeedView';
import {
  AuthSession,
  DispensasiRecord,
  SantriRecord,
  StaffInviteRecord,
  UserRecord,
} from './types/rtdb';

type NavTab = 'dashboard' | 'riwayat' | 'thumbnail' | 'akun';

const TAB_TITLES: Record<NavTab, string> = {
  dashboard: 'Dashboard Statistik',
  riwayat: 'Riwayat Surat',
  thumbnail: 'Feed Kartu Struk',
  akun: 'Akun & Admin',
};

export default function App() {
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [gateState, setGateState] = useState<AuthGateState>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');

  const [isFormSheetOpen, setIsFormSheetOpen] = useState(false);
  const [preselectedSantriId, setPreselectedSantriId] = useState<string | null>(null);
  const [printTarget, setPrintTarget] = useState<{ id: string; item: DispensasiRecord } | null>(
    null
  );

  // Realtime Supabase states
  const [santriMap, setSantriMap] = useState<Record<string, SantriRecord>>({});
  const [usersMap, setUsersMap] = useState<Record<string, UserRecord>>({});
  const [invitesMap, setInvitesMap] = useState<Record<string, StaffInviteRecord>>({});
  const [dispensasiMap, setDispensasiMap] = useState<Record<string, DispensasiRecord>>({});
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthReady(true);
      return;
    }

    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, authSession) => {
      const authUser = authSession?.user;
      if (!authUser) {
        if (!mounted) return;
        setSession(null);
        setGateState(null);
        setAuthReady(true);
        return;
      }

      // Defer async queries outside Supabase auth lock callback
      setTimeout(async () => {
        if (!mounted) return;
        try {
          const res = await supabaseService.resolveStaffSession(authUser);
          if (!mounted) return;
          if (res.state === 'active') {
            setSession(res.session);
            setGateState(null);
            setActiveTab('dashboard');
          } else if (res.state === 'needs-registration') {
            setSession(null);
            setGateState({
              mode: 'needs-registration',
              uid: res.uid,
              email: res.email,
              namaLengkap: res.defaultName,
            });
          } else if (res.state === 'pending') {
            setSession(null);
            setGateState({
              mode: 'pending',
              uid: res.uid,
              email: res.email,
              namaLengkap: res.namaLengkap,
            });
          } else if (res.state === 'rejected') {
            setSession(null);
            setGateState({
              mode: 'rejected',
              uid: res.uid,
              email: res.email,
              namaLengkap: res.namaLengkap,
            });
          } else {
            setSession(null);
            setGateState({
              mode: 'error',
              email: res.email,
              namaLengkap: '',
              reason: res.reason,
            });
          }
        } catch (err) {
          if (!mounted) return;
          setSession(null);
          setGateState({
            mode: 'error',
            email: authUser.email || '-',
            namaLengkap: '',
            reason: err instanceof Error ? err.message : 'Gagal memverifikasi akses akun.',
          });
        } finally {
          if (mounted) setAuthReady(true);
        }
      }, 0);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const gateMode = gateState?.mode;
  const gateUid = gateState?.uid;
  const gateEmail = gateState?.email;
  const gateNama = gateState?.namaLengkap;

  // Live listener when user is waiting for Admin approval (pending/rejected)
  useEffect(() => {
    if (
      !isSupabaseConfigured ||
      !authReady ||
      !gateUid ||
      (gateMode !== 'pending' && gateMode !== 'rejected')
    ) {
      return;
    }

    return supabaseService.subscribeOwnUserStatus(
      gateUid,
      (data) => {
        if (!data) {
          setGateState({
            mode: 'needs-registration',
            uid: gateUid,
            email: gateEmail || '-',
            namaLengkap: gateNama || '',
          });
          return;
        }
        if (data.status === 'active') {
          setSession({
            uid: gateUid,
            email: gateEmail || '-',
            namaLengkap: data.namaLengkap || gateNama || gateEmail || '-',
            role: data.role,
            loggedInAt: Date.now(),
          });
          setGateState(null);
          setActiveTab('dashboard');
          return;
        }
        if (data.status === 'rejected' && gateMode !== 'rejected') {
          setGateState({
            mode: 'rejected',
            uid: gateUid,
            email: gateEmail || '-',
            namaLengkap: data.namaLengkap || gateNama || '',
          });
        } else if (data.status === 'pending' && gateMode !== 'pending') {
          setGateState({
            mode: 'pending',
            uid: gateUid,
            email: gateEmail || '-',
            namaLengkap: data.namaLengkap || gateNama || '',
          });
        }
      },
      (err) => {
        setGateState({
          mode: 'error',
          email: gateEmail || '-',
          namaLengkap: gateNama || '',
          reason: err.message,
        });
      }
    );
  }, [authReady, gateUid, gateMode, gateEmail, gateNama]);

  const sessionUid = session?.uid;
  const sessionRole = session?.role;

  useEffect(() => {
    if (!isSupabaseConfigured || !authReady || !sessionUid || !sessionRole) return;
    setDbError(null);

    const handleErr = (err: Error) => {
      setDbError(`Kesalahan sinkronisasi Supabase: ${err.message}`);
    };

    const unsubSantri = supabaseService.subscribeSantri(setSantriMap, handleErr);
    const unsubDisp = supabaseService.subscribeDispensasi(setDispensasiMap, handleErr);

    let unsubUsers = () => {};
    let unsubInvites = () => {};
    if (sessionRole === 'admin') {
      unsubUsers = supabaseService.subscribeUsers(setUsersMap, handleErr);
      unsubInvites = supabaseService.subscribeStaffInvites(setInvitesMap, handleErr);
    } else {
      setUsersMap({});
      setInvitesMap({});
    }

    return () => {
      unsubSantri();
      unsubDisp();
      unsubUsers();
      unsubInvites();
    };
  }, [authReady, sessionUid, sessionRole]);

  const handleLogout = async () => {
    if (isSupabaseConfigured) {
      await supabaseService.logout();
    }
    setSession(null);
    setGateState(null);
    setSantriMap({});
    setUsersMap({});
    setInvitesMap({});
    setDispensasiMap({});
    setActiveTab('dashboard');
  };

  const handleOpenNewForm = (santriId?: string) => {
    setPreselectedSantriId(santriId || null);
    setIsFormSheetOpen(true);
  };

  if (!session) {
    return (
      <LoginScreen
        authReady={authReady}
        gateState={gateState}
        onRegistrationSubmitted={(namaLengkap) =>
          setGateState((prev) =>
            prev ? { ...prev, mode: 'pending', namaLengkap } : null
          )
        }
        onSignOut={handleLogout}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Left Sidebar (>= lg) */}
      <aside className="no-print hidden w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white lg:flex">
        <div>
          <div className="flex h-16 items-center border-b border-slate-200 px-6">
            <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
              PP Nurus Salam
            </span>
          </div>

          <div className="p-4">
            <button
              type="button"
              onClick={() => handleOpenNewForm()}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Ajukan Dispensasi
            </button>
          </div>

          <nav aria-label="Navigasi Desktop" className="space-y-1 px-4">
            {(
              [
                { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
                { id: 'riwayat', label: 'Riwayat Surat', Icon: History },
                { id: 'thumbnail', label: 'Feed Kartu Struk', Icon: LayoutGrid },
                { id: 'akun', label: 'Akun & Admin', Icon: UserCog },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = activeTab === id;
              const pendingCount =
                id === 'akun' && session.role === 'admin'
                  ? Object.values(usersMap).filter((u) => u.status === 'pending').length
                  : 0;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${active ? 'text-emerald-700' : 'text-slate-400'}`}
                    />
                    {label}
                  </span>
                  {pendingCount > 0 && (
                    <span className="font-mono text-[11px] font-semibold text-amber-700 tabular-nums">
                      ({pendingCount})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-slate-200 p-4">
          <div className="px-2 pb-3">
            <p className="truncate text-xs font-semibold text-slate-900">
              {session.namaLengkap}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-slate-500">
              Role: <span className="font-mono text-slate-700">{session.role}</span> · Supabase
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5 text-slate-500" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-12 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md lg:h-16 lg:px-6">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-display text-xs font-bold text-emerald-800 lg:hidden whitespace-nowrap">
              PPNS
            </span>
            <span className="text-slate-300 lg:hidden" aria-hidden="true">/</span>
            <h1 className="font-display text-sm font-bold text-slate-900 truncate lg:text-base">
              {TAB_TITLES[activeTab]}
            </h1>
          </div>

          <span className="truncate text-xs text-slate-500">
            {session.namaLengkap}
          </span>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-24 lg:px-6 lg:py-6 lg:pb-8">
          {dbError && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              {dbError}
            </div>
          )}

          {activeTab === 'dashboard' && (
            <DashboardView
              santriMap={santriMap}
              dispensasiMap={dispensasiMap}
              onOpenRiwayat={() => setActiveTab('riwayat')}
              onOpenNewForm={() => handleOpenNewForm()}
              onPrintStruk={(target) => setPrintTarget(target)}
            />
          )}

          {activeTab === 'riwayat' && (
            <RiwayatView
              session={session}
              usersMap={usersMap}
              dispensasiMap={dispensasiMap}
              onPrintStruk={(target) => setPrintTarget(target)}
              onOpenNewForm={() => handleOpenNewForm()}
            />
          )}

          {activeTab === 'thumbnail' && (
            <ThumbnailFeedView
              usersMap={usersMap}
              dispensasiMap={dispensasiMap}
              onPrintStruk={(target) => setPrintTarget(target)}
              onOpenNewForm={() => handleOpenNewForm()}
            />
          )}

          {activeTab === 'akun' && (
            <AkunAdminView
              session={session}
              usersMap={usersMap}
              invitesMap={invitesMap}
              santriMap={santriMap}
              onLogout={handleLogout}
              onProfileUpdated={(nextNama) =>
                setSession((prev) => (prev ? { ...prev, namaLengkap: nextNama } : prev))
              }
              onRequestDispensasi={(id) => handleOpenNewForm(id)}
            />
          )}
        </main>
      </div>

      {/* Bottom Navigation Bar (Mobile & Tablet < lg) */}
      <nav
        aria-label="Navigasi Bawah"
        className="no-print fixed bottom-0 left-0 right-0 z-40 grid h-[58px] grid-cols-5 items-center border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden"
      >
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className={`flex min-h-[44px] flex-col items-center justify-center transition-colors ${
            activeTab === 'dashboard' ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-900'
          }`}
          aria-label="Dashboard"
        >
          <LayoutDashboard
            className="h-[21px] w-[21px]"
            strokeWidth={activeTab === 'dashboard' ? 2.4 : 1.8}
          />
          <span className="mt-0.5 text-[10px] font-medium tracking-tight">Dashboard</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('riwayat')}
          className={`flex min-h-[44px] flex-col items-center justify-center transition-colors ${
            activeTab === 'riwayat' ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-900'
          }`}
          aria-label="Riwayat"
        >
          <History
            className="h-[21px] w-[21px]"
            strokeWidth={activeTab === 'riwayat' ? 2.4 : 1.8}
          />
          <span className="mt-0.5 text-[10px] font-medium tracking-tight">Riwayat</span>
        </button>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => handleOpenNewForm()}
            className="-mt-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-lg shadow-emerald-900/25 active:scale-95 transition-transform"
            aria-label="Ajukan Dispensasi Baru"
          >
            <Plus className="h-6 w-6" strokeWidth={2.4} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('thumbnail')}
          className={`flex min-h-[44px] flex-col items-center justify-center transition-colors ${
            activeTab === 'thumbnail' ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-900'
          }`}
          aria-label="Thumbnail Struk"
        >
          <LayoutGrid
            className="h-[21px] w-[21px]"
            strokeWidth={activeTab === 'thumbnail' ? 2.4 : 1.8}
          />
          <span className="mt-0.5 text-[10px] font-medium tracking-tight">Thumbnail</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('akun')}
          className={`flex min-h-[44px] flex-col items-center justify-center transition-colors ${
            activeTab === 'akun' ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-900'
          }`}
          aria-label="Akun dan Admin"
        >
          <UserCog
            className="h-[21px] w-[21px]"
            strokeWidth={activeTab === 'akun' ? 2.4 : 1.8}
          />
          <span className="mt-0.5 text-[10px] font-medium tracking-tight">Akun</span>
        </button>
      </nav>

      {/* Modals & Bottom Sheets */}
      <AjukanDispensasiSheet
        isOpen={isFormSheetOpen}
        onClose={() => {
          setIsFormSheetOpen(false);
          setPreselectedSantriId(null);
        }}
        session={session}
        santriMap={santriMap}
        dispensasiMap={dispensasiMap}
        preselectedSantriId={preselectedSantriId}
      />

      <StrukPrintModal
        target={printTarget}
        usersMap={usersMap}
        onClose={() => setPrintTarget(null)}
      />
    </div>
  );
}
