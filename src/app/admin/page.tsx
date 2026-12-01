import { supabase, type BranchRow, type BranchMeta } from '@/lib/supabase';
import AdminCrudApp from '@/components/AdminCrudApp';

export const dynamic = 'force-dynamic';

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const params = await searchParams;
  const [branchesRes, metaRes] = await Promise.all([
    supabase.from('jff_branches').select('*').order('site_id', { ascending: true }),
    supabase.from('jff_branch_meta').select('*').eq('id', 1).maybeSingle(),
  ]);

  const branches: BranchRow[] = (branchesRes.data as BranchRow[]) || [];
  const meta: BranchMeta = (metaRes.data as BranchMeta) || {
    id: 1,
    report_date: '30 พฤศจิกายน 2026',
    source_note: 'ข้อมูลสาขา Jiffy (เชื่อมต่อฐานข้อมูล Supabase)',
  };

  return (
    <AdminCrudApp
      initialBranches={branches}
      initialMeta={meta}
      initialEditId={params.edit}
    />
  );
}
