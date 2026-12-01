'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function AdminLogin() {
  const router = useRouter();
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setError(data.message || 'รหัสผ่านไม่ถูกต้อง');
        setPasscode('');
        return;
      }
      router.refresh();
    } catch {
      setError('ไม่สามารถเชื่อมต่อระบบได้ กรุณาลองใหม่');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <header className="site-header">
        <div className="wrap">
          <div className="brand">
            <span className="logo-top" role="img" aria-label="Jiffy" />
            <div className="brand-text">
              <h1>Admin จัดการข้อมูลสาขา Jiffy</h1>
              <p>กรุณากรอกรหัสผ่านเพื่อเข้าสู่ระบบจัดการข้อมูล</p>
            </div>
            <div className="header-actions">
              <Link href="/" className="admin-link">
                ← กลับหน้าแผนที่ / สรุป
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="page-main" style={{ display: 'flex', justifyContent: 'center', paddingTop: 48 }}>
        <div
          style={{
            width: 'min(420px, 100%)',
            background: '#fff',
            border: '1px solid var(--line)',
            borderTop: '6px solid var(--navy)',
            borderRadius: 14,
            padding: '24px 24px 28px',
            boxShadow: '0 14px 36px rgba(0, 40, 90, 0.12)',
          }}
        >
          <h2 style={{ margin: '0 0 6px', fontSize: 19, color: 'var(--navy)' }}>
            🔒 เข้าสู่ระบบ Admin
          </h2>
          <p style={{ margin: '0 0 18px', fontSize: 13.5, color: 'var(--muted)' }}>
            กรอกรหัสผ่านผู้ดูแลระบบเพื่อเพิ่ม แก้ไข หรือลบข้อมูลสาขา
          </p>

          <form onSubmit={handleSubmit}>
            <div className="field" style={{ marginBottom: 14 }}>
              <label htmlFor="admin-passcode">รหัสผ่าน (Passcode)</label>
              <input
                id="admin-passcode"
                type="password"
                inputMode="numeric"
                autoComplete="current-password"
                autoFocus
                required
                placeholder="กรอกรหัสผ่าน..."
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                style={{ fontSize: 18, letterSpacing: '0.2em', textAlign: 'center' }}
              />
            </div>

            {error && (
              <div
                role="alert"
                style={{
                  marginBottom: 14,
                  padding: '8px 12px',
                  borderRadius: 8,
                  background: '#FFF0F0',
                  border: '1px solid #F5B5B8',
                  color: '#B91C1C',
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              className="act primary"
              disabled={loading}
              style={{ width: '100%', justifyContent: 'center', padding: '10px 16px', fontSize: 15 }}
            >
              {loading ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
            </button>
          </form>
        </div>
      </main>
    </>
  );
}
