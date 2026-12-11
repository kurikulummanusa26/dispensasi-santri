-- ============================================================================
-- Sistem Dispensasi Santri PP Nurus Salam — Supabase PostgreSQL Schema & RLS
-- Jalankan seluruh skrip ini di Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Tabel Profil Staf & Status Persetujuan
CREATE TABLE IF NOT EXISTS public.app_users (
  uid UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  nama_lengkap TEXT NOT NULL CHECK (char_length(trim(nama_lengkap)) BETWEEN 1 AND 150),
  role TEXT NOT NULL DEFAULT 'pendamping' CHECK (role IN ('admin', 'pendamping')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'rejected')),
  invite_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1b. Tabel Pengaturan Sistem (Hanya diakses server/service_role, menyimpan hash password admin)
CREATE TABLE IF NOT EXISTS public.app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- 2. Tabel Undangan Email Staf Manual (Opsional)
CREATE TABLE IF NOT EXISTS public.staff_invites (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE CHECK (email = lower(email) AND char_length(email) BETWEEN 3 AND 160),
  nama_lengkap TEXT NOT NULL CHECK (char_length(trim(nama_lengkap)) BETWEEN 1 AND 150),
  role TEXT NOT NULL DEFAULT 'pendamping' CHECK (role IN ('admin', 'pendamping')),
  created_by_uid UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabel Master Data Santri
CREATE TABLE IF NOT EXISTS public.santri (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL CHECK (char_length(trim(nama)) BETWEEN 1 AND 150),
  kelas TEXT NOT NULL CHECK (char_length(trim(kelas)) BETWEEN 1 AND 50),
  created_by_uid UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Tabel Surat & Riwayat Dispensasi
CREATE TABLE IF NOT EXISTS public.dispensasi (
  id TEXT PRIMARY KEY,
  nomor_surat TEXT NOT NULL UNIQUE CHECK (nomor_surat ~ '^[0-9]{1,32}$'),
  santri_id TEXT NOT NULL,
  nama_santri TEXT NOT NULL CHECK (char_length(trim(nama_santri)) BETWEEN 1 AND 150),
  kelas TEXT NOT NULL CHECK (char_length(trim(kelas)) BETWEEN 1 AND 50),
  hari_jam TEXT NOT NULL CHECK (char_length(trim(hari_jam)) BETWEEN 1 AND 80),
  tanggal_keluar TEXT NOT NULL CHECK (char_length(trim(tanggal_keluar)) BETWEEN 1 AND 40),
  jenis_alasan TEXT NOT NULL CHECK (
    jenis_alasan IN (
      'Sakit',
      'Sakit pulang',
      'Baju putih',
      'Celana biru',
      'Baju + Celana biru',
      'Baju hijau',
      'Celana hijau',
      'Baju + Celana hijau',
      'Baju Pramuka',
      'Celana Pramuka',
      'Baju + Celana pramuka',
      'Lainnya'
    )
  ),
  kondisi_seragam TEXT CHECK (
    kondisi_seragam IS NULL OR
    kondisi_seragam IN ('Rusak', 'Sedang proses jahit', 'Basah', 'Hilang')
  ),
  keterangan_manual TEXT CHECK (
    keterangan_manual IS NULL OR char_length(keterangan_manual) <= 500
  ),
  status TEXT NOT NULL DEFAULT 'menunggu' CHECK (
    status IN ('menunggu', 'diizinkan', 'kembali', 'ditolak')
  ),
  pendamping_uid UUID NOT NULL,
  pendamping_nama TEXT NOT NULL CHECK (char_length(trim(pendamping_nama)) BETWEEN 1 AND 150),
  disetujui_oleh TEXT CHECK (
    disetujui_oleh IS NULL OR char_length(disetujui_oleh) <= 150
  ),
  waktu_kembali_aktual TEXT CHECK (
    waktu_kembali_aktual IS NULL OR char_length(waktu_kembali_aktual) <= 80
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dispensasi_created_at ON public.dispensasi (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_santri_kelas ON public.santri (kelas, nama);

-- 5. Fungsi Helper Keamanan (Ganti email admin di bawah bila diperlukan)
CREATE OR REPLACE FUNCTION public.current_user_email()
RETURNS TEXT AS $$
  SELECT lower(coalesce(auth.jwt() ->> 'email', ''));
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION public.is_bootstrapped_admin()
RETURNS BOOLEAN AS $$
  SELECT auth.uid() IS NOT NULL
    AND public.current_user_email() IN ('admin@ppnurussalam.local', 'kurikulummanusa26@gmail.com');
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT public.is_bootstrapped_admin() OR EXISTS (
    SELECT 1
    FROM public.app_users u
    WHERE u.uid = auth.uid()
      AND u.role = 'admin'
      AND u.status = 'active'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN AS $$
  SELECT public.is_admin() OR EXISTS (
    SELECT 1
    FROM public.app_users u
    WHERE u.uid = auth.uid()
      AND u.status = 'active'
      AND u.role IN ('admin', 'pendamping')
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- 6. Trigger Pengaman Mutasi (Mencegah Eskalasi Role/Status oleh Non-Admin)
CREATE OR REPLACE FUNCTION public.guard_app_users_update()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := NOW();
  IF auth.uid() IS NOT NULL THEN
    IF NEW.uid <> OLD.uid OR lower(NEW.email) <> lower(OLD.email) THEN
      RAISE EXCEPTION 'UID dan email tidak dapat diubah.';
    END IF;
    IF NOT public.is_admin() THEN
      IF NEW.role <> OLD.role OR NEW.status <> OLD.status OR NEW.invite_id IS DISTINCT FROM OLD.invite_id THEN
        RAISE EXCEPTION 'Hanya Admin yang dapat mengubah role atau status akun.';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_guard_app_users_update ON public.app_users;
CREATE TRIGGER trg_guard_app_users_update
  BEFORE UPDATE ON public.app_users
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_app_users_update();

CREATE OR REPLACE FUNCTION public.guard_dispensasi_update()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := NOW();
  IF auth.uid() IS NOT NULL THEN
    IF NEW.id <> OLD.id
      OR NEW.nomor_surat <> OLD.nomor_surat
      OR NEW.santri_id <> OLD.santri_id
      OR NEW.pendamping_uid <> OLD.pendamping_uid
      OR NEW.created_at <> OLD.created_at THEN
      RAISE EXCEPTION 'Field inti surat dispensasi tidak dapat diubah.';
    END IF;

    IF NOT public.is_admin() THEN
      IF NOT (OLD.status = 'diizinkan' AND NEW.status = 'kembali') THEN
        RAISE EXCEPTION 'Pendamping hanya dapat menandai surat diizinkan menjadi kembali.';
      END IF;
      IF NEW.nama_santri <> OLD.nama_santri
        OR NEW.kelas <> OLD.kelas
        OR NEW.hari_jam <> OLD.hari_jam
        OR NEW.tanggal_keluar <> OLD.tanggal_keluar
        OR NEW.jenis_alasan <> OLD.jenis_alasan
        OR NEW.kondisi_seragam IS DISTINCT FROM OLD.kondisi_seragam
        OR NEW.keterangan_manual IS DISTINCT FROM OLD.keterangan_manual
        OR NEW.pendamping_nama <> OLD.pendamping_nama
        OR NEW.disetujui_oleh IS DISTINCT FROM OLD.disetujui_oleh THEN
        RAISE EXCEPTION 'Pendamping tidak diizinkan mengubah isi pengajuan.';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_guard_dispensasi_update ON public.dispensasi;
CREATE TRIGGER trg_guard_dispensasi_update
  BEFORE UPDATE ON public.dispensasi
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_dispensasi_update();

CREATE OR REPLACE FUNCTION public.touch_santri_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_touch_santri_updated_at ON public.santri;
CREATE TRIGGER trg_touch_santri_updated_at
  BEFORE UPDATE ON public.santri
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_santri_updated_at();

-- 7. Aktifkan Row Level Security (RLS)
ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.santri ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dispensasi ENABLE ROW LEVEL SECURITY;

-- Kebijakan RLS: app_users
DROP POLICY IF EXISTS "app_users_select" ON public.app_users;
CREATE POLICY "app_users_select" ON public.app_users
  FOR SELECT TO authenticated
  USING (auth.uid() = uid OR public.is_admin());

DROP POLICY IF EXISTS "app_users_insert" ON public.app_users;
CREATE POLICY "app_users_insert" ON public.app_users
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = uid
    AND lower(email) = public.current_user_email()
    AND (
      (public.is_bootstrapped_admin() AND role = 'admin' AND status = 'active')
      OR (
        invite_id IS NOT NULL
        AND status = 'active'
        AND EXISTS (
          SELECT 1 FROM public.staff_invites i
          WHERE i.id = invite_id
            AND lower(i.email) = public.current_user_email()
            AND i.role = app_users.role
        )
      )
      OR (role = 'pendamping' AND status = 'pending' AND invite_id IS NULL)
    )
  );

DROP POLICY IF EXISTS "app_users_update" ON public.app_users;
CREATE POLICY "app_users_update" ON public.app_users
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR auth.uid() = uid)
  WITH CHECK (public.is_admin() OR auth.uid() = uid);

DROP POLICY IF EXISTS "app_users_delete" ON public.app_users;
CREATE POLICY "app_users_delete" ON public.app_users
  FOR DELETE TO authenticated
  USING (public.is_admin() AND uid <> auth.uid());

-- Kebijakan RLS: staff_invites
DROP POLICY IF EXISTS "staff_invites_select" ON public.staff_invites;
CREATE POLICY "staff_invites_select" ON public.staff_invites
  FOR SELECT TO authenticated
  USING (public.is_admin() OR lower(email) = public.current_user_email());

DROP POLICY IF EXISTS "staff_invites_insert" ON public.staff_invites;
CREATE POLICY "staff_invites_insert" ON public.staff_invites
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "staff_invites_update" ON public.staff_invites;
CREATE POLICY "staff_invites_update" ON public.staff_invites
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "staff_invites_delete" ON public.staff_invites;
CREATE POLICY "staff_invites_delete" ON public.staff_invites
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- Kebijakan RLS: santri
DROP POLICY IF EXISTS "santri_select" ON public.santri;
CREATE POLICY "santri_select" ON public.santri
  FOR SELECT TO authenticated
  USING (public.is_staff());

DROP POLICY IF EXISTS "santri_insert" ON public.santri;
CREATE POLICY "santri_insert" ON public.santri
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "santri_update" ON public.santri;
CREATE POLICY "santri_update" ON public.santri
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "santri_delete" ON public.santri;
CREATE POLICY "santri_delete" ON public.santri
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- Kebijakan RLS: dispensasi
DROP POLICY IF EXISTS "dispensasi_select" ON public.dispensasi;
CREATE POLICY "dispensasi_select" ON public.dispensasi
  FOR SELECT TO authenticated
  USING (public.is_staff());

DROP POLICY IF EXISTS "dispensasi_insert" ON public.dispensasi;
CREATE POLICY "dispensasi_insert" ON public.dispensasi
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_staff()
    AND pendamping_uid = auth.uid()
    AND (
      (public.is_admin() AND status = 'diizinkan')
      OR (NOT public.is_admin() AND status = 'menunggu')
    )
  );

DROP POLICY IF EXISTS "dispensasi_update" ON public.dispensasi;
CREATE POLICY "dispensasi_update" ON public.dispensasi
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR (public.is_staff() AND status = 'diizinkan'))
  WITH CHECK (public.is_admin() OR (public.is_staff() AND status = 'kembali'));

DROP POLICY IF EXISTS "dispensasi_delete" ON public.dispensasi;
CREATE POLICY "dispensasi_delete" ON public.dispensasi
  FOR DELETE TO authenticated
  USING (public.is_admin() OR (public.is_staff() AND pendamping_uid = auth.uid()));

-- 8. Aktifkan Realtime untuk Sinkronisasi Otomatis
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['app_users', 'staff_invites', 'santri', 'dispensasi']
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;
