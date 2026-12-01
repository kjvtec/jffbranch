'use client';

import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { type BranchRow, type BranchMeta } from '@/lib/supabase';
import {
  NONE,
  REGION_COLORS,
  areaLabel,
  amphoeLabel,
  placeLabel,
  normalizeStatus,
  statusFullText,
  statusBadgeKind,
  statusShortText,
  getBranchDisplayName,
  stripSiteCodeSuffix,
} from '@/lib/constants';
import {
  PROVINCE_SHAPES,
  VIEW_ALL,
  VIEW_METRO,
  ZOOMBOX,
  REGION_LABELS,
  CALLOUTS,
  CLUSTER_PROVINCES,
  thaiLabelWidth,
} from '@/lib/geo';
import { makeXlsx, type XlsxRow } from '@/lib/exportXlsx';

interface Props {
  initialBranches: BranchRow[];
  initialMeta: BranchMeta;
}

const norm = (t: string) => t.toLowerCase().replace(/[\s\-#().]+/g, '');
const AREA_ORDER: Record<string, number> = {
  'Central Region': 0,
  'Eastern Region': 1,
  'Northern Region': 2,
};

function PosIcon() {
  return (
    <svg
      className="pos-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="12" rx="2" />
      <path d="M7 19h10" />
      <path d="M9 15v4" />
      <path d="M15 15v4" />
      <path d="M7 7h6" />
      <path d="M7 11h3" />
      <circle cx="16.5" cy="9" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

function PosCount({ count }: { count: number }) {
  return (
    <span className="pos-badge" title={`จำนวนเครื่อง POS: ${count} เครื่อง`}>
      <PosIcon />
      <b className="posn">{count.toLocaleString()}</b>
    </span>
  );
}

function StatusBadge({
  status,
  openDate,
  short = false,
}: {
  status: string;
  openDate?: string | null;
  short?: boolean;
}) {
  const st = normalizeStatus(status);
  if (!st) return null;
  const kind = statusBadgeKind(st);
  const full = statusFullText(st, openDate);
  const text = short ? statusShortText(st) : full;
  return (
    <span className={`st ${kind}`} title={full}>
      {text}
    </span>
  );
}

export default function BranchReportApp({ initialBranches, initialMeta }: Props) {
  const branches = initialBranches;
  const meta = initialMeta;

  // Language toggle: 'th' | 'en'
  const [lang, setLang] = useState<'th' | 'en'>('th');

  // Main tab: 'map' | 'summary'
  const [activeTab, setActiveTab] = useState<'map' | 'summary'>('map');

  // Map tab state
  const [mapView, setMapView] = useState<'all' | 'metro'>('all');
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [selectedProv, setSelectedProv] = useState<string | null>(null);
  const [openDistrict, setOpenDistrict] = useState<string | null>(null);
  const [highlightedProvs, setHighlightedProvs] = useState<string[]>([]);
  const [foundCode, setFoundCode] = useState<string | null>(null);

  // Tooltip state
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    prov: string;
    count: number;
    pos: number;
    areas: [string, number][];
  } | null>(null);

  // Summary tab state
  const [sumRegion, setSumRegion] = useState<string>('all');
  const [sumDistrict, setSumDistrict] = useState<string>('all');
  const [sumExpandAll, setSumExpandAll] = useState<boolean>(true);

  // Search state
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeHit, setActiveHit] = useState(0);
  const searchRef = useRef<HTMLDivElement>(null);

  // Detail modal state
  const [detailBranch, setDetailBranch] = useState<BranchRow | null>(null);
  const [copyMsg, setCopyMsg] = useState('');

  // Export scope state
  const [exportScope, setExportScope] = useState('all|');
  const [manualScope, setManualScope] = useState(false);

  // Print state
  const [printData, setPrintData] = useState<{
    label: string;
    rows: BranchRow[];
    pos: number;
  } | null>(null);

  // Computed aggregations
  const totalPos = useMemo(() => branches.reduce((s, b) => s + b.pos_count, 0), [branches]);

  const byProv = useMemo(() => {
    const m = new Map<string, BranchRow[]>();
    for (const b of branches) {
      const arr = m.get(b.province) || [];
      arr.push(b);
      m.set(b.province, arr);
    }
    return m;
  }, [branches]);

  const regionsOrdered = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of branches) {
      counts.set(b.region, (counts.get(b.region) || 0) + 1);
    }
    return Array.from(counts.keys()).sort((a, b) => {
      if (a === NONE) return 1;
      if (b === NONE) return -1;
      const diff = (counts.get(b) || 0) - (counts.get(a) || 0);
      return diff !== 0 ? diff : a.localeCompare(b);
    });
  }, [branches]);

  const tree = useMemo(() => {
    const t = new Map<string, Map<string, BranchRow[]>>();
    for (const b of branches) {
      if (!t.has(b.region)) t.set(b.region, new Map());
      const dMap = t.get(b.region)!;
      const arr = dMap.get(b.district) || [];
      arr.push(b);
      dMap.set(b.district, arr);
    }
    return t;
  }, [branches]);

  const totalDistricts = useMemo(() => {
    const s = new Set<string>();
    for (const b of branches) {
      if (b.district && b.district !== NONE) s.add(b.district);
    }
    return s.size;
  }, [branches]);

  const maxDistrictStores = useMemo(() => {
    let max = 1;
    for (const dMap of tree.values()) {
      for (const arr of dMap.values()) {
        if (arr.length > max) max = arr.length;
      }
    }
    return max;
  }, [tree]);

  const topProvinces = useMemo(() => {
    return Array.from(byProv.entries())
      .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'th'))
      .slice(0, 6);
  }, [byProv]);

  const areaCards = useMemo(() => {
    const keys = Object.keys(REGION_COLORS);
    return keys.map((r) => {
      const list = branches.filter((b) => b.region === r);
      const pos = list.reduce((s, b) => s + b.pos_count, 0);
      const distCount = new Set(list.map((b) => b.district)).size;
      const share = branches.length ? (list.length / branches.length) * 100 : 0;
      return { region: r, color: REGION_COLORS[r], count: list.length, pos, distCount, share };
    });
  }, [branches]);

  // Province metadata for SVG rendering
  const provMeta = useMemo(() => {
    const map = new Map<
      string,
      {
        stores: BranchRow[];
        pos: number;
        regs: [string, number][];
        regionList: string[];
        patternId?: string;
        fill: string;
      }
    >();
    let idx = 0;
    for (const [prov, stores] of byProv.entries()) {
      const rc = new Map<string, number>();
      for (const s of stores) {
        if (s.region !== NONE) rc.set(s.region, (rc.get(s.region) || 0) + 1);
      }
      const regs = Array.from(rc.entries()).sort((a, b) => b[1] - a[1]);
      const pos = stores.reduce((sum, s) => sum + s.pos_count, 0);
      if (regs.length === 1) {
        map.set(prov, {
          stores,
          pos,
          regs,
          regionList: regs.map(([r]) => r),
          fill: REGION_COLORS[regs[0][0]] || '#9AA0B4',
        });
      } else {
        const pid = `s-p${idx++}`;
        map.set(prov, {
          stores,
          pos,
          regs,
          regionList: regs.map(([r]) => r),
          patternId: pid,
          fill: `url(#${pid})`,
        });
      }
    }
    return map;
  }, [byProv]);

  // Search index (includes site_id and new_site_id)
  const searchIndex = useMemo(() => {
    return branches.map((b) => ({
      branch: b,
      hay: [
        b.site_id,
        b.new_site_id,
        b.name,
        b.name_en,
        b.province,
        amphoeLabel(b.province, b.amphoe),
        areaLabel(b.region),
        b.district,
        normalizeStatus(b.status),
      ]
        .map(norm)
        .join('|'),
    }));
  }, [branches]);

  const searchHits = useMemo(() => {
    const words = query.split(/\s+/).map(norm).filter(Boolean);
    if (!words.length) return [];
    return searchIndex
      .filter((item) => words.every((w) => item.hay.includes(w)))
      .map((item) => item.branch);
  }, [query, searchIndex]);

  useEffect(() => {
    setActiveHit(0);
  }, [query]);

  // Close search dropdown on outside click
  useEffect(() => {
    const onDocClick = (ev: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(ev.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  // Follow screen selection for export scope
  useEffect(() => {
    if (manualScope) return;
    if (activeTab === 'summary') {
      if (sumDistrict !== 'all') {
        setExportScope(`district|${sumDistrict}`);
      } else if (sumRegion !== 'all') {
        setExportScope(`region|${sumRegion}`);
      } else {
        setExportScope('all|');
      }
    } else {
      if (selectedProv) {
        setExportScope(`prov|${selectedProv}`);
      } else if (openDistrict) {
        const [, dist] = openDistrict.split('|');
        setExportScope(`district|${dist}`);
      } else if (selectedRegion) {
        setExportScope(`region|${selectedRegion}`);
      } else {
        setExportScope('all|');
      }
    }
  }, [activeTab, sumRegion, sumDistrict, selectedProv, openDistrict, selectedRegion, manualScope]);

  const pickProvince = useCallback((prov: string) => {
    setManualScope(false);
    setSelectedRegion(null);
    setSelectedProv(prov);
    setHighlightedProvs([prov]);
    setFoundCode(null);
    setOpenDistrict(null);
  }, []);

  const toggleRegionFilter = useCallback((region: string) => {
    setManualScope(false);
    setSelectedProv(null);
    setHighlightedProvs([]);
    setOpenDistrict(null);
    setFoundCode(null);
    setSelectedRegion((prev) => (prev === region ? null : region));
  }, []);

  const clearProvFilter = useCallback(() => {
    setManualScope(false);
    setSelectedProv(null);
    setHighlightedProvs([]);
    setOpenDistrict(null);
  }, []);

  const jumpToBranch = useCallback((b: BranchRow) => {
    setSearchOpen(false);
    setActiveTab('map');
    setSelectedRegion(null);
    setSelectedProv(null);
    setMapView(CLUSTER_PROVINCES.has(b.province) ? 'metro' : 'all');
    const dk = `${b.region}|${b.district}`;
    setOpenDistrict(dk);
    setHighlightedProvs([b.province]);
    setFoundCode(b.site_id);
    setTimeout(() => {
      const el = document.querySelector(`li[data-code="${b.site_id}"]`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  }, []);

  // Export helpers
  const sortedAllBranches = useMemo(() => {
    return [...branches].sort((a, b) => {
      const ra = AREA_ORDER[a.region] ?? 99;
      const rb = AREA_ORDER[b.region] ?? 99;
      if (ra !== rb) return ra - rb;
      if (a.district !== b.district) return a.district.localeCompare(b.district);
      if (a.province !== b.province) return a.province.localeCompare(b.province, 'th');
      if (a.amphoe !== b.amphoe) return a.amphoe.localeCompare(b.amphoe, 'th');
      return a.site_id.localeCompare(b.site_id);
    });
  }, [branches]);

  const exportOptions = useMemo(() => {
    const regions = Object.keys(REGION_COLORS).filter((r) => branches.some((b) => b.region === r));
    const districts = Array.from(new Set(branches.map((b) => b.district))).sort();
    const provs = Array.from(new Set(branches.map((b) => b.province))).sort((a, b) =>
      a.localeCompare(b, 'th')
    );
    return { regions, districts, provs };
  }, [branches]);

  const getExportSelection = useCallback(() => {
    const at = exportScope.indexOf('|');
    const field = exportScope.slice(0, at);
    const value = exportScope.slice(at + 1);
    const rows =
      field === 'all'
        ? sortedAllBranches
        : sortedAllBranches.filter((b) => {
            if (field === 'region') return b.region === value;
            if (field === 'district') return b.district === value;
            if (field === 'prov') return b.province === value;
            return true;
          });
    const label =
      field === 'all'
        ? 'ทุกสาขา'
        : field === 'region'
        ? areaLabel(value)
        : field === 'prov'
        ? `จังหวัด${value}`
        : `District ${value}`;
    const pos = rows.reduce((s, b) => s + b.pos_count, 0);
    return { label, rows, pos };
  }, [exportScope, sortedAllBranches]);

  const handleExportXlsx = () => {
    const sel = getExportSelection();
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
    const rows: XlsxRow[] = [
      { s: 1, c: [`รายชื่อสาขา Jiffy - ${sel.label}`] },
      { s: 0, c: [`ข้อมูล ณ ${meta.report_date} · เขตดูแลเป็นการแบ่งของบริษัท ไม่ใช่ภาคทางภูมิศาสตร์`] },
      { s: 0, c: [] },
      { s: 2, c: cols },
      ...sel.rows.map((b, i) => ({
        s: 0,
        c: [
          i + 1,
          areaLabel(b.region),
          b.district,
          getBranchDisplayName(b, lang),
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
      { s: 3, c: ['', '', '', `รวม ${sel.rows.length} สาขา`, '', '', '', '', sel.pos, '', '', ''] },
    ];
    const bytes = makeXlsx(
      'Jiffy',
      rows,
      [7, 18, 26, 56, 11, 15, 18, 22, 10, 14, 66, 20],
      4,
      4 + sel.rows.length
    );
    const filename =
      `Jiffy_${sel.label}_${meta.report_date}`
        .replace(/[\\/:*?"<>|]+/g, '-')
        .replace(/\s+/g, '_') + '.xlsx';
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handlePrint = () => {
    const sel = getExportSelection();
    setPrintData(sel);
    document.body.classList.add('printing');
    setTimeout(() => {
      window.print();
      document.body.classList.remove('printing');
    }, 100);
  };

  // Summary KPIs
  const summaryStats = useMemo(() => {
    const list = branches.filter((b) => {
      if (sumRegion !== 'all' && b.region !== sumRegion) return false;
      if (sumDistrict !== 'all' && b.district !== sumDistrict) return false;
      return true;
    });
    const pos = list.reduce((s, b) => s + b.pos_count, 0);
    const dists = new Set(list.filter((b) => b.district !== NONE).map((b) => b.district)).size;
    return {
      stores: list.length,
      pos,
      avg: list.length ? (pos / list.length).toFixed(1) : '0.0',
      dists,
    };
  }, [branches, sumRegion, sumDistrict]);

  const copyDetail = async () => {
    if (!detailBranch) return;
    const text = [
      getBranchDisplayName(detailBranch, lang),
      `Site ID: ${detailBranch.site_id}${detailBranch.new_site_id ? ` | New Site ID: ${detailBranch.new_site_id}` : ''}`,
      detailBranch.address,
      detailBranch.tel,
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopyMsg('คัดลอกแล้ว');
    } catch {
      setCopyMsg('คัดลอกไม่ได้ กรุณาเลือกข้อความเอง');
    }
  };

  const handleProvHover = (ev: React.MouseEvent, prov: string) => {
    const pm = provMeta.get(prov);
    if (!pm) return;
    const x = Math.min(ev.clientX + 14, window.innerWidth - 210);
    const y = Math.min(ev.clientY + 14, window.innerHeight - 110);
    setTooltip({
      x,
      y,
      prov,
      count: pm.stores.length,
      pos: pm.pos,
      areas: pm.regs.map(([r, c]) => [areaLabel(r), c]),
    });
  };

  return (
    <>
      <div className="no-print">
        <header className="site-header">
          <div className="wrap">
            <div className="brand">
              <span className="logo-top" role="img" aria-label="Jiffy" />
              <div className="brand-text">
                <h1>สรุปสาขา Jiffy แยกตามเขตดูแลและ District</h1>
                <p>
                  ข้อมูล ณ {meta.report_date} · เขตดูแลเป็นการแบ่งของบริษัท ไม่ใช่ภาคทางภูมิศาสตร์
                </p>
              </div>
              <div className="header-actions">
                <div className="lang-toggle" role="group" aria-label="เลือกภาษาชื่อสาขา">
                  <button
                    type="button"
                    aria-pressed={lang === 'th'}
                    onClick={() => setLang('th')}
                  >
                    TH
                  </button>
                  <button
                    type="button"
                    aria-pressed={lang === 'en'}
                    onClick={() => setLang('en')}
                  >
                    EN
                  </button>
                </div>
                <Link href="/admin" className="admin-link">
                  ⚙ จัดการข้อมูล (Admin)
                </Link>
              </div>
            </div>
          </div>
        </header>

        <nav className="main-nav">
          <div className="tabs">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'map'}
              onClick={() => setActiveTab('map')}
            >
              แผนที่
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'summary'}
              onClick={() => setActiveTab('summary')}
            >
              สรุป
            </button>

            <div className="exp" role="group" aria-label="ส่งออกรายชื่อสาขา">
              <select
                id="scope"
                aria-label="เลือกข้อมูลที่จะส่งออก"
                value={exportScope}
                onChange={(e) => {
                  setManualScope(true);
                  setExportScope(e.target.value);
                }}
              >
                <option value="all|">ทุกสาขา ({branches.length})</option>
                <optgroup label="เขตดูแล">
                  {exportOptions.regions.map((r) => (
                    <option key={r} value={`region|${r}`}>
                      {areaLabel(r)} ({branches.filter((b) => b.region === r).length})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="District">
                  {exportOptions.districts.map((d) => (
                    <option key={d} value={`district|${d}`}>
                      {d} ({branches.filter((b) => b.district === d).length})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="จังหวัด">
                  {exportOptions.provs.map((p) => (
                    <option key={p} value={`prov|${p}`}>
                      {p} ({branches.filter((b) => b.province === p).length})
                    </option>
                  ))}
                </optgroup>
              </select>
              <button type="button" onClick={handleExportXlsx}>
                <span className="long">ส่งออก </span>Excel
              </button>
              <button type="button" onClick={handlePrint}>
                <span className="long">พิมพ์ / </span>PDF
              </button>
            </div>

            <div className="search" role="search" ref={searchRef}>
              <input
                id="q"
                type="search"
                autoComplete="off"
                spellCheck={false}
                placeholder="ค้นหา Site ID, New Site ID, ชื่อสาขา, จังหวัด, District"
                aria-label="ค้นหาสาขา"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => {
                  if (query.trim()) setSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (searchHits.length) {
                      setActiveHit((prev) =>
                        (prev + (e.key === 'ArrowDown' ? 1 : -1) + searchHits.length) %
                        searchHits.length
                      );
                      setSearchOpen(true);
                    }
                  } else if (e.key === 'Enter' && searchHits[activeHit]) {
                    e.preventDefault();
                    jumpToBranch(searchHits[activeHit]);
                  } else if (e.key === 'Escape') {
                    setSearchOpen(false);
                  }
                }}
              />
              {searchOpen && query.trim() && (
                <div id="qres">
                  <div id="qcount">
                    {searchHits.length
                      ? `พบ ${searchHits.length} สาขา`
                      : 'ไม่พบสาขาที่ตรงกับคำค้น'}
                  </div>
                  <div id="qlist">
                    {searchHits.map((b, i) => (
                      <button
                        key={b.site_id}
                        type="button"
                        className={`hit ${i === activeHit ? 'on' : ''}`}
                        onClick={() => jumpToBranch(b)}
                      >
                        <span className="hn">
                          {getBranchDisplayName(b, lang)}{' '}
                          <span className="code-pill">{b.site_id}</span>
                          {b.new_site_id && (
                            <>
                              {' '}
                              <span className="code-pill new-id">{b.new_site_id}</span>
                            </>
                          )}
                          <StatusBadge status={b.status} openDate={b.open_date} short />
                        </span>
                        <span className="hm">
                          {amphoeLabel(b.province, b.amphoe)} · {b.province} · {areaLabel(b.region)}{' '}
                          · {b.district} · <PosCount count={b.pos_count} />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {activeTab === 'summary' && (
            <div id="filters">
              <div className="group" role="group" aria-label="เลือกเขตดูแล">
                <button
                  type="button"
                  aria-pressed={sumRegion === 'all'}
                  onClick={() => {
                    setManualScope(false);
                    setSumRegion('all');
                    setSumDistrict('all');
                  }}
                >
                  ทั้งหมด <span>{branches.length}</span>
                </button>
                {regionsOrdered.map((r) => {
                  const count = branches.filter((b) => b.region === r).length;
                  return (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={sumRegion === r}
                      onClick={() => {
                        setManualScope(false);
                        setSumRegion(r);
                        setSumDistrict('all');
                      }}
                    >
                      {areaLabel(r)} <span>{count}</span>
                    </button>
                  );
                })}
              </div>

              {sumRegion !== 'all' && tree.has(sumRegion) && (
                <div className="group sub-group" role="group">
                  <button
                    type="button"
                    aria-pressed={sumDistrict === 'all'}
                    onClick={() => {
                      setManualScope(false);
                      setSumDistrict('all');
                    }}
                  >
                    ทุก District
                  </button>
                  {Array.from(tree.get(sumRegion)!.entries())
                    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
                    .map(([d, v]) => (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={sumDistrict === d}
                        onClick={() => {
                          setManualScope(false);
                          setSumDistrict(d);
                        }}
                      >
                        {d} <span>{v.length}</span>
                      </button>
                    ))}
                </div>
              )}
            </div>
          )}
        </nav>

        <main className="page-main">
          {activeTab === 'map' && (
            <div id="tab-map" role="tabpanel">
              {/* Dashboard Hero + Region Cards + Top 6 */}
              <div className="dash">
                <div className="dash-top">
                  <div className="hero">
                    <div className="kpi big">
                      <b>{branches.length.toLocaleString()}</b>
                      <span>สาขา Jiffy</span>
                    </div>
                    <div className="kpi big gold">
                      <b>{totalPos.toLocaleString()}</b>
                      <span>จำนวนเครื่อง POS ทั้งหมด</span>
                    </div>
                    <div className="hero-sub">
                      <div className="kpi">
                        <b>{branches.length ? (totalPos / branches.length).toFixed(1) : '0.0'}</b>
                        <span>POS เฉลี่ยต่อสาขา</span>
                      </div>
                      <div className="kpi">
                        <b>{byProv.size}</b>
                        <span>จังหวัด</span>
                      </div>
                      <div className="kpi">
                        <b>{totalDistricts}</b>
                        <span>District</span>
                      </div>
                    </div>
                  </div>

                  <div className="acards" role="group" aria-label="เน้นเขตดูแล">
                    {areaCards.map((ac) => (
                      <button
                        key={ac.region}
                        type="button"
                        className="acard"
                        aria-pressed={selectedRegion === ac.region}
                        style={{ '--c': ac.color } as React.CSSProperties}
                        onClick={() => toggleRegionFilter(ac.region)}
                      >
                        <span className="an">{areaLabel(ac.region)}</span>
                        <span className="av">
                          <b>{ac.count}</b> สาขา
                        </span>
                        <span className="meter">
                          <i style={{ width: `${ac.share.toFixed(1)}%` }} />
                        </span>
                        <span className="as">
                          {Math.round(ac.share)}% ของสาขาทั้งหมด · {ac.distCount} District
                        </span>
                        <span className="ap">
                          <PosCount count={ac.pos} />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="toprow">
                  <h3>
                    จังหวัดที่มีสาขามากสุด <small>กดเพื่อดูรายชื่อ</small>
                  </h3>
                  <div className="tops">
                    {topProvinces.map(([prov, list], idx) => (
                      <button
                        key={prov}
                        type="button"
                        className="tp"
                        aria-pressed={selectedProv === prov}
                        onClick={() => {
                          setMapView(CLUSTER_PROVINCES.has(prov) ? 'metro' : 'all');
                          pickProvince(prov);
                        }}
                      >
                        <span className="rank">{idx + 1}</span>
                        <span className="tn">{prov}</span>
                        <span className="tv">
                          <b>{list.length}</b> สาขา
                        </span>
                        <span className="tbar">
                          <i
                            style={{
                              width: `${
                                topProvinces[0]
                                  ? ((list.length / topProvinces[0][1].length) * 100).toFixed(1)
                                  : 0
                              }%`,
                            }}
                          />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Map + Branch List */}
              <div className="maplayout">
                <section className="panel-sec mapbox">
                  <h2>แผนที่สาขา Jiffy</h2>
                  <div className="zoom" role="group" aria-label="มุมมองแผนที่">
                    <button
                      type="button"
                      aria-pressed={mapView === 'all'}
                      onClick={() => setMapView('all')}
                    >
                      ทั้งประเทศ
                    </button>
                    <button
                      type="button"
                      aria-pressed={mapView === 'metro'}
                      onClick={() => setMapView('metro')}
                    >
                      กรุงเทพฯ และใกล้เคียง (ขยาย)
                    </button>
                  </div>
                  <p className="notice">
                    <b>สีบนแผนที่คือ “เขตดูแล” ของบริษัท ไม่ใช่ภาคทางภูมิศาสตร์</b>
                  </p>
                  <div className="mapwrap">
                    <svg
                      id="map"
                      className={mapView === 'metro' ? 'near' : ''}
                      viewBox={mapView === 'metro' ? VIEW_METRO : VIEW_ALL}
                      aria-label="แผนที่ประเทศไทย แยกสีตามเขตดูแลของบริษัท"
                      onMouseLeave={() => setTooltip(null)}
                    >
                      <defs>
                        {Array.from(provMeta.entries()).map(([, pm]) => {
                          if (!pm.patternId) return null;
                          const w = 3;
                          const size = w * pm.regs.length;
                          return (
                            <pattern
                              key={pm.patternId}
                              id={pm.patternId}
                              patternUnits="userSpaceOnUse"
                              width={size}
                              height={size}
                              patternTransform="rotate(45)"
                            >
                              {pm.regs.map(([r], n) => (
                                <rect
                                  key={r}
                                  x={n * w}
                                  width={w}
                                  height={size}
                                  fill={REGION_COLORS[r] || '#9AA0B4'}
                                />
                              ))}
                            </pattern>
                          );
                        })}
                      </defs>

                      {PROVINCE_SHAPES.map((ps) => {
                        const pm = provMeta.get(ps.thName);
                        if (!pm) {
                          return (
                            <path key={ps.enName} className="prov empty" d={ps.d}>
                              <title>{ps.thName}: ไม่มีสาขา Jiffy</title>
                            </path>
                          );
                        }
                        const isSel = highlightedProvs.includes(ps.thName);
                        const isDim =
                          !!selectedRegion && !pm.regionList.includes(selectedRegion);
                        return (
                          <path
                            key={ps.enName}
                            className={`prov has ${isSel ? 'sel' : ''} ${isDim ? 'dim' : ''}`}
                            d={ps.d}
                            fill={pm.fill}
                            tabIndex={0}
                            role="button"
                            aria-label={`${ps.thName}: ${pm.stores.length} สาขา`}
                            onClick={() => pickProvince(ps.thName)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                pickProvince(ps.thName);
                              }
                            }}
                            onMouseMove={(ev) => handleProvHover(ev, ps.thName)}
                            onMouseLeave={() => setTooltip(null)}
                          />
                        );
                      })}

                      {mapView === 'all' && (
                        <g id="rlabels">
                          {REGION_LABELS.map((rl) => (
                            <g
                              key={rl.region}
                              className="rlabel"
                              transform={`translate(${rl.x},${rl.y})`}
                            >
                              <rect
                                x="-47"
                                y="-11"
                                width="94"
                                height="22"
                                rx="11"
                                fill={REGION_COLORS[rl.region]}
                              />
                              <text
                                dy=".35em"
                                style={{
                                  fill: rl.region === 'Eastern Region' ? '#14182B' : '#fff',
                                }}
                              >
                                {areaLabel(rl.region)}
                              </text>
                            </g>
                          ))}
                        </g>
                      )}

                      {mapView === 'all' &&
                        PROVINCE_SHAPES.map((ps) => {
                          const pm = provMeta.get(ps.thName);
                          if (!pm || CLUSTER_PROVINCES.has(ps.thName)) return null;
                          return (
                            <g
                              key={`m-${ps.enName}`}
                              className="mark"
                              transform={`translate(${ps.cx},${ps.cy})`}
                            >
                              <circle r="8" />
                              <text dy=".35em">{pm.stores.length}</text>
                            </g>
                          );
                        })}

                      {mapView === 'all' && (
                        <g
                          id="zoombox"
                          tabIndex={0}
                          role="button"
                          aria-label="ขยายกรุงเทพฯ และจังหวัดใกล้เคียง"
                          onClick={() => setMapView('metro')}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setMapView('metro');
                            }
                          }}
                        >
                          <rect
                            x={ZOOMBOX.x}
                            y={ZOOMBOX.y}
                            width={ZOOMBOX.w}
                            height={ZOOMBOX.h}
                            rx="8"
                          />
                          <g transform={`translate(${ZOOMBOX.cx},${ZOOMBOX.cy})`}>
                            <rect className="cta" x="-68" y="-12" width="136" height="24" rx="12" />
                            <text dy=".35em">คลิกเพื่อขยายพื้นที่นี้</text>
                          </g>
                        </g>
                      )}

                      {mapView === 'metro' && (
                        <g id="callouts">
                          <g className="leads">
                            {PROVINCE_SHAPES.map((ps) => {
                              const co = CALLOUTS[ps.thName];
                              const pm = provMeta.get(ps.thName);
                              if (!co || !pm) return null;
                              return (
                                <React.Fragment key={`lead-${ps.enName}`}>
                                  <line x1={ps.cx} y1={ps.cy} x2={co.lx} y2={co.ly} />
                                  <circle cx={ps.cx} cy={ps.cy} r="1.5" />
                                </React.Fragment>
                              );
                            })}
                          </g>
                          {PROVINCE_SHAPES.map((ps) => {
                            const co = CALLOUTS[ps.thName];
                            const pm = provMeta.get(ps.thName);
                            if (!co || !pm) return null;
                            const label = `${co.text}  ${pm.stores.length}`;
                            const w = thaiLabelWidth(label);
                            const isSel = highlightedProvs.includes(ps.thName);
                            const isDim =
                              !!selectedRegion && !pm.regionList.includes(selectedRegion);
                            return (
                              <g
                                key={`co-${ps.enName}`}
                                className={`co ${isSel ? 'sel' : ''} ${isDim ? 'dim' : ''}`}
                                tabIndex={0}
                                role="button"
                                aria-label={`${ps.thName}: ${pm.stores.length} สาขา`}
                                onClick={() => pickProvince(ps.thName)}
                                onMouseMove={(ev) => handleProvHover(ev, ps.thName)}
                                onMouseLeave={() => setTooltip(null)}
                              >
                                <rect
                                  x={co.lx - w / 2}
                                  y={co.ly - 5}
                                  width={w}
                                  height="10"
                                  rx="5"
                                />
                                <text x={co.lx} y={co.ly} dy=".35em">
                                  {co.text} <tspan>{pm.stores.length}</tspan>
                                </text>
                              </g>
                            );
                          })}
                        </g>
                      )}
                    </svg>
                  </div>

                  <div className="legend">
                    {Object.entries(REGION_COLORS).map(([r, col]) => {
                      const c = branches.filter((b) => b.region === r).length;
                      return (
                        <button
                          key={r}
                          type="button"
                          className="lg"
                          aria-pressed={selectedRegion === r}
                          onClick={() => toggleRegionFilter(r)}
                        >
                          <span className="sw" style={{ background: col }} />
                          {areaLabel(r)} <span>{c} สาขา</span>
                        </button>
                      );
                    })}
                    <span className="key">
                      <span className="sw stripes" />
                      ลายทาง = จังหวัดที่มีมากกว่า 1 เขตดูแล
                    </span>
                    <span className="key">
                      <span className="sw" style={{ background: '#E4E6EE' }} />
                      ไม่มีสาขา Jiffy
                    </span>
                  </div>
                  <p className="hint">
                    ตัวเลขบนแผนที่คือจำนวนสาขา คลิกจังหวัดบนแผนที่เพื่อแสดงเฉพาะสาขาในจังหวัดนั้น
                  </p>
                </section>

                {/* Right-side Branch List */}
                <section className="panel-sec side">
                  <h2>รายชื่อสาขา</h2>
                  <p className="hint">
                    จัดกลุ่ม 2 ระดับ: เขตดูแล (Region) และ District กดชื่อ District เพื่อดูสาขา
                    กดชื่อสาขาเพื่อดูรายละเอียด (Site ID / New Site ID / ที่อยู่ / เบอร์โทร)
                  </p>

                  {selectedProv && (
                    <div id="pfilter">
                      <span>
                        จังหวัด{selectedProv}: {byProv.get(selectedProv)?.length || 0} สาขา
                      </span>
                      <button type="button" id="pfclear" onClick={clearProvFilter}>
                        แสดงทั้งหมด ✕
                      </button>
                    </div>
                  )}

                  <div id="rlist">
                    {[...Object.keys(REGION_COLORS), NONE].map((r) => {
                      const dMap = tree.get(r);
                      if (!dMap) return null;
                      const col = REGION_COLORS[r] || '#9AA0B4';

                      const districts = Array.from(dMap.entries())
                        .sort((a, b) => a[0].localeCompare(b[0]))
                        .map(([dist, list]) => {
                          const filtered = selectedProv
                            ? list.filter((b) => b.province === selectedProv)
                            : list;
                          const sorted = [...filtered].sort(
                            (a, b) =>
                              a.province.localeCompare(b.province, 'th') ||
                              a.amphoe.localeCompare(b.amphoe, 'th') ||
                              a.site_id.localeCompare(b.site_id)
                          );
                          return {
                            dist,
                            stores: sorted,
                            pos: sorted.reduce((s, b) => s + b.pos_count, 0),
                          };
                        })
                        .filter((d) => d.stores.length > 0);

                      if (!districts.length) return null;
                      const rStores = districts.reduce((s, d) => s + d.stores.length, 0);
                      const rPos = districts.reduce((s, d) => s + d.pos, 0);
                      const isGroupDim = !!selectedRegion && selectedRegion !== r;

                      return (
                        <details
                          key={r}
                          className={`rgroup ${isGroupDim ? 'dim' : ''}`}
                          open={!selectedRegion || selectedRegion === r}
                        >
                          <summary style={{ borderColor: col }}>
                            <span className="sw" style={{ background: col }} />
                            <span className="rn">{areaLabel(r)}</span>
                            <span className="rc">
                              {districts.length} District · {rStores} สาขา ·{' '}
                              <PosCount count={rPos} />
                            </span>
                          </summary>

                          {districts.map(({ dist, stores, pos }) => {
                            const dk = `${r}|${dist}`;
                            const isOpen = !!selectedProv || openDistrict === dk;
                            return (
                              <details key={dist} className="pv" open={isOpen}>
                                <summary
                                  onClick={(ev) => {
                                    ev.preventDefault();
                                    setManualScope(false);
                                    if (selectedProv) return;
                                    const next = openDistrict === dk ? null : dk;
                                    setOpenDistrict(next);
                                    setFoundCode(null);
                                    if (next) {
                                      setHighlightedProvs(
                                        Array.from(new Set(stores.map((s) => s.province)))
                                      );
                                    } else {
                                      setHighlightedProvs([]);
                                    }
                                  }}
                                >
                                  <span className="pn">{dist}</span>
                                  <span className="pc">
                                    {stores.length} สาขา · <PosCount count={pos} />
                                  </span>
                                </summary>
                                <ul className="pbody">
                                  <li className="phead" aria-hidden="true">
                                    <span className="no">#</span>
                                    <span className="nm">ชื่อสาขา</span>
                                    <span className="sid">Site ID</span>
                                    <span className="ds">พื้นที่</span>
                                    <span className="ps">POS</span>
                                  </li>
                                  {stores.map((b, idx) => (
                                    <li
                                      key={b.site_id}
                                      data-code={b.site_id}
                                      className={foundCode === b.site_id ? 'found' : ''}
                                    >
                                      <span className="no">{idx + 1}.</span>
                                      <span className="nm">
                                        <button
                                          type="button"
                                          className="blink"
                                          onClick={() => {
                                            setDetailBranch(b);
                                            setCopyMsg('');
                                          }}
                                        >
                                          {getBranchDisplayName(b, lang)}
                                        </button>
                                        <StatusBadge
                                          status={b.status}
                                          openDate={b.open_date}
                                          short
                                        />
                                      </span>
                                      <span className="sid" title={`Site ID: ${b.site_id}`}>
                                        <span className="code-pill">{b.site_id}</span>
                                      </span>
                                      <span className="ds">
                                        {placeLabel(b.province, b.amphoe)}
                                      </span>
                                      <span className="ps">
                                        <PosCount count={b.pos_count} />
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              </details>
                            );
                          })}
                        </details>
                      );
                    })}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* Summary Tab (Compact View with Site ID & New Site ID) */}
          {activeTab === 'summary' && (
            <div id="tab-summary" role="tabpanel">
              <div className="cards">
                <div className="card">
                  <div className="label">สาขา Jiffy</div>
                  <div className="value">{summaryStats.stores.toLocaleString()}</div>
                  <div className="note">สาขา</div>
                </div>
                <div className="card hi">
                  <div className="label">จำนวน POS</div>
                  <div className="value">{summaryStats.pos.toLocaleString()}</div>
                  <div className="note">เครื่อง</div>
                </div>
                <div className="card">
                  <div className="label">POS เฉลี่ยต่อสาขา</div>
                  <div className="value">{summaryStats.avg}</div>
                  <div className="note">เครื่อง</div>
                </div>
                <div className="card">
                  <div className="label">District</div>
                  <div className="value">{summaryStats.dists}</div>
                  <div className="note">จำนวน District</div>
                </div>
              </div>

              {sumRegion === 'all' && (
                <section className="panel-sec">
                  <h2>ภาพรวมตามเขตดูแล</h2>
                  <div className="scroll">
                    <table className="data-table compact">
                      <thead>
                        <tr>
                          <th className="l">เขตดูแล</th>
                          <th className="n">สาขา</th>
                          <th className="n">POS</th>
                          <th className="n">POS ต่อสาขา</th>
                        </tr>
                      </thead>
                      <tbody>
                        {regionsOrdered.map((r) => {
                          const list = branches.filter((b) => b.region === r);
                          const p = list.reduce((s, b) => s + b.pos_count, 0);
                          return (
                            <tr key={r}>
                              <td className="l">{areaLabel(r)}</td>
                              <td className="n">{list.length.toLocaleString()}</td>
                              <td className="n">{p.toLocaleString()}</td>
                              <td className="n sub">
                                {list.length ? (p / list.length).toFixed(1) : '0.0'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr>
                          <td className="l">รวมทั้งหมด</td>
                          <td className="n">{branches.length.toLocaleString()}</td>
                          <td className="n">{totalPos.toLocaleString()}</td>
                          <td className="n sub">
                            {branches.length ? (totalPos / branches.length).toFixed(1) : '0.0'}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </section>
              )}

              {regionsOrdered
                .filter((r) => sumRegion === 'all' || sumRegion === r)
                .map((r) => {
                  const rList = branches.filter((b) => b.region === r);
                  const rPos = rList.reduce((s, b) => s + b.pos_count, 0);
                  const dEntries = Array.from(tree.get(r)?.entries() || [])
                    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
                    .filter(([d]) => sumDistrict === 'all' || sumDistrict === d);

                  return (
                    <section key={r} className="panel-sec">
                      <h2>
                        {areaLabel(r)}
                        <span>
                          {rList.length} สาขา · POS {rPos.toLocaleString()} เครื่อง
                        </span>
                      </h2>

                      <h3>จำนวนสาขาตาม District</h3>
                      <div>
                        {dEntries.map(([d, v]) => (
                          <div
                            key={d}
                            className="bar-row"
                            title={`${d}: ${v.length} สาขา, POS ${v.reduce(
                              (s, b) => s + b.pos_count,
                              0
                            )} เครื่อง`}
                          >
                            <span className="bar-name">{d}</span>
                            <span className="track">
                              <span
                                className="bar"
                                style={{
                                  width: `${((v.length / maxDistrictStores) * 90).toFixed(1)}%`,
                                }}
                              />
                              <b>{v.length}</b>
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="scroll">
                        <table className="data-table compact">
                          <thead>
                            <tr>
                              <th className="l">District</th>
                              <th className="n">สาขา</th>
                              <th className="n">POS</th>
                              <th className="n">POS ต่อสาขา</th>
                            </tr>
                          </thead>
                          <tbody>
                            {dEntries.map(([d, v]) => {
                              const dp = v.reduce((s, b) => s + b.pos_count, 0);
                              return (
                                <tr key={d}>
                                  <td className="l">{d}</td>
                                  <td className="n">{v.length.toLocaleString()}</td>
                                  <td className="n">{dp.toLocaleString()}</td>
                                  <td className="n sub">{(dp / v.length).toFixed(1)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                          {sumDistrict === 'all' && (
                            <tfoot>
                              <tr>
                                <td className="l">รวม {areaLabel(r)}</td>
                                <td className="n">{rList.length.toLocaleString()}</td>
                                <td className="n">{rPos.toLocaleString()}</td>
                                <td className="n sub">{(rPos / rList.length).toFixed(1)}</td>
                              </tr>
                            </tfoot>
                          )}
                        </table>
                      </div>

                      <div className="sum-head-bar">
                        <h3>รายชื่อสาขา (Compact View)</h3>
                        <button
                          type="button"
                          className="btn-sm"
                          onClick={() => setSumExpandAll((v) => !v)}
                        >
                          {sumExpandAll ? 'พับทั้งหมด' : 'เปิดทั้งหมด'}
                        </button>
                      </div>

                      {dEntries.map(([d, v]) => {
                        const dp = v.reduce((s, b) => s + b.pos_count, 0);
                        const sorted = [...v].sort((a, b) => a.site_id.localeCompare(b.site_id));
                        return (
                          <details
                            key={`${d}-${sumExpandAll}`}
                            className="dist-det"
                            open={sumExpandAll || sumDistrict !== 'all'}
                          >
                            <summary>
                              {d}{' '}
                              <span>
                                {v.length} สาขา · <PosCount count={dp} />
                              </span>
                            </summary>
                            <div className="scroll">
                              <table className="data-table compact">
                                <thead>
                                  <tr>
                                    <th style={{ width: 42 }}>#</th>
                                    <th className="l">ชื่อสาขา</th>
                                    <th style={{ width: 82 }}>Site ID</th>
                                    <th style={{ width: 118 }}>New Site ID</th>
                                    <th className="l" style={{ width: 130 }}>จังหวัด</th>
                                    <th className="n" style={{ width: 64 }}>POS</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {sorted.map((b, idx) => (
                                    <tr key={b.site_id}>
                                      <td>{idx + 1}</td>
                                      <td className="l one">
                                        <button
                                          type="button"
                                          className="blink"
                                          onClick={() => {
                                            setDetailBranch(b);
                                            setCopyMsg('');
                                          }}
                                        >
                                          {getBranchDisplayName(b, lang)}
                                        </button>
                                        <StatusBadge status={b.status} openDate={b.open_date} />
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
                                      <td className="l one">{b.province}</td>
                                      <td className="n">
                                        <PosCount count={b.pos_count} />
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </details>
                        );
                      })}
                    </section>
                  );
                })}

              <footer className="source-foot">ที่มา: {meta.source_note}</footer>
            </div>
          )}

          <footer className="legal">
            Internal Use For Project New Pos Jiffy By Vtec 2026-2031 All Right Reserved
          </footer>
        </main>

        {/* Map Hover Tooltip */}
        {tooltip && (
          <div id="tip" style={{ left: tooltip.x, top: tooltip.y }}>
            <b>{tooltip.prov}</b>
            <span>
              {tooltip.count} สาขา · POS {tooltip.pos} เครื่อง
            </span>
            {tooltip.areas.map(([a, c]) => (
              <span key={a}>
                {a}: {c} สาขา
              </span>
            ))}
          </div>
        )}

        {/* Branch Detail Modal */}
        {detailBranch && (
          <div
            className="modal-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) setDetailBranch(null);
            }}
          >
            <div className="modal-box" role="dialog" aria-modal="true" aria-labelledby="info-name">
              <div className="dlg-head">
                <h3 id="info-name">{getBranchDisplayName(detailBranch, lang)}</h3>
                <button
                  type="button"
                  className="dlg-close"
                  aria-label="ปิด"
                  onClick={() => setDetailBranch(null)}
                >
                  ✕
                </button>
              </div>
              <div className="dlg-body-scroll">
                <dl id="info-body">
                  <dt>Site ID</dt>
                  <dd>
                    <span className="code-pill">{detailBranch.site_id}</span>
                  </dd>
                  <dt>New Site ID</dt>
                  <dd>
                    {detailBranch.new_site_id ? (
                      <span className="code-pill new-id">{detailBranch.new_site_id}</span>
                    ) : (
                      '-'
                    )}
                  </dd>
                  {lang === 'en' && detailBranch.name && (
                    <>
                      <dt>ชื่อภาษาไทย</dt>
                      <dd>{stripSiteCodeSuffix(detailBranch.name)}</dd>
                    </>
                  )}
                  {lang === 'th' && detailBranch.name_en && (
                    <>
                      <dt>ชื่อภาษาอังกฤษ</dt>
                      <dd>{detailBranch.name_en}</dd>
                    </>
                  )}
                  {normalizeStatus(detailBranch.status) && (
                    <>
                      <dt>สถานะ</dt>
                      <dd>
                        <StatusBadge
                          status={detailBranch.status}
                          openDate={detailBranch.open_date}
                        />{' '}
                        {detailBranch.status_note ? `(${detailBranch.status_note})` : ''}
                      </dd>
                    </>
                  )}
                  <dt>ที่อยู่</dt>
                  <dd>{detailBranch.address || 'ไม่มีข้อมูล'}</dd>
                  <dt>เบอร์โทร</dt>
                  <dd>{detailBranch.tel || 'ไม่มีข้อมูล'}</dd>
                  <dt>เครื่อง POS</dt>
                  <dd className="big">
                    <PosCount count={detailBranch.pos_count} />
                  </dd>
                  <dt>เขตดูแล</dt>
                  <dd>{areaLabel(detailBranch.region)}</dd>
                  <dt>District</dt>
                  <dd>{detailBranch.district}</dd>
                  <dt>พื้นที่</dt>
                  <dd>
                    {amphoeLabel(detailBranch.province, detailBranch.amphoe)} จังหวัด
                    {detailBranch.province}
                  </dd>
                </dl>
              </div>
              <div className="dlg-foot">
                {detailBranch.tel && (
                  <a
                    href={`tel:${detailBranch.tel.replace(/[^0-9+]/g, '')}`}
                    className="act primary"
                  >
                    โทร {detailBranch.tel}
                  </a>
                )}
                <button type="button" className="act" onClick={copyDetail}>
                  คัดลอกชื่อ ที่อยู่ เบอร์โทร
                </button>
                <Link
                  href={`/admin?edit=${encodeURIComponent(detailBranch.site_id)}`}
                  className="act"
                >
                  แก้ไขใน Admin
                </Link>
                {copyMsg && <span style={{ fontSize: 12, color: 'var(--muted)' }}>{copyMsg}</span>}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Print Area */}
      <div id="print-area">
        {printData && (
          <>
            <h1>รายชื่อสาขา Jiffy - {printData.label}</h1>
            <p>
              ข้อมูล ณ {meta.report_date} · {printData.rows.length} สาขา · POS {printData.pos}{' '}
              เครื่อง · เขตดูแลเป็นการแบ่งของบริษัท ไม่ใช่ภาคทางภูมิศาสตร์
            </p>
            <table>
              <thead>
                <tr>
                  <th>ลำดับ</th>
                  <th>เขตดูแล</th>
                  <th>District</th>
                  <th>ชื่อสาขา</th>
                  <th>Site ID</th>
                  <th>New Site ID</th>
                  <th>อำเภอ/เขต, จังหวัด</th>
                  <th>POS</th>
                  <th>เบอร์โทร</th>
                  <th>ที่อยู่</th>
                  <th>สถานะ</th>
                </tr>
              </thead>
              <tbody>
                {printData.rows.map((b, i) => (
                  <tr key={b.site_id}>
                    <td className="n">{i + 1}</td>
                    <td>{areaLabel(b.region)}</td>
                    <td>{b.district}</td>
                    <td>{getBranchDisplayName(b, lang)}</td>
                    <td>{b.site_id}</td>
                    <td>{b.new_site_id || '-'}</td>
                    <td>
                      {amphoeLabel(b.province, b.amphoe)}, {b.province}
                    </td>
                    <td className="n">{b.pos_count}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{b.tel}</td>
                    <td>{b.address}</td>
                    <td>{statusFullText(b.status, b.open_date)}</td>
                  </tr>
                ))}
                <tr className="total">
                  <td />
                  <td />
                  <td />
                  <td>รวม {printData.rows.length} สาขา</td>
                  <td />
                  <td />
                  <td />
                  <td className="n">{printData.pos}</td>
                  <td />
                  <td />
                  <td />
                </tr>
              </tbody>
            </table>
          </>
        )}
      </div>
    </>
  );
}
