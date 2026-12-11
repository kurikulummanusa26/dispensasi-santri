import { RealtimePostgresChangesPayload, User } from '@supabase/supabase-js';
import { BOOTSTRAPPED_ADMIN_EMAIL, requireSupabase } from '../supabase';
import {
  AuthSession,
  DispensasiRecord,
  DispensasiStatus,
  SantriRecord,
  StaffInviteRecord,
  UserApprovalStatus,
  UserRecord,
  UserRole,
} from '../types/rtdb';

export { BOOTSTRAPPED_ADMIN_EMAIL };

function toEpochMs(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? Date.now() : ms;
  }
  return Date.now();
}

export function sanitizeRecordId(raw: string, fallbackPrefix = 'ID'): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 100);
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}

function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

interface DbAppUserRow {
  uid: string;
  email: string;
  nama_lengkap: string;
  role: string;
  status: string;
  invite_id: string | null;
  created_at: string;
  updated_at: string;
}

interface DbStaffInviteRow {
  id: string;
  email: string;
  nama_lengkap: string;
  role: string;
  created_by_uid: string | null;
  created_at: string;
}

interface DbSantriRow {
  id: string;
  nama: string;
  kelas: string;
  created_by_uid: string | null;
  created_at: string;
  updated_at: string;
}

interface DbDispensasiRow {
  id: string;
  nomor_surat: string;
  santri_id: string;
  nama_santri: string;
  kelas: string;
  hari_jam: string;
  tanggal_keluar: string;
  jenis_alasan: DispensasiRecord['jenisAlasan'];
  kondisi_seragam: DispensasiRecord['kondisiSeragam'] | null;
  keterangan_manual: string | null;
  status: DispensasiStatus;
  pendamping_uid: string;
  pendamping_nama: string;
  disetujui_oleh: string | null;
  waktu_kembali_aktual: string | null;
  created_at: string;
  updated_at: string;
}

function mapUserRow(d: DbAppUserRow): UserRecord {
  const rawStatus = d.status as UserApprovalStatus;
  const status: UserApprovalStatus =
    rawStatus === 'pending' || rawStatus === 'rejected' || rawStatus === 'active'
      ? rawStatus
      : 'active';
  return {
    uid: String(d.uid),
    email: String(d.email || ''),
    namaLengkap: String(d.nama_lengkap || ''),
    role: d.role === 'admin' ? 'admin' : 'pendamping',
    status,
    inviteId: d.invite_id || undefined,
    createdAt: toEpochMs(d.created_at),
    updatedAt: toEpochMs(d.updated_at),
  };
}

function mapInviteRow(d: DbStaffInviteRow): StaffInviteRecord {
  return {
    email: String(d.email || ''),
    namaLengkap: String(d.nama_lengkap || ''),
    role: d.role === 'admin' ? 'admin' : 'pendamping',
    createdByUid: String(d.created_by_uid || ''),
    createdAt: toEpochMs(d.created_at),
  };
}

function mapSantriRow(d: DbSantriRow): SantriRecord {
  return {
    nama: String(d.nama || ''),
    kelas: String(d.kelas || ''),
    createdByUid: d.created_by_uid || undefined,
    createdAt: toEpochMs(d.created_at),
    updatedAt: toEpochMs(d.updated_at),
  };
}

function mapDispensasiRow(d: DbDispensasiRow): DispensasiRecord {
  return {
    nomorSurat: String(d.nomor_surat || d.id),
    santriId: String(d.santri_id || ''),
    namaSantri: String(d.nama_santri || ''),
    kelas: String(d.kelas || ''),
    hariJam: String(d.hari_jam || ''),
    tanggalKeluar: String(d.tanggal_keluar || ''),
    jenisAlasan: d.jenis_alasan,
    kondisiSeragam: d.kondisi_seragam || undefined,
    keteranganManual: d.keterangan_manual || undefined,
    status: d.status,
    pendampingUid: d.pendamping_uid || undefined,
    pendampingNama: String(d.pendamping_nama || '-'),
    disetujuiOleh: d.disetujui_oleh || undefined,
    waktuKembaliAktual: d.waktu_kembali_aktual || undefined,
    createdAt: toEpochMs(d.created_at),
    updatedAt: toEpochMs(d.updated_at),
  };
}

