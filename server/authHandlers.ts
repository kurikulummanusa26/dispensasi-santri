import { createClient } from '@supabase/supabase-js';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

export interface HandlerResult {
  status: number;
  body: Record<string, unknown>;
}

const DEFAULT_ADMIN_EMAIL = 'admin@ppnurussalam.local';

function getServerEnv() {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const supabaseAnonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const envAdminPassword = (process.env.ADMIN_PASSWORD || '').trim();
  const adminEmail = (
    process.env.ADMIN_EMAIL ||
    process.env.VITE_ADMIN_EMAIL ||
    DEFAULT_ADMIN_EMAIL
  )
    .trim()
    .toLowerCase();

  return {
    supabaseUrl,
    supabaseAnonKey,
    serviceRoleKey,
    envAdminPassword,
    adminEmail,
  };
}

function hashPasswordScrypt(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyScryptHash(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

function verifyPlainSecret(provided: string, expected: string): boolean {
  const h1 = createHash('sha256').update(provided).digest();
  const h2 = createHash('sha256').update(expected).digest();
  return timingSafeEqual(h1, h2);
}

export async function readJsonBody(
  req: IncomingMessage & { body?: unknown }
): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes <= 64 * 1024) {
        chunks.push(chunk);
      }
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        const parsed = raw ? JSON.parse(raw) : {};
        resolve(parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

export async function handleAdminStatus(): Promise<HandlerResult> {
  const env = getServerEnv();
  if (!env.supabaseUrl || !env.supabaseAnonKey || !env.serviceRoleKey) {
    return {
      status: 200,
      body: {
        configured: false,
        needsInitialSetup: false,
        hasEnvPassword: Boolean(env.envAdminPassword),
      },
    };
  }

  if (env.envAdminPassword) {
    return {
      status: 200,
      body: {
        configured: true,
        needsInitialSetup: false,
        hasEnvPassword: true,
      },
    };
  }

  const adminClient = createClient(env.supabaseUrl, env.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await adminClient
    .from('app_settings')
    .select('key')
    .eq('key', 'admin_password_hash')
    .maybeSingle();

  if (error) {
    return {
      status: 500,
      body: {
        configured: true,
        needsInitialSetup: false,
        hasEnvPassword: false,
        error: `Gagal memeriksa pengaturan admin: ${error.message}`,
      },
    };
  }

  return {
    status: 200,
    body: {
      configured: true,
      needsInitialSetup: !data,
      hasEnvPassword: false,
    },
  };
}

export async function handleAdminLogin(body: Record<string, unknown>): Promise<HandlerResult> {
  const password = typeof body.password === 'string' ? body.password : '';
  const mode = body.mode === 'setup' ? 'setup' : 'login';

  if (!password || password.length > 200) {
    return {
      status: 400,
      body: { error: 'Password Admin wajib diisi.' },
    };
  }

  const env = getServerEnv();
  if (!env.supabaseUrl || !env.supabaseAnonKey || !env.serviceRoleKey) {
    return {
      status: 503,
      body: {
        error:
          'Konfigurasi server Supabase belum lengkap. Pastikan VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, dan SUPABASE_SERVICE_ROLE_KEY sudah diisi di .env atau Vercel Environment Variables.',
      },
    };
  }

  const adminClient = createClient(env.supabaseUrl, env.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (env.envAdminPassword) {
    if (!verifyPlainSecret(password, env.envAdminPassword)) {
      return { status: 401, body: { error: 'Password Admin salah.' } };
    }
  } else {
    const { data: settingRow, error: settingErr } = await adminClient
      .from('app_settings')
      .select('value')
      .eq('key', 'admin_password_hash')
      .maybeSingle<{ value: string }>();

    if (settingErr) {
      return {
        status: 500,
        body: { error: `Gagal memeriksa pengaturan admin: ${settingErr.message}` },
      };
    }

    if (settingRow) {
      if (mode === 'setup') {
        return {
          status: 409,
          body: { error: 'Password Admin sudah pernah diatur. Silakan masuk dengan password tersebut.' },
        };
      }
      if (!verifyScryptHash(password, settingRow.value)) {
        return { status: 401, body: { error: 'Password Admin salah.' } };
      }
    } else {
      if (mode !== 'setup') {
        return {
          status: 428,
          body: {
            needsInitialSetup: true,
            error: 'Password Admin belum diatur. Silakan buat password admin terlebih dahulu.',
          },
        };
      }
      if (password.length < 6) {
        return {
          status: 400,
          body: { error: 'Password Admin minimal 6 karakter.' },
        };
      }
      const hashed = hashPasswordScrypt(password);
      const { error: insertHashErr } = await adminClient
        .from('app_settings')
        .insert({ key: 'admin_password_hash', value: hashed });

      if (insertHashErr) {
        return {
          status: insertHashErr.code === '23505' ? 409 : 500,
          body: { error: `Gagal menyimpan password admin: ${insertHashErr.message}` },
        };
      }
    }
  }

  const ephemeralSecret = randomBytes(24).toString('base64url');

  // Cari atau buat akun Admin di Supabase Auth
  const { data: existingProfile } = await adminClient
    .from('app_users')
    .select('uid, nama_lengkap')
    .eq('email', env.adminEmail)
    .maybeSingle<{ uid: string; nama_lengkap: string }>();

  let adminUid = existingProfile?.uid || '';
  let adminNama = existingProfile?.nama_lengkap || 'Administrator Pondok';

  if (!adminUid) {
    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email: env.adminEmail,
      password: ephemeralSecret,
      email_confirm: true,
      user_metadata: { full_name: adminNama },
    });

    if (created?.user) {
      adminUid = created.user.id;
    } else if (createErr) {
      // Fallback: cari user di auth.users jika sudah ada sebelumnya
      const { data: listed } = await adminClient.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      const found = listed?.users?.find(
        (u) => (u.email || '').toLowerCase() === env.adminEmail
      );
      if (!found) {
        return {
          status: 500,
          body: { error: `Gagal menyiapkan akun admin: ${createErr.message}` },
        };
      }
      adminUid = found.id;
    }
  }

  const { error: updateAuthErr } = await adminClient.auth.admin.updateUserById(adminUid, {
    password: ephemeralSecret,
    email_confirm: true,
  });

  if (updateAuthErr) {
    return {
      status: 500,
      body: { error: `Gagal memperbarui sesi admin: ${updateAuthErr.message}` },
    };
  }

  const { error: upsertErr } = await adminClient.from('app_users').upsert(
    {
      uid: adminUid,
      email: env.adminEmail,
      nama_lengkap: adminNama,
      role: 'admin',
      status: 'active',
    },
    { onConflict: 'uid' }
  );

  if (upsertErr) {
    return {
      status: 500,
      body: { error: `Gagal menyinkronkan profil admin: ${upsertErr.message}` },
    };
  }

  const authClient = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: signedIn, error: signInErr } = await authClient.auth.signInWithPassword({
    email: env.adminEmail,
    password: ephemeralSecret,
  });

  if (signInErr || !signedIn.session) {
    return {
      status: 500,
      body: {
        error: `Gagal membuat sesi login admin: ${signInErr?.message || 'Session kosong'}`,
      },
    };
  }

  return {
    status: 200,
    body: {
      access_token: signedIn.session.access_token,
      refresh_token: signedIn.session.refresh_token,
    },
  };
}

export async function handleStaffRegister(body: Record<string, unknown>): Promise<HandlerResult> {
  const emailRaw = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const namaRaw = typeof body.namaLengkap === 'string' ? body.namaLengkap.trim() : '';

  if (!emailRaw || !emailRaw.includes('@') || emailRaw.length > 160) {
    return { status: 400, body: { error: 'Alamat email tidak valid.' } };
  }
  if (!namaRaw || namaRaw.length > 150) {
    return { status: 400, body: { error: 'Nama lengkap wajib diisi (maks 150 karakter).' } };
  }
  if (!password || password.length < 6 || password.length > 200) {
    return { status: 400, body: { error: 'Kata sandi minimal 6 karakter.' } };
  }

  const env = getServerEnv();
  if (emailRaw === env.adminEmail) {
    return {
      status: 403,
      body: { error: 'Gunakan tab Masuk Admin untuk mengakses akun Admin utama.' },
    };
  }

  if (!env.supabaseUrl || !env.supabaseAnonKey || !env.serviceRoleKey) {
    return {
      status: 503,
      body: {
        fallbackToClientSignUp: true,
        error: 'Layanan pendaftaran instan belum terkonfigurasi di server.',
      },
    };
  }

  const adminClient = createClient(env.supabaseUrl, env.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
    email: emailRaw,
    password,
    email_confirm: true,
    user_metadata: { full_name: namaRaw },
  });

  if (createErr || !created.user) {
    const msg = createErr?.message || 'Gagal membuat akun.';
    const isDuplicate = msg.toLowerCase().includes('already') || msg.toLowerCase().includes('registered');
    return {
      status: isDuplicate ? 409 : 400,
      body: {
        error: isDuplicate
          ? 'Email ini sudah terdaftar. Silakan masuk lewat tab Masuk Pendamping.'
          : msg,
      },
    };
  }

  const uid = created.user.id;

  // Cek undangan manual di staff_invites
  const { data: invite } = await adminClient
    .from('staff_invites')
    .select('id, role, nama_lengkap')
    .eq('email', emailRaw)
    .maybeSingle<{ id: string; role: string; nama_lengkap: string }>();

  const role = invite?.role === 'admin' ? 'admin' : 'pendamping';
  const status = invite ? 'active' : 'pending';

  const { error: insertProfileErr } = await adminClient.from('app_users').insert({
    uid,
    email: emailRaw,
    nama_lengkap: namaRaw,
    role,
    status,
    invite_id: invite?.id || null,
  });

  if (insertProfileErr) {
    return {
      status: 500,
      body: { error: `Gagal menyimpan profil pendamping: ${insertProfileErr.message}` },
    };
  }

  const authClient = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: signedIn, error: signInErr } = await authClient.auth.signInWithPassword({
    email: emailRaw,
    password,
  });

  if (signInErr || !signedIn.session) {
    return {
      status: 200,
      body: { status, needsManualLogin: true },
    };
  }

  return {
    status: 200,
    body: {
      status,
      access_token: signedIn.session.access_token,
      refresh_token: signedIn.session.refresh_token,
    },
  };
}
