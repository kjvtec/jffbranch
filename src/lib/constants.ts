export const NONE = 'ไม่ระบุ';

export const REGION_COLORS: Record<string, string> = {
  'Central Region': '#0086FF',
  'Eastern Region': '#FFCB06',
  'Northern Region': '#ED1C24',
};

export const REGION_OPTIONS = [
  'Central Region',
  'Eastern Region',
  'Northern Region',
];

export const STATUS_OPTIONS = [
  { value: '', label: 'ปกติ (ไม่มีสถานะ)' },
  { value: 'สาขาเปิดใหม่', label: 'สาขาเปิดใหม่' },
  { value: 'รอระบบ POS', label: 'รอระบบ POS' },
  { value: 'ปิดชั่วคราว', label: 'ปิดชั่วคราว' },
  { value: 'ปิดถาวร', label: 'ปิดถาวร' },
];

export const TH_SHORT_MONTHS = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
];

export const SHORT_PROV: Record<string, string> = {
  'กรุงเทพมหานคร': 'กรุงเทพฯ',
  'พระนครศรีอยุธยา': 'อยุธยา',
};

export const PROVINCE_EN: Record<string, string> = {
  'อำนาจเจริญ': 'Amnat Charoen',
  'อ่างทอง': 'Ang Thong',
  'กรุงเทพมหานคร': 'Bangkok Metropolis',
  'บึงกาฬ': 'Bueng Kan',
  'บุรีรัมย์': 'Buri Ram',
  'ฉะเชิงเทรา': 'Chachoengsao',
  'ชัยนาท': 'Chai Nat',
  'ชัยภูมิ': 'Chaiyaphum',
  'จันทบุรี': 'Chanthaburi',
  'เชียงใหม่': 'Chiang Mai',
  'เชียงราย': 'Chiang Rai',
  'ชลบุรี': 'Chon Buri',
  'ชุมพร': 'Chumphon',
  'กาฬสินธุ์': 'Kalasin',
  'กำแพงเพชร': 'Kamphaeng Phet',
  'กาญจนบุรี': 'Kanchanaburi',
  'ขอนแก่น': 'Khon Kaen',
  'กระบี่': 'Krabi',
  'ลำปาง': 'Lampang',
  'ลำพูน': 'Lamphun',
  'เลย': 'Loei',
  'ลพบุรี': 'Lop Buri',
  'แม่ฮ่องสอน': 'Mae Hong Son',
  'มหาสารคาม': 'Maha Sarakham',
  'มุกดาหาร': 'Mukdahan',
  'นครนายก': 'Nakhon Nayok',
  'นครปฐม': 'Nakhon Pathom',
  'นครพนม': 'Nakhon Phanom',
  'นครราชสีมา': 'Nakhon Ratchasima',
  'นครสวรรค์': 'Nakhon Sawan',
  'นครศรีธรรมราช': 'Nakhon Si Thammarat',
  'น่าน': 'Nan',
  'นราธิวาส': 'Narathiwat',
  'หนองบัวลำภู': 'Nong Bua Lam Phu',
  'หนองคาย': 'Nong Khai',
  'นนทบุรี': 'Nonthaburi',
  'ปทุมธานี': 'Pathum Thani',
  'ปัตตานี': 'Pattani',
  'พังงา': 'Phangnga',
  'พัทลุง': 'Phatthalung',
  'พะเยา': 'Phayao',
  'เพชรบูรณ์': 'Phetchabun',
  'เพชรบุรี': 'Phetchaburi',
  'พิจิตร': 'Phichit',
  'พิษณุโลก': 'Phitsanulok',
  'พระนครศรีอยุธยา': 'Phra Nakhon Si Ayutthaya',
  'แพร่': 'Phrae',
  'ภูเก็ต': 'Phuket',
  'ปราจีนบุรี': 'Prachin Buri',
  'ประจวบคีรีขันธ์': 'Prachuap Khiri Khan',
  'ระนอง': 'Ranong',
  'ราชบุรี': 'Ratchaburi',
  'ระยอง': 'Rayong',
  'ร้อยเอ็ด': 'Roi Et',
  'สระแก้ว': 'Sa Kaeo',
  'สกลนคร': 'Sakon Nakhon',
  'สมุทรปราการ': 'Samut Prakan',
  'สมุทรสาคร': 'Samut Sakhon',
  'สมุทรสงคราม': 'Samut Songkhram',
  'สระบุรี': 'Saraburi',
  'สตูล': 'Satun',
  'ศรีสะเกษ': 'Si Sa Ket',
  'สิงห์บุรี': 'Sing Buri',
  'สงขลา': 'Songkhla',
  'สุโขทัย': 'Sukhothai',
  'สุพรรณบุรี': 'Suphan Buri',
  'สุราษฎร์ธานี': 'Surat Thani',
  'สุรินทร์': 'Surin',
  'ตาก': 'Tak',
  'ตรัง': 'Trang',
  'ตราด': 'Trat',
  'อุบลราชธานี': 'Ubon Ratchathani',
  'อุดรธานี': 'Udon Thani',
  'อุทัยธานี': 'Uthai Thani',
  'อุตรดิตถ์': 'Uttaradit',
  'ยะลา': 'Yala',
  'ยโสธร': 'Yasothon',
};