export type StaffResolution =
  | { state: 'active'; session: AuthSession }
  | { state: 'needs-registration'; uid: string; email: string; defaultName: string }
  | { state: 'pending'; uid: string; email: string; namaLengkap: string }
  | { state: 'rejected'; uid: string; email: string; namaLengkap: string }
  | { state: 'error'; email: string; reason: string };

export interface AdminStatusResponse {
  configured: boolean;
  needsInitialSetup: boolean;
  hasEnvPassword: boolean;
  error?: string;
}

export const supabaseService = {
  async getAdminStatus(): Promise<AdminStatusResponse> {
    const res = await fetch('/api/admin-status');
    const data = (await res.json().catch(() => ({}))) as Partial<AdminStatusResponse>;
    return {
      configured: Boolean(data.configured),
      needsInitialSetup: Boolean(data.needsInitialSetup),
      hasEnvPassword: Boolean(data.hasEnvPassword),
      error: data.error,
    };
  },

  async loginAdminWithPassword(
    password: string,
    mode: 'login' | 'setup' = 'login'
  ): Promise<void> {
    const client = requireSupabase();
    const res = await fetch('/api/admin-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password, mode }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      refresh_token?: string;
      error?: string;
      needsInitialSetup?: boolean;
    };

    if (!res.ok || !data.access_token || !data.refresh_token) {
      const err = new Error(data.error || 'Gagal masuk sebagai Admin.') as Error & {
        needsInitialSetup?: boolean;
      };
      if (data.needsInitialSetup) err.needsInitialSetup = true;
      throw err;
    }

    const { error } = await client.auth.setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
    });
    if (error) throw new Error(error.message);
  },

  async signInWithEmail(email: string, password: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw new Error(error.message);
  },

  async signUpWithEmail(params: {
    email: string;
    password: string;
    namaLengkap: string;
  }): Promise<{ needsEmailConfirmation: boolean; email: string }> {
    const client = requireSupabase();
    const cleanEmail = params.email.trim().toLowerCase();
    const cleanName = clampString(params.namaLengkap, 150);

    const res = await fetch('/api/staff-register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: cleanEmail,
        password: params.password,
        namaLengkap: cleanName,
      }),
    });

    const body = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      refresh_token?: string;
      fallbackToClientSignUp?: boolean;
      needsManualLogin?: boolean;
      error?: string;
    };

    if (res.ok) {
      if (body.access_token && body.refresh_token) {
        const { error: sessErr } = await client.auth.setSession({
          access_token: body.access_token,
          refresh_token: body.refresh_token,
        });
        if (sessErr) throw new Error(sessErr.message);
      }
      return { needsEmailConfirmation: false, email: cleanEmail };
    }

    if (body.fallbackToClientSignUp) {
      const { data, error } = await client.auth.signUp({
        email: cleanEmail,
        password: params.password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { full_name: cleanName },
        },
      });
      if (error) throw new Error(error.message);
      return {
        needsEmailConfirmation: !data.session,
        email: cleanEmail,
      };
    }

    throw new Error(body.error || 'Gagal mendaftar akun pendamping.');
  },

  async logout(): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.auth.signOut();
    if (error) throw new Error(error.message);
  },

  async resolveStaffSession(authUser: User): Promise<StaffResolution> {
    const client = requireSupabase();
    const emailLower = (authUser.email || '').trim().toLowerCase();
    const displayName =
      (typeof authUser.user_metadata?.full_name === 'string' && authUser.user_metadata.full_name) ||
      (typeof authUser.user_metadata?.name === 'string' && authUser.user_metadata.name) ||
      '';

    if (!emailLower) {
      return {
        state: 'error',
        email: '-',
        reason: 'Akun tidak memiliki alamat email yang valid.',
      };
    }

    const uid = authUser.id;
    const { data: existingUser, error: userErr } = await client
      .from('app_users')
      .select('*')
      .eq('uid', uid)
      .maybeSingle<DbAppUserRow>();

    if (userErr) {
      throw new Error(`Gagal memeriksa profil pengguna: ${userErr.message}`);
    }

    if (existingUser) {
      const role: UserRole = existingUser.role === 'admin' ? 'admin' : 'pendamping';
      const status = (existingUser.status as UserApprovalStatus) || 'active';
      const namaLengkap = String(existingUser.nama_lengkap || displayName || emailLower);

      if (status === 'pending') {
        return { state: 'pending', uid, email: emailLower, namaLengkap };
      }
      if (status === 'rejected') {
        return { state: 'rejected', uid, email: emailLower, namaLengkap };
      }
      return {
        state: 'active',
        session: {
          uid,
          email: emailLower,
          namaLengkap,
          role,
          loggedInAt: Date.now(),
        },
      };
    }

    // Bootstrap admin utama saat login pertama kali
    if (emailLower === BOOTSTRAPPED_ADMIN_EMAIL) {
      const namaLengkap = clampString(displayName || 'Administrator Pondok', 150);
      const { error: insertErr } = await client.from('app_users').insert({
        uid,
        email: emailLower,
        nama_lengkap: namaLengkap,
        role: 'admin',
        status: 'active',
      });
      if (insertErr) {
        throw new Error(`Gagal mendaftarkan Admin utama: ${insertErr.message}`);
      }
      return {
        state: 'active',
        session: {
          uid,
          email: emailLower,
          namaLengkap,
          role: 'admin',
          loggedInAt: Date.now(),
        },
      };
    }

    // Cek apakah email sudah diundang oleh Admin di staff_invites
    const { data: inviteData, error: inviteErr } = await client
      .from('staff_invites')
      .select('*')
      .eq('email', emailLower)
      .limit(1)
      .maybeSingle<DbStaffInviteRow>();

    if (inviteErr) {
      throw new Error(`Gagal memeriksa undangan staf: ${inviteErr.message}`);
    }

    if (!inviteData) {
      const defaultName = clampString(
        displayName || emailLower.split('@')[0] || 'Pendamping Baru',
        150
      );
      return {
        state: 'needs-registration',
        uid,
        email: emailLower,
        defaultName,
      };
    }

    const role: UserRole = inviteData.role === 'admin' ? 'admin' : 'pendamping';
    const namaLengkap = clampString(
      String(inviteData.nama_lengkap || displayName || emailLower),
      150
    );

    const { error: createInvitedErr } = await client.from('app_users').insert({
      uid,
      email: emailLower,
      nama_lengkap: namaLengkap,
      role,
      status: 'active',
      invite_id: inviteData.id,
    });

    if (createInvitedErr) {
      throw new Error(`Gagal mengaktifkan akun undangan: ${createInvitedErr.message}`);
    }

    return {
      state: 'active',
      session: {
        uid,
        email: emailLower,
        namaLengkap,
        role,
        loggedInAt: Date.now(),
      },
    };
  },

  async registerSelf(params: {
    uid: string;
    email: string;
    namaLengkap: string;
  }): Promise<void> {
    const client = requireSupabase();
    const cleanName = clampString(params.namaLengkap, 150);
    const cleanEmail = clampString(params.email, 160).toLowerCase();
    if (!cleanName || !cleanEmail) {
      throw new Error('Nama lengkap dan email wajib diisi.');
    }

    const { error } = await client.from('app_users').insert({
      uid: params.uid,
      email: cleanEmail,
      nama_lengkap: cleanName,
      role: 'pendamping',
      status: 'pending',
    });

    if (error) {
      throw new Error(`Gagal mengirim pendaftaran: ${error.message}`);
    }
  },

  subscribeOwnUserStatus(
    uid: string,
    onUpdate: (data: { status: UserApprovalStatus; role: UserRole; namaLengkap: string } | null) => void,
    onError: (err: Error) => void
  ): () => void {
    const client = requireSupabase();
    let cancelled = false;

    const channel = client
      .channel(`own-user-${uid}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'app_users',
          filter: `uid=eq.${uid}`,
        },
        (payload: RealtimePostgresChangesPayload<DbAppUserRow>) => {
          if (cancelled) return;
          if (payload.eventType === 'DELETE') {
            onUpdate(null);
            return;
          }
          const d = payload.new as DbAppUserRow;
          onUpdate({
            status: (d.status as UserApprovalStatus) || 'active',
            role: d.role === 'admin' ? 'admin' : 'pendamping',
            namaLengkap: String(d.nama_lengkap || ''),
          });
        }
      )
      .subscribe((status, err) => {
        if (status === 'CHANNEL_ERROR' && err && !cancelled) {
          onError(new Error(err.message));
        }
      });

    return () => {
      cancelled = true;
      void client.removeChannel(channel);
    };
  },

  subscribeSantri(
    onData: (map: Record<string, SantriRecord>) => void,
    onError: (err: Error) => void
  ): () => void {
    const client = requireSupabase();
    let cancelled = false;
    let current: Record<string, SantriRecord> = {};

    const loadInitial = async () => {
      const { data, error } = await client
        .from('santri')
        .select('*')
        .order('nama', { ascending: true })
        .limit(2000);
      if (cancelled) return;
      if (error) {
        onError(new Error(error.message));
        return;
      }
      const next: Record<string, SantriRecord> = {};
      (data as DbSantriRow[]).forEach((row) => {
        next[row.id] = mapSantriRow(row);
      });
      current = next;
      onData({ ...current });
    };

    void loadInitial();

    const channel = client
      .channel('santri-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'santri' },
        (payload: RealtimePostgresChangesPayload<DbSantriRow>) => {
          if (cancelled) return;
          if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as Partial<DbSantriRow>;
            if (oldRow.id) {
              const copy = { ...current };
              delete copy[oldRow.id];
              current = copy;
              onData(copy);
            } else {
              void loadInitial();
            }
            return;
          }
          const newRow = payload.new as DbSantriRow;
          current = { ...current, [newRow.id]: mapSantriRow(newRow) };
          onData(current);
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      void client.removeChannel(channel);
    };
  },

  subscribeDispensasi(
    onData: (map: Record<string, DispensasiRecord>) => void,
    onError: (err: Error) => void
  ): () => void {
    const client = requireSupabase();
    let cancelled = false;
    let current: Record<string, DispensasiRecord> = {};

    const loadInitial = async () => {
      const { data, error } = await client
        .from('dispensasi')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1000);
      if (cancelled) return;
      if (error) {
        onError(new Error(error.message));
        return;
      }
      const next: Record<string, DispensasiRecord> = {};
      (data as DbDispensasiRow[]).forEach((row) => {
        next[row.id] = mapDispensasiRow(row);
      });
      current = next;
      onData({ ...current });
    };

    void loadInitial();

    const channel = client
      .channel('dispensasi-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'dispensasi' },
        (payload: RealtimePostgresChangesPayload<DbDispensasiRow>) => {
          if (cancelled) return;
          if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as Partial<DbDispensasiRow>;
            if (oldRow.id) {
              const copy = { ...current };
              delete copy[oldRow.id];
              current = copy;
              onData(copy);
            } else {
              void loadInitial();
            }
            return;
          }
          const newRow = payload.new as DbDispensasiRow;
          current = { ...current, [newRow.id]: mapDispensasiRow(newRow) };
          onData(current);
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      void client.removeChannel(channel);
    };
  },

  subscribeUsers(
    onData: (map: Record<string, UserRecord>) => void,
    onError: (err: Error) => void
  ): () => void {
    const client = requireSupabase();
    let cancelled = false;
    let current: Record<string, UserRecord> = {};

    const loadInitial = async () => {
      const { data, error } = await client.from('app_users').select('*').limit(500);
      if (cancelled) return;
      if (error) {
        onError(new Error(error.message));
        return;
      }
      const next: Record<string, UserRecord> = {};
      (data as DbAppUserRow[]).forEach((row) => {
        next[row.uid] = mapUserRow(row);
      });
      current = next;
      onData({ ...current });
    };

    void loadInitial();

    const channel = client
      .channel('app-users-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'app_users' },
        (payload: RealtimePostgresChangesPayload<DbAppUserRow>) => {
          if (cancelled) return;
          if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as Partial<DbAppUserRow>;
            if (oldRow.uid) {
              const copy = { ...current };
              delete copy[oldRow.uid];
              current = copy;
              onData(copy);
            } else {
              void loadInitial();
            }
            return;
          }
          const newRow = payload.new as DbAppUserRow;
          current = { ...current, [newRow.uid]: mapUserRow(newRow) };
          onData(current);
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      void client.removeChannel(channel);
    };
  },

  subscribeStaffInvites(
    onData: (map: Record<string, StaffInviteRecord>) => void,
    onError: (err: Error) => void
  ): () => void {
    const client = requireSupabase();
    let cancelled = false;
    let current: Record<string, StaffInviteRecord> = {};

    const loadInitial = async () => {
      const { data, error } = await client.from('staff_invites').select('*').limit(500);
      if (cancelled) return;
      if (error) {
        onError(new Error(error.message));
        return;
      }
      const next: Record<string, StaffInviteRecord> = {};
      (data as DbStaffInviteRow[]).forEach((row) => {
        next[row.id] = mapInviteRow(row);
      });
      current = next;
      onData({ ...current });
    };

    void loadInitial();

    const channel = client
      .channel('staff-invites-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'staff_invites' },
        (payload: RealtimePostgresChangesPayload<DbStaffInviteRow>) => {
          if (cancelled) return;
          if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as Partial<DbStaffInviteRow>;
            if (oldRow.id) {
              const copy = { ...current };
              delete copy[oldRow.id];
              current = copy;
              onData(copy);
            } else {
              void loadInitial();
            }
            return;
          }
          const newRow = payload.new as DbStaffInviteRow;
          current = { ...current, [newRow.id]: mapInviteRow(newRow) };
          onData(current);
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      void client.removeChannel(channel);
    };
  },

  async createDispensasi(params: {
    nomorSurat: string;
    santriId: string;
    namaSantri: string;
    kelas: string;
    hariJam: string;
    tanggalKeluar: string;
    jenisAlasan: DispensasiRecord['jenisAlasan'];
    kondisiSeragam?: DispensasiRecord['kondisiSeragam'];
    keteranganManual?: string;
    status: DispensasiStatus;
    pendampingUid: string;
    pendampingNama: string;
  }): Promise<void> {
    const client = requireSupabase();
    const cleanId = sanitizeRecordId(params.nomorSurat, 'DISP');
    const { error } = await client.from('dispensasi').insert({
      id: cleanId,
      nomor_surat: clampString(params.nomorSurat, 32),
      santri_id: sanitizeRecordId(params.santriId, 'S'),
      nama_santri: clampString(params.namaSantri, 150),
      kelas: clampString(params.kelas, 50),
      hari_jam: clampString(params.hariJam, 80),
      tanggal_keluar: clampString(params.tanggalKeluar, 40),
      jenis_alasan: params.jenisAlasan,
      kondisi_seragam: params.kondisiSeragam || null,
      keterangan_manual: params.keteranganManual?.trim()
        ? clampString(params.keteranganManual, 500)
        : null,
      status: params.status,
      pendamping_uid: params.pendampingUid,
      pendamping_nama: clampString(params.pendampingNama, 150),
    });

    if (error) {
      throw new Error(`Gagal menyimpan surat dispensasi: ${error.message}`);
    }
  },

  async updateDispensasiStatus(
    id: string,
    updates: {
      status: DispensasiStatus;
      disetujuiOleh?: string;
      waktuKembaliAktual?: string;
    }
  ): Promise<void> {
    const client = requireSupabase();
    const payload: Record<string, unknown> = {
      status: updates.status,
    };
    if (updates.disetujuiOleh) {
      payload.disetujui_oleh = clampString(updates.disetujuiOleh, 150);
    }
    if (updates.waktuKembaliAktual) {
      payload.waktu_kembali_aktual = clampString(updates.waktuKembaliAktual, 80);
    }

    const { error } = await client.from('dispensasi').update(payload).eq('id', id);
    if (error) {
      throw new Error(`Gagal memperbarui status dispensasi: ${error.message}`);
    }
  },

  async deleteDispensasi(id: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('dispensasi').delete().eq('id', id);
    if (error) {
      throw new Error(`Gagal menghapus riwayat dispensasi: ${error.message}`);
    }
  },

  async addSantri(params: {
    nama: string;
    kelas: string;
    uid: string;
    existingCount: number;
  }): Promise<string> {
    const client = requireSupabase();
    const newId = sanitizeRecordId(
      `S_${String(params.existingCount + 1).padStart(3, '0')}_${Date.now().toString(36).toUpperCase()}`
    );
    const { error } = await client.from('santri').insert({
      id: newId,
      nama: clampString(params.nama, 150),
      kelas: clampString(params.kelas, 50),
      created_by_uid: params.uid,
    });
    if (error) {
      throw new Error(`Gagal menambahkan data santri: ${error.message}`);
    }
    return newId;
  },

  async deleteSantri(id: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('santri').delete().eq('id', id);
    if (error) {
      throw new Error(`Gagal menghapus data santri: ${error.message}`);
    }
  },

  async clearAllSantri(): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('santri').delete().neq('id', '');
    if (error) {
      throw new Error(`Gagal menghapus seluruh data santri: ${error.message}`);
    }
  },

  async importSantriBatch(params: {
    rows: Array<{ id?: string; data: SantriRecord }>;
    existingIds: string[];
    replaceAll: boolean;
    uid: string;
  }): Promise<number> {
    const client = requireSupabase();
    if (params.replaceAll) {
      await this.clearAllSantri();
    }

    const baseIndex = params.replaceAll ? 1 : params.existingIds.length + 1;
    const usedKeys = new Set(params.replaceAll ? [] : params.existingIds);
    const entries: Array<{
      id: string;
      nama: string;
      kelas: string;
      created_by_uid: string;
    }> = [];

    params.rows.forEach((row, idx) => {
      let key = row.id
        ? sanitizeRecordId(row.id, 'S')
        : `S_${String(baseIndex + idx).padStart(3, '0')}`;
      if (usedKeys.has(key)) {
        key = sanitizeRecordId(
          `${key}_${Date.now().toString(36).slice(-3).toUpperCase()}_${idx}`
        );
      }
      usedKeys.add(key);
      entries.push({
        id: key,
        nama: clampString(row.data.nama, 150),
        kelas: clampString(row.data.kelas, 50),
        created_by_uid: params.uid,
      });
    });

    for (let i = 0; i < entries.length; i += 400) {
      const chunk = entries.slice(i, i + 400);
      const { error } = await client.from('santri').upsert(chunk, { onConflict: 'id' });
      if (error) {
        throw new Error(`Gagal mengunggah data santri: ${error.message}`);
      }
    }

    return entries.length;
  },

  async addStaffInvite(params: {
    email: string;
    namaLengkap: string;
    role: UserRole;
    uid: string;
  }): Promise<string> {
    const client = requireSupabase();
    const emailLower = clampString(params.email, 160).toLowerCase();
    const inviteId = sanitizeRecordId(emailLower, 'inv');

    const { error } = await client.from('staff_invites').upsert(
      {
        id: inviteId,
        email: emailLower,
        nama_lengkap: clampString(params.namaLengkap, 150),
        role: params.role,
        created_by_uid: params.uid,
      },
      { onConflict: 'email' }
    );
    if (error) {
      throw new Error(`Gagal menyimpan undangan staf: ${error.message}`);
    }
    return inviteId;
  },

  async deleteStaffInvite(inviteId: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('staff_invites').delete().eq('id', inviteId);
    if (error) {
      throw new Error(`Gagal menghapus undangan staf: ${error.message}`);
    }
  },

  async updateUserProfile(
    userId: string,
    updates: { namaLengkap: string; role?: UserRole; status?: UserApprovalStatus }
  ): Promise<void> {
    const client = requireSupabase();
    const payload: Record<string, unknown> = {
      nama_lengkap: clampString(updates.namaLengkap, 150),
    };
    if (updates.role) {
      payload.role = updates.role;
    }
    if (updates.status) {
      payload.status = updates.status;
    }

    const { error } = await client.from('app_users').update(payload).eq('uid', userId);
    if (error) {
      throw new Error(`Gagal memperbarui profil user: ${error.message}`);
    }
  },

  async approveOrRejectRegistration(params: {
    uid: string;
    namaLengkap: string;
    role: UserRole;
    status: UserApprovalStatus;
  }): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('app_users')
      .update({
        nama_lengkap: clampString(params.namaLengkap, 150),
        role: params.role,
        status: params.status,
      })
      .eq('uid', params.uid);

    if (error) {
      throw new Error(`Gagal memproses persetujuan user: ${error.message}`);
    }
  },

  async deleteUserProfile(userId: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('app_users').delete().eq('uid', userId);
    if (error) {
      throw new Error(`Gagal menghapus profil user: ${error.message}`);
    }
  },
};
