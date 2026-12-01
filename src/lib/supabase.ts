import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface BranchRow {
  site_id: string;
  new_site_id: string;
  name: string;
  name_en: string;
  region: string;
  district: string;
  province: string;
  amphoe: string;
  pos_count: number;
  tel: string;
  address: string;
  status: string;
  open_date: string | null;
  status_note: string;
  created_at?: string;
  updated_at?: string;
}

export interface BranchMeta {
  id: number;
  report_date: string;
  source_note: string;
  updated_at?: string;
}