export const PROVINCE_TH: Record<string, string> = Object.fromEntries(
  Object.entries(PROVINCE_EN).map(([th, en]) => [en, th])
);

export const ALL_PROVINCES = Object.keys(PROVINCE_EN).sort((a, b) =>
  a.localeCompare(b, 'th')
);

export function areaLabel(region: string): string {
  if (!region || region === NONE) return 'ไม่ระบุเขตดูแล';
  return 'เขตดูแล ' + region.replace(' Region', '');
}

export function amphoeLabel(province: string, amphoe: string): string {
  const word = province === 'กรุงเทพมหานคร' ? 'เขต' : 'อำเภอ';
  const a = (amphoe || '').trim();
  if (!a || a === NONE) return `${word} ${NONE}`;
  if (a.startsWith('เขต') || a.startsWith('อำเภอ')) return a;
  return word + a;
}

export function placeLabel(province: string, amphoe: string): string {
  const word = province === 'กรุงเทพมหานคร' ? 'เขต' : 'อ.';
  const a = (amphoe || '').trim();
  const amp = !a || a === NONE ? `อ. ${NONE}` : word + a.replace(/^(เขต|อำเภอ)/, '');
  const prov = SHORT_PROV[province] || province;
  return a === 'เมือง' + province ? amp : `${amp} · ${prov}`;
}

export function normalizeStatus(status: string): string {
  const s = (status || '').trim();
  if (!s) return '';
  if (s.toLowerCase() === 'new' || s === 'เปิดใหม่' || s === 'ใหม่') {
    return 'สาขาเปิดใหม่';
  }
  return s;
}

export function formatThaiDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!m) return isoDate;
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10);
  const d = parseInt(m[3], 10);
  if (mo < 1 || mo > 12) return isoDate;
  return `${d} ${TH_SHORT_MONTHS[mo - 1]} ${y}`;
}

export function statusFullText(status: string, openDate?: string | null): string {
  const st = normalizeStatus(status);
  const dt = formatThaiDate(openDate);
  return [st, dt].filter(Boolean).join(' ');
}

export function statusBadgeKind(status: string): 'st-new' | 'st-wait' | '' {
  const st = normalizeStatus(status);
  if (!st) return '';
  if (st.includes('เปิดใหม่')) return 'st-new';
  if (st.startsWith('รอ') || st.includes('ปิด')) return 'st-wait';
  return '';
}

export function statusShortText(status: string): string {
  const st = normalizeStatus(status);
  if (!st) return '';
  if (st.includes('เปิดใหม่')) return 'สาขาเปิดใหม่';
  if (st === 'รอระบบ POS') return 'รอ POS';
  return st.slice(0, 14);
}

export function stripSiteCodeSuffix(name: string): string {
  return (name || '').replace(/\s*#\s*\d[\d\s]*$/, '').trim();
}

export function getBranchDisplayName(
  branch: { name: string; name_en?: string },
  lang: 'th' | 'en'
): string {
  const th = stripSiteCodeSuffix(branch.name);
  if (lang === 'en') {
    const en = stripSiteCodeSuffix(branch.name_en || '');
    return en || th;
  }
  return th;
}
