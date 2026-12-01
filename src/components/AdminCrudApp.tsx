'use client';

import React, { useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase, type BranchRow, type BranchMeta } from '@/lib/supabase';
import {
  REGION_OPTIONS,
  STATUS_OPTIONS,
  ALL_PROVINCES,
  areaLabel,
  amphoeLabel,
  normalizeStatus,
  statusFullText,
  statusBadgeKind,
  stripSiteCodeSuffix,
} from '@/lib/constants';
import { makeXlsx, type XlsxRow } from '@/lib/exportXlsx';

interface Props {
  initialBranches: BranchRow[];
  initialMeta: BranchMeta;
  initialEditId?: string;
}

const EMPTY_FORM: BranchRow = {
  site_id: '',
  new_site_id: '',
  name: '',
  name_en: '',
  region: 'Central Region',
  district: '',
  province: 'กรุงเทพมหานคร',
  amphoe: '',
  pos_count: 2,
  tel: '',
  address: '',
  status: '',
  open_date: null,
  status_note: '',
};

const PRESET_STATUS_VALUES = new Set(STATUS_OPTIONS.map((o) => o.value));

export default function AdminCrudApp({ initialBranches, initialMeta, initialEditId }: Props) {
  const router = useRouter();
  const [branches, setBranches] = useState<BranchRow[]>(initialBranches);

  const handleLogout = async () => {
    await fetch('/api/admin-auth', { method: 'DELETE' });
    router.refresh();
  };
  const [meta, setMeta] = useState<BranchMeta>(initialMeta);

  // Filters
  const [search, setSearch] = useState('');
  const [filterRegion, setFilterRegion] = useState('all');
  const [filterDistrict, setFilterDistrict] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  // Create / Edit modal
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [form, setForm] = useState<BranchRow>(EMPTY_FORM);
  const [customStatus, setCustomStatus] = useState(false);
  const [saving, setSaving] = useState(false);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<BranchRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Report Meta modal
  const [metaModalOpen, setMetaModalOpen] = useState(false);
  const [metaForm, setMetaForm] = useState({
    report_date: initialMeta.report_date,
    source_note: initialMeta.source_note,
  });
  const [savingMeta, setSavingMeta] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ text: string; isErr?: boolean } | null>(null);
  const showToast = (text: string, isErr = false) => {
    setToast({ text, isErr });
    setTimeout(() => setToast(null), 3500);
  };

  // Auto-open edit modal if ?edit=SITE_ID is passed
  useEffect(() => {
    if (!initialEditId) return;
    const found = branches.find((b) => b.site_id === initialEditId);
    if (found) {
      openEdit(found);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialEditId]);

  const allDistricts = useMemo(() => {
    return Array.from(new Set(branches.map((b) => b.district).filter(Boolean))).sort();
  }, [branches]);

  const filteredDistricts = useMemo(() => {
    return Array.from(
      new Set(
        branches
          .filter((b) => filterRegion === 'all' || b.region === filterRegion)
          .map((b) => b.district)
          .filter(Boolean)
      )
    ).sort();
  }, [branches, filterRegion]);

  const filteredBranches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return branches.filter((b) => {
      if (filterRegion !== 'all' && b.region !== filterRegion) return false;
      if (filterDistrict !== 'all' && b.district !== filterDistrict) return false;
      const st = normalizeStatus(b.status);
      if (filterStatus === 'new' && st !== 'สาขาเปิดใหม่') return false;
      if (filterStatus === 'has_status' && !st) return false;
      if (filterStatus === 'normal' && !!st) return false;
      if (q) {
        const hay = [
          b.site_id,
          b.new_site_id,
          b.name,
          b.name_en,
          b.region,
          b.district,
          b.province,
          b.amphoe,
          b.tel,
          b.address,
          st,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [branches, search, filterRegion, filterDistrict, filterStatus]);

  const stats = useMemo(() => {
    const totalPos = branches.reduce((s, b) => s + b.pos_count, 0);
    const newCount = branches.filter((b) => normalizeStatus(b.status) === 'สาขาเปิดใหม่').length;
    const provCount = new Set(branches.map((b) => b.province)).size;
    return { total: branches.length, totalPos, newCount, provCount };
  }, [branches]);

  const openCreate = () => {
    setForm({
      ...EMPTY_FORM,
      district: allDistricts[0] || '',
    });
    setCustomStatus(false);
    setModalMode('create');
  };

  const openEdit = (b: BranchRow) => {
    const normSt = normalizeStatus(b.status);
    setForm({
      ...b,
      status: normSt,
      open_date: b.open_date ? b.open_date.slice(0, 10) : null,
    });
    setCustomStatus(!!normSt && !PRESET_STATUS_VALUES.has(normSt));
    setModalMode('edit');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawSiteId = form.site_id.trim();
    if (!rawSiteId) {
      showToast('กรุณาระบุรหัสสาขา (Site ID)', true);
      return;
    }
    const siteId = /^\d+$/.test(rawSiteId) && rawSiteId.length < 5 ? rawSiteId.padStart(5, '0') : rawSiteId;
    if (!form.name.trim()) {
      showToast('กรุณาระบุชื่อสาขา', true);
      return;
    }
    if (!form.district.trim()) {
      showToast('กรุณาระบุ District', true);
      return;
    }
    if (!form.province.trim()) {
      showToast('กรุณาเลือกจังหวัด', true);
      return;
    }

    const payload: BranchRow = {
      site_id: siteId,
      new_site_id: (form.new_site_id || '').trim(),
      name: stripSiteCodeSuffix(form.name),
      name_en: form.name_en.trim(),
      region: form.region.trim() || 'Central Region',
      district: form.district.trim(),
      province: form.province.trim(),
      amphoe: form.amphoe.trim() || 'ไม่ระบุ',
      pos_count: Math.max(0, Number(form.pos_count) || 0),
      tel: form.tel.trim(),
      address: form.address.trim(),
      status: normalizeStatus(form.status),
      open_date: form.open_date ? form.open_date : null,
      status_note: form.status_note.trim(),
    };

    setSaving(true);
    try {
      if (modalMode === 'create') {
        if (branches.some((b) => b.site_id === siteId)) {
          showToast(`รหัสสาขา ${siteId} มีอยู่ในระบบแล้ว`, true);
          setSaving(false);
          return;
        }
        const { data, error } = await supabase
          .from('jff_branches')
          .insert(payload)
          .select()
          .single();
        if (error) throw error;
        setBranches((prev) =>
          [...prev, data as BranchRow].sort((a, b) => a.site_id.localeCompare(b.site_id))
        );
        showToast(`เพิ่มสาขา ${siteId} เรียบร้อยแล้ว`);
      } else {
        const { data, error } = await supabase
          .from('jff_branches')
          .update(payload)
          .eq('site_id', siteId)
          .select()
          .single();
        if (error) throw error;
        setBranches((prev) =>
          prev.map((b) => (b.site_id === siteId ? (data as BranchRow) : b))
        );
        showToast(`บันทึกการแก้ไขสาขา ${siteId} เรียบร้อยแล้ว`);
      }
      setModalMode(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก';
      showToast(msg, true);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { error } = await supabase
        .from('jff_branches')
        .delete()
        .eq('site_id', deleteTarget.site_id);
      if (error) throw error;
      setBranches((prev) => prev.filter((b) => b.site_id !== deleteTarget.site_id));
      showToast(`ลบสาขา ${deleteTarget.site_id} เรียบร้อยแล้ว`);
      setDeleteTarget(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการลบ';
      showToast(msg, true);
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMeta(true);
    try {
      const { data, error } = await supabase
        .from('jff_branch_meta')
        .update({
          report_date: metaForm.report_date.trim(),
          source_note: metaForm.source_note.trim(),
        })
        .eq('id', 1)
        .select()
        .single();
      if (error) throw error;
      setMeta(data as BranchMeta);
      setMetaModalOpen(false);
      showToast('อัปเดตข้อมูลหัวรายงานเรียบร้อยแล้ว');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'บันทึกหัวรายงานไม่สำเร็จ';
      showToast(msg, true);
    } finally {
      setSavingMeta(false);
    }
  };

  const handleExportFiltered = () => {
    const cols = [
      'ลำดับ',
      'เขตดูแล',
      'District',
      'ชื่อสาขา',
      'Site ID',
      'New Site ID',
      'จังหวัด',
      'อำเภอ/เขต',
      'POS',
      'เบอร์โทร',
      'ที่อยู่',
      'สถานะ',
    ];
    const totalPos = filteredBranches.reduce((s, b) => s + b.pos_count, 0);
    const rows: XlsxRow[] = [
      { s: 1, c: [`รายชื่อสาขา Jiffy (Admin Export - ${filteredBranches.length} สาขา)`] },
      { s: 0, c: [`ข้อมูล ณ ${meta.report_date}`] },
      { s: 0, c: [] },
      { s: 2, c: cols },
      ...filteredBranches.map((b, i) => ({
        s: 0,
        c: [
          i + 1,
          areaLabel(b.region),
          b.district,
          stripSiteCodeSuffix(b.name),
          b.site_id,
          b.new_site_id || '',
          b.province,
          amphoeLabel(b.province, b.amphoe),
          b.pos_count,
          b.tel,
          b.address,
          statusFullText(b.status, b.open_date),
        ],
      })),
      { s: 0, c: [] },
      { s: 3, c: ['', '', '', `รวม ${filteredBranches.length} สาขา`, '', '', '', '', totalPos, '', '', ''] },
    ];
    const bytes = makeXlsx(
      'Jiffy_Admin',
      rows,
      [7, 18, 26, 56, 11, 15, 18, 22, 10, 14, 66, 20],
      4,
      4 + filteredBranches.length
    );
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Jiffy_Branches_Admin_${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <>
      <header className="site-header">
        <div className="wrap">
          <div className="brand">
            <span className="logo-top" role="img" aria-label="Jiffy" />
            <div className="brand-text">
              <h1>Admin จัดการข้อมูลสาขา Jiffy (CRUD)</h1>
              <p>
                ข้อมูล ณ {meta.report_date} · เพิ่ม แก้ไข ลบ ข้อมูลสาขาและอัปเดตสถานะแบบเรียลไทม์บน
                Supabase
              </p>
            </div>
            <div className="header-actions">
              <button
                type="button"
                className="admin-link secondary"
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  setMetaForm({ report_date: meta.report_date, source_note: meta.source_note });
                  setMetaModalOpen(true);
                }}
              >
                📅 ตั้งค่าวันที่รายงาน
              </button>
              <Link href="/" className="admin-link">
                ← กลับหน้าแผนที่ / สรุป
              </Link>
              <button
                type="button"
                className="admin-link secondary"
                style={{ cursor: 'pointer' }}
                onClick={handleLogout}
              >
                ออกจากระบบ
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="page-main">
        {/* KPI Summary Cards */}
        <div className="cards" style={{ marginBottom: 16 }}>
          <div className="card">
            <div className="label">สาขาทั้งหมด</div>
            <div className="value">{stats.total.toLocaleString()}</div>
            <div className="note">สาขาในฐานข้อมูล</div>
          </div>
          <div className="card hi">
            <div className="label">จำนวนเครื่อง POS ทั้งหมด</div>
            <div className="value">{stats.totalPos.toLocaleString()}</div>
            <div className="note">เครื่อง</div>
          </div>
          <div className="card" style={{ borderTopColor: 'var(--green)' }}>
            <div className="label">สาขาเปิดใหม่</div>
            <div className="value" style={{ color: 'var(--green)' }}>
              {stats.newCount.toLocaleString()}
            </div>
            <div className="note">สถานะ &quot;สาขาเปิดใหม่&quot;</div>
          </div>
          <div className="card">
            <div className="label">จังหวัด / District</div>
            <div className="value">
              {stats.provCount} / {allDistricts.length}
            </div>
            <div className="note">จังหวัด / District</div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="admin-toolbar">
          <input
            type="search"
            placeholder="ค้นหารหัสสาขา, ชื่อสาขา, จังหวัด, อำเภอ, เบอร์โทร..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            value={filterRegion}
            onChange={(e) => {
              setFilterRegion(e.target.value);
              setFilterDistrict('all');
            }}
            aria-label="กรองเขตดูแล"
          >
            <option value="all">ทุกเขตดูแล</option>
            {REGION_OPTIONS.map((r) => (
              <option key={r} value={r}>
                {areaLabel(r)}
              </option>
            ))}
          </select>
          <select
            value={filterDistrict}
            onChange={(e) => setFilterDistrict(e.target.value)}
            aria-label="กรอง District"
          >
            <option value="all">ทุก District</option>
            {filteredDistricts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            aria-label="กรองสถานะ"
          >
            <option value="all">ทุกสถานะ</option>
            <option value="new">สาขาเปิดใหม่ ({stats.newCount})</option>
            <option value="has_status">ที่มีสถานะพิเศษทั้งหมด</option>
            <option value="normal">ปกติ (ไม่มีสถานะ)</option>
          </select>
          <button type="button" className="act" onClick={handleExportFiltered}>
            ส่งออก Excel
          </button>
          <button type="button" className="act primary" onClick={openCreate}>
            + เพิ่มสาขาใหม่
          </button>
        </div>

        {/* Branches Table */}
        <section className="panel-sec" style={{ marginTop: 0 }}>
          <h2>
            รายการสาขาทั้งหมด
            <span>
              แสดง {filteredBranches.length} จาก {branches.length} สาขา · POS{' '}
              {filteredBranches.reduce((s, b) => s + b.pos_count, 0).toLocaleString()} เครื่อง
            </span>
          </h2>
          <div className="scroll">
            <table className="data-table compact">
              <thead>
                <tr>
                  <th className="l">ชื่อสาขา</th>
                  <th>Site ID</th>
                  <th>New Site ID</th>
                  <th className="l">เขตดูแล</th>
                  <th className="l">District</th>
                  <th className="l">จังหวัด / อำเภอ</th>
                  <th className="n">POS</th>
                  <th className="l">สถานะ</th>
                  <th className="l">เบอร์โทร</th>
                  <th>จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {filteredBranches.length === 0 ? (
                  <tr>
                    <td colSpan={10} style={{ padding: 24, color: 'var(--muted)' }}>
                      ไม่พบข้อมูลสาขาที่ตรงกับเงื่อนไข
                    </td>
                  </tr>
                ) : (
                  filteredBranches.map((b) => {
                    const st = normalizeStatus(b.status);
                    const fullSt = statusFullText(st, b.open_date);
                    const kind = statusBadgeKind(st);
                    return (
                      <tr key={b.site_id}>
                        <td className="l" style={{ maxWidth: 300 }}>
                          <div style={{ fontWeight: 600 }}>{stripSiteCodeSuffix(b.name)}</div>
                          {b.name_en && (
                            <div style={{ fontSize: 11, color: 'var(--muted)' }}>{b.name_en}</div>
                          )}
                        </td>
                        <td>
                          <span className="code-pill">{b.site_id}</span>
                        </td>
                        <td>
                          {b.new_site_id ? (
                            <span className="code-pill new-id">{b.new_site_id}</span>
                          ) : (
                            <span className="sub">-</span>
                          )}
                        </td>
                        <td className="l one">{areaLabel(b.region)}</td>
                        <td className="l one">{b.district}</td>
                        <td className="l one">
                          {b.province}
                          <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                            {amphoeLabel(b.province, b.amphoe)}
                          </div>
                        </td>
                        <td className="n">
                          <b className="posn">{b.pos_count}</b>
                        </td>
                        <td className="l one">
                          {st ? (
                            <span className={`st ${kind}`} style={{ marginLeft: 0 }}>
                              {fullSt}
                            </span>
                          ) : (
                            <span style={{ fontSize: 12, color: 'var(--muted)' }}>ปกติ</span>
                          )}
                        </td>
                        <td className="l one">{b.tel || '-'}</td>
                        <td className="one">
                          <div style={{ display: 'inline-flex', gap: 6 }}>
                            <button type="button" className="btn-sm" onClick={() => openEdit(b)}>
                              แก้ไข
                            </button>
                            <button
                              type="button"
                              className="btn-sm del"
                              onClick={() => setDeleteTarget(b)}
                            >
                              ลบ
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="legal">
          Internal Use For Project New Pos Jiffy By Vtec 2026-2031 All Right Reserved
        </footer>
      </main>

      {/* Create / Edit Modal */}
      {modalMode && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setModalMode(null);
          }}
        >
          <div className="modal-box wide" role="dialog" aria-modal="true">
            <div className="dlg-head">
              <h3>
                {modalMode === 'create'
                  ? 'เพิ่มสาขา Jiffy ใหม่'
                  : `แก้ไขข้อมูลสาขา #${form.site_id}`}
              </h3>
              <button
                type="button"
                className="dlg-close"
                aria-label="ปิด"
                onClick={() => !saving && setModalMode(null)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div className="dlg-body-scroll">
                <div className="admin-form-grid">
                  <div className="field">
                    <label htmlFor="f-site-id">Site ID *</label>
                    <input
                      id="f-site-id"
                      required
                      disabled={modalMode === 'edit'}
                      placeholder="เช่น 02010 หรือ 91002"
                      value={form.site_id}
                      onChange={(e) => setForm({ ...form, site_id: e.target.value })}
                    />
                    <small>ตัวเลข 5 หลัก (ระบบเติมเลข 0 นำหน้าให้อัตโนมัติ)</small>
                  </div>

                  <div className="field">
                    <label htmlFor="f-new-site-id">New Site ID</label>
                    <input
                      id="f-new-site-id"
                      placeholder="เช่น 9088918002"
                      value={form.new_site_id || ''}
                      onChange={(e) => setForm({ ...form, new_site_id: e.target.value })}
                    />
                    <small>รหัสสาขาใหม่ (10 หลัก)</small>
                  </div>

                  <div className="field">
                    <label htmlFor="f-pos">จำนวนเครื่อง POS *</label>
                    <input
                      id="f-pos"
                      type="number"
                      min={0}
                      max={99}
                      required
                      value={form.pos_count}
                      onChange={(e) =>
                        setForm({ ...form, pos_count: parseInt(e.target.value || '0', 10) })
                      }
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="f-tel">เบอร์โทร</label>
                    <input
                      id="f-tel"
                      placeholder="เช่น 089-8953017"
                      value={form.tel}
                      onChange={(e) => setForm({ ...form, tel: e.target.value })}
                    />
                  </div>

                  <div className="field full">
                    <label htmlFor="f-name">ชื่อสาขา (ภาษาไทย) *</label>
                    <input
                      id="f-name"
                      required
                      placeholder="เช่น สถานีบริการ ปตท. สาขาอยุธยา-วังน้อย กม.57(ขาออก) #02010"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                  </div>

                  <div className="field full">
                    <label htmlFor="f-name-en">ชื่อสาขา (ภาษาอังกฤษ / คำค้นเพิ่มเติม)</label>
                    <input
                      id="f-name-en"
                      placeholder="เช่น Jiffy Energy Complex"
                      value={form.name_en}
                      onChange={(e) => setForm({ ...form, name_en: e.target.value })}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="f-region">เขตดูแล (Region) *</label>
                    <select
                      id="f-region"
                      value={form.region}
                      onChange={(e) => setForm({ ...form, region: e.target.value })}
                    >
                      {REGION_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {areaLabel(r)} ({r})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label htmlFor="f-district">District *</label>
                    <input
                      id="f-district"
                      list="district-list"
                      required
                      placeholder="เช่น 88060 Bangkok-North"
                      value={form.district}
                      onChange={(e) => setForm({ ...form, district: e.target.value })}
                    />
                    <datalist id="district-list">
                      {allDistricts.map((d) => (
                        <option key={d} value={d} />
                      ))}
                    </datalist>
                  </div>

                  <div className="field">
                    <label htmlFor="f-prov">จังหวัด *</label>
                    <select
                      id="f-prov"
                      value={form.province}
                      onChange={(e) => setForm({ ...form, province: e.target.value })}
                    >
                      {ALL_PROVINCES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label htmlFor="f-amphoe">อำเภอ / เขต</label>
                    <input
                      id="f-amphoe"
                      placeholder="ไม่ต้องใส่คำว่า อำเภอ/เขต เช่น จตุจักร, เมืองชลบุรี"
                      value={form.amphoe}
                      onChange={(e) => setForm({ ...form, amphoe: e.target.value })}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="f-status">สถานะสาขา</label>
                    <select
                      id="f-status"
                      value={customStatus ? '__custom__' : form.status}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setCustomStatus(true);
                          setForm({ ...form, status: '' });
                        } else {
                          setCustomStatus(false);
                          setForm({ ...form, status: e.target.value });
                        }
                      }}
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                      <option value="__custom__">อื่นๆ (ระบุเอง)...</option>
                    </select>
                    {customStatus && (
                      <input
                        style={{ marginTop: 6 }}
                        placeholder="ระบุสถานะเพิ่มเติม..."
                        value={form.status}
                        onChange={(e) => setForm({ ...form, status: e.target.value })}
                      />
                    )}
                  </div>

                  <div className="field">
                    <label htmlFor="f-open-date">วันที่เปิด (ถ้ามี)</label>
                    <input
                      id="f-open-date"
                      type="date"
                      value={form.open_date || ''}
                      onChange={(e) =>
                        setForm({ ...form, open_date: e.target.value || null })
                      }
                    />
                  </div>

                  <div className="field full">
                    <label htmlFor="f-note">หมายเหตุสถานะ</label>
                    <input
                      id="f-note"
                      placeholder="เช่น จากคอลัมน์ Remark หรือกำหนดติดตั้ง POS"
                      value={form.status_note}
                      onChange={(e) => setForm({ ...form, status_note: e.target.value })}
                    />
                  </div>

                  <div className="field full">
                    <label htmlFor="f-addr">ที่อยู่</label>
                    <textarea
                      id="f-addr"
                      rows={2}
                      placeholder="ที่อยู่เต็มของสาขา"
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className="dlg-foot" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="act"
                  disabled={saving}
                  onClick={() => setModalMode(null)}
                >
                  ยกเลิก
                </button>
                <button type="submit" className="act primary" disabled={saving}>
                  {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
          }}
        >
          <div className="modal-box" role="dialog" aria-modal="true">
            <div className="dlg-head">
              <h3>ยืนยันการลบสาขา</h3>
              <button
                type="button"
                className="dlg-close"
                onClick={() => !deleting && setDeleteTarget(null)}
              >
                ✕
              </button>
            </div>
            <div className="dlg-body-scroll">
              <p style={{ margin: '0 0 8px' }}>
                ต้องการลบสาขา <b>#{deleteTarget.site_id}</b> ใช่หรือไม่?
              </p>
              <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13.5 }}>
                {deleteTarget.name}
              </p>
            </div>
            <div className="dlg-foot" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="act"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                className="act danger"
                disabled={deleting}
                onClick={handleDelete}
              >
                {deleting ? 'กำลังลบ...' : 'ยืนยันการลบ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Meta Modal */}
      {metaModalOpen && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingMeta) setMetaModalOpen(false);
          }}
        >
          <div className="modal-box" role="dialog" aria-modal="true">
            <div className="dlg-head">
              <h3>ตั้งค่าหัวรายงาน</h3>
              <button
                type="button"
                className="dlg-close"
                onClick={() => !savingMeta && setMetaModalOpen(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveMeta}>
              <div className="dlg-body-scroll">
                <div className="admin-form-grid">
                  <div className="field full">
                    <label htmlFor="m-date">วันที่ของข้อมูล (แสดงที่ส่วนหัวและไฟล์ส่งออก)</label>
                    <input
                      id="m-date"
                      required
                      value={metaForm.report_date}
                      onChange={(e) => setMetaForm({ ...metaForm, report_date: e.target.value })}
                    />
                  </div>
                  <div className="field full">
                    <label htmlFor="m-source">หมายเหตุที่มาของข้อมูล</label>
                    <textarea
                      id="m-source"
                      rows={2}
                      value={metaForm.source_note}
                      onChange={(e) => setMetaForm({ ...metaForm, source_note: e.target.value })}
                    />
                  </div>
                </div>
              </div>
              <div className="dlg-foot" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="act"
                  disabled={savingMeta}
                  onClick={() => setMetaModalOpen(false)}
                >
                  ยกเลิก
                </button>
                <button type="submit" className="act primary" disabled={savingMeta}>
                  {savingMeta ? 'กำลังบันทึก...' : 'บันทึก'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && <div className={`toast ${toast.isErr ? 'err' : ''}`}>{toast.text}</div>}
    </>
  );
}
