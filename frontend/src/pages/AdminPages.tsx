import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Upload, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, apiDelete, apiGet, apiPost, apiUpload } from "@/lib/api";
import type { AdminOverview, AdminUser, ClassRow, ImportCommitResult, ImportPreview, MessageResponse } from "@/lib/types";

export function errorText(error: unknown) {
  if (error instanceof ApiError && typeof error.body === "object" && error.body !== null && "detail" in error.body) {
    const detail = (error.body as { detail: unknown }).detail;
    if (typeof detail === "string") return detail;
    return "Data belum lengkap atau formatnya tidak sesuai.";
  }
  return "Terjadi kendala. Silakan coba lagi.";
}

const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export function useClasses(enabled = true) {
  return useQuery({ queryKey: ["admin-classes"], queryFn: () => apiGet<ClassRow[]>("/admin/classes"), retry: false, enabled });
}

export type AccountCard = { display_name: string; username: string; password: string; class_name: string | null; role: "student" | "teacher" };

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));

export function printAccountCards(cards: AccountCard[]) {
  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) { toast.error("Izinkan pop-up untuk mencetak kartu akun"); return; }
  const loginUrl = `${window.location.origin}/`;
  const items = cards.map((c) => `<div class="card"><div class="brand">HildanDeswari.School</div><div class="sub">KKA · Kelas X TKJ · Kartu Akun ${c.role === "teacher" ? "Guru" : "Siswa"}</div>
    <div class="name">${esc(c.display_name)}</div><div class="cls">${esc(c.class_name ?? "Guru")}</div>
    <table><tr><td>Username</td><td><b>${esc(c.username)}</b></td></tr><tr><td>Password awal</td><td><b>${esc(c.password)}</b></td></tr></table>
    <div class="foot">Masuk di ${esc(loginUrl)} lalu segera ganti password lewat menu "Ganti password".</div></div>`).join("");
  win.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Kartu Akun</title><style>
    *{box-sizing:border-box}body{font-family:system-ui,sans-serif;margin:16px;color:#0f172a}
    .grid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
    .card{border:1.5px dashed #94a3b8;border-radius:14px;padding:14px 16px;break-inside:avoid;page-break-inside:avoid}
    .brand{font-weight:800;font-size:15px}.sub{font-size:11px;color:#475569;margin-bottom:10px}
    .name{font-weight:800;font-size:16px}.cls{font-size:12px;color:#1d4ed8;font-weight:700;margin-bottom:8px}
    table{width:100%;font-size:13px;border-collapse:collapse}td{padding:4px 0;border-top:1px solid #e2e8f0}td:first-child{color:#475569;width:45%}
    .foot{margin-top:8px;font-size:10.5px;color:#64748b}
    @media print{body{margin:8mm}}</style></head><body><div class="grid">${items}</div>
    <script>window.onload=function(){window.print()}<\/script></body></html>`);
  win.document.close();
}

export function PageHeader({ title, copy, children, pill = "Super Admin", pillClass = "bg-purple-100 text-purple-800" }: { title: string; copy: string; children?: React.ReactNode; pill?: string; pillClass?: string }) {
  return (
    <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 data-testid="page-title" className="text-3xl font-extrabold tracking-tight">{title}</h1>
        <p data-testid="page-copy" className="mt-1.5 text-sm text-slate-600">{copy}</p>
      </div>
      {children ?? <span data-testid="role-pill" className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${pillClass}`}>{pill}</span>}
    </header>
  );
}

export function Note({ children }: { children: React.ReactNode }) {
  return <p data-testid="page-note" className="mt-5 text-xs text-slate-500">{children}</p>;
}

/* ---------------- Dasbor ---------------- */
export function AdminDashboard() {
  const { data, isError } = useQuery({ queryKey: ["admin-overview"], queryFn: () => apiGet<AdminOverview>("/admin/overview"), retry: false });
  const o = data && !isError ? data : { total_students: 0, total_teachers: 0, total_classes: 0, active_materials: 0, classes: [] };
  const stats = [
    { label: "Jumlah kelas", value: o.total_classes },
    { label: "Akun guru", value: o.total_teachers },
    ...o.classes.slice(0, 2).map((c) => ({ label: `Siswa ${c.name}`, value: c.student_count })),
    { label: "Total siswa", value: o.total_students },
  ];
  const actions = [
    { to: "/app/classes", title: "Kelola kelas", copy: "Tambah kelas baru atau hapus kelas yang tidak dipakai.", style: "border-blue-600 bg-white" },
    { to: "/app/import?role=student", title: "Impor siswa dari Excel", copy: "Unggah satu berkas, ratusan akun langsung jadi.", style: "border-blue-600 bg-blue-600 text-white" },
    { to: "/app/import?role=teacher", title: "Impor guru dari Excel", copy: "Daftarkan guru pengampu KKA sekaligus.", style: "border-slate-200 bg-white" },
    { to: "/app/users?add=1", title: "Tambah akun satuan", copy: "Untuk siswa pindahan atau guru pengganti.", style: "border-slate-200 bg-white" },
  ];
  return (
    <>
      <PageHeader title="Dasbor Super Admin" copy="Daftarkan akun guru dan siswa, kelola daftar kelas, lalu pantau tiap kelas." />
      <section data-testid="admin-stats" className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {stats.map((s) => (
          <div data-testid={`admin-stat-${slug(s.label)}`} key={s.label} className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-sm font-semibold text-slate-600">{s.label}</p>
            <p className="mt-2 text-3xl font-extrabold">{s.value}</p>
          </div>
        ))}
      </section>
      <section data-testid="admin-actions" className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map((a) => (
          <Link data-testid={`admin-action-${slug(a.title)}`} key={a.title} to={a.to} className={`rounded-2xl border p-5 transition-transform hover:-translate-y-0.5 ${a.style}`}>
            <p className="font-extrabold">{a.title}</p>
            <p className={`mt-1 text-sm ${a.style.includes("text-white") ? "text-blue-100" : "text-slate-600"}`}>{a.copy}</p>
          </Link>
        ))}
      </section>
      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-extrabold">Kelas</h2>
          <Link data-testid="admin-manage-classes-link" to="/app/classes" className="text-sm font-bold text-blue-700">Kelola kelas</Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {o.classes.map((c) => (
            <div data-testid={`admin-class-card-${slug(c.name)}`} key={c.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between"><p className="text-lg font-extrabold">{c.name}</p><p className="text-sm text-slate-600">{c.student_count} siswa</p></div>
              <div className="mt-4 flex justify-between text-sm text-slate-600"><span>Rata-rata progres baca</span><span>{c.average_progress}%</span></div>
              <div className="mt-2 h-2 rounded-full bg-slate-200"><div className="h-2 rounded-full bg-blue-600 transition-[width] duration-700" style={{ width: `${c.average_progress}%` }} /></div>
              <Link data-testid={`admin-class-view-${slug(c.name)}`} to={`/app/users?class=${encodeURIComponent(c.name)}`} className="mt-4 inline-block text-sm font-bold text-blue-700">Lihat kelas</Link>
            </div>
          ))}
          {o.classes.length === 0 && <div data-testid="admin-class-empty" className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Belum ada kelas. Tambahkan di menu Kelola Kelas.</div>}
        </div>
      </section>
      <Note>Kartu kelas mengikuti daftar pada menu Kelola Kelas.</Note>
    </>
  );
}

/* ---------------- Kelola Kelas ---------------- */
export function AdminClasses() {
  const qc = useQueryClient();
  const { data = [] } = useClasses();
  const [name, setName] = useState("");
  const [year, setYear] = useState("");
  const [blocked, setBlocked] = useState<string | null>(null);
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["admin-classes"] }); void qc.invalidateQueries({ queryKey: ["admin-overview"] }); };
  const create = useMutation({
    mutationFn: () => apiPost<ClassRow>("/admin/classes", { name, academic_year: year }),
    onSuccess: () => { setName(""); setYear(""); refresh(); toast.success("Kelas disimpan"); },
    onError: (e) => toast.error(errorText(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiDelete<MessageResponse>(`/admin/classes/${id}`),
    onSuccess: () => { setBlocked(null); refresh(); toast.success("Kelas dihapus"); },
    onError: (e) => setBlocked(errorText(e)),
  });
  return (
    <>
      <PageHeader title="Kelola Kelas" copy="Tambah kelas baru atau hapus kelas yang tidak dipakai. Menu kelas pada super admin dan guru mengikuti daftar ini." />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
        <div data-testid="class-table-card" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <p className="px-5 py-4 font-extrabold">Daftar kelas</p>
          <div className="overflow-x-auto">
            <table data-testid="class-table" className="w-full min-w-[520px] text-left text-sm">
              <thead className="border-y border-slate-200 bg-slate-50 text-slate-700"><tr><th className="px-5 py-3">Kelas</th><th className="px-5 py-3">Tahun ajaran</th><th className="px-5 py-3">Jumlah siswa</th><th className="px-5 py-3">Aksi</th></tr></thead>
              <tbody>
                {data.map((c) => (
                  <tr data-testid={`class-row-${slug(c.name)}`} key={c.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-5 py-3.5 font-bold">{c.name}</td>
                    <td className="px-5 py-3.5 text-slate-600">{c.academic_year}</td>
                    <td className="px-5 py-3.5 text-slate-600">{c.student_count} siswa</td>
                    <td className="px-5 py-3.5">
                      <Link data-testid={`class-monitor-${slug(c.name)}`} to={`/app/users?class=${encodeURIComponent(c.name)}`} className="mr-4 font-bold text-blue-700">Pantau</Link>
                      <button data-testid={`class-delete-${slug(c.name)}`} onClick={() => { if (window.confirm(`Hapus kelas ${c.name}?`)) remove.mutate(c.id); }} className="font-bold text-red-700">Hapus kelas</button>
                    </td>
                  </tr>
                ))}
                {data.length === 0 && <tr><td data-testid="class-empty" colSpan={4} className="px-5 py-8 text-center text-slate-500">Belum ada kelas.</td></tr>}
              </tbody>
            </table>
          </div>
          {blocked && <div data-testid="class-delete-blocked" className="flex items-start justify-between gap-3 border-t border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900"><span>{blocked}</span><button data-testid="class-delete-blocked-close" onClick={() => setBlocked(null)}><X size={16} /></button></div>}
        </div>
        <div data-testid="class-create-card" className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="font-extrabold">Tambah kelas baru</p>
          <label className="mt-4 block text-sm font-bold">Nama kelas</label>
          <Input data-testid="class-name-input" className="mt-1.5 h-11 rounded-xl" placeholder="Nama kelas" value={name} onChange={(e) => setName(e.target.value)} />
          <label className="mt-4 block text-sm font-bold">Tahun ajaran</label>
          <Input data-testid="class-year-input" className="mt-1.5 h-11 rounded-xl" placeholder="Contoh: 2026/2027" value={year} onChange={(e) => setYear(e.target.value)} />
          <Button data-testid="class-save-button" disabled={name.trim().length < 2 || year.trim().length < 4 || create.isPending} onClick={() => create.mutate()} className="mt-4 h-11 w-full rounded-xl bg-blue-600 font-bold">Simpan kelas</Button>
          <p className="mt-4 text-sm text-slate-600">Setelah disimpan, kelas muncul otomatis di menu samping super admin dan guru, dan dapat dipakai pada impor siswa dari Excel.</p>
        </div>
      </div>
    </>
  );
}

/* ---------------- Kelola Pengguna ---------------- */
function Modal({ title, onClose, children, testId }: { title: string; onClose: () => void; children: React.ReactNode; testId: string }) {
  return (
    <div data-testid={testId} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-5" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="w-full max-w-md animate-rise rounded-3xl bg-white p-7 shadow-2xl">
        <div className="mb-5 flex items-start justify-between"><h2 className="text-xl font-extrabold">{title}</h2><button data-testid={`${testId}-close`} onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}

export function AdminUsers({ initialClass, openAdd }: { initialClass: string | null; openAdd: boolean }) {
  const qc = useQueryClient();
  const { data: users = [] } = useQuery({ queryKey: ["admin-users"], queryFn: () => apiGet<AdminUser[]>("/admin/users"), retry: false });
  const { data: classes = [] } = useClasses();
  const [tab, setTab] = useState<"student" | "teacher">("student");
  const [klass, setKlass] = useState<string>(initialClass ?? "Semua");
  const [addOpen, setAddOpen] = useState(openAdd);
  const [resetUser, setResetUser] = useState<AdminUser | null>(null);
  const [newPass, setNewPass] = useState("");
  const [form, setForm] = useState({ display_name: "", username: "", password: "", role: "student" as "student" | "teacher", class_name: "" });
  const refresh = () => ["admin-users", "admin-overview", "admin-classes"].forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));
  const students = users.filter((u) => u.role === "student");
  const teachers = users.filter((u) => u.role === "teacher");
  const rows = (tab === "student" ? students : teachers).filter((u) => tab === "teacher" || klass === "Semua" || u.class_name === klass);

  const create = useMutation({
    mutationFn: () => apiPost<AdminUser>("/admin/users", { ...form, class_name: form.role === "student" ? form.class_name || classes[0]?.name : null }),
    onSuccess: (u) => {
      const card: AccountCard = { display_name: u.display_name, username: u.username, password: form.password, class_name: u.class_name, role: form.role };
      refresh(); setAddOpen(false); setForm({ display_name: "", username: "", password: "", role: "student", class_name: "" });
      toast.success("Akun berhasil dibuat", { action: { label: "Cetak kartu", onClick: () => printAccountCards([card]) }, duration: 10000 });
    },
  });
  const reset = useMutation({
    mutationFn: () => apiPost<MessageResponse>(`/admin/users/${resetUser?.id}/reset-password`, { new_password: newPass }),
    onSuccess: () => { setResetUser(null); setNewPass(""); toast.success("Password berhasil diatur ulang"); },
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiDelete<MessageResponse>(`/admin/users/${id}`),
    onSuccess: () => { refresh(); toast.success("Akun dihapus"); },
    onError: (e) => toast.error(errorText(e)),
  });
  const pill = (active: boolean) => `h-10 rounded-full border px-4 text-sm font-bold transition-colors ${active ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"}`;

  return (
    <>
      <PageHeader title="Kelola Pengguna" copy="Guru dan siswa tidak mendaftar sendiri: akun dibuat di halaman ini.">
        <div className="flex flex-wrap gap-2">
          <a data-testid="users-template-button" href={`/api/admin/import/template?role=${tab}`} className="flex h-11 items-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold hover:bg-slate-50">Unduh templat Excel</a>
          <Link data-testid="users-import-button" to={`/app/import?role=${tab}`} className="flex h-11 items-center rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700">Impor dari Excel</Link>
          <button data-testid="users-add-button" onClick={() => { setForm({ ...form, role: tab }); setAddOpen(true); }} className="h-11 rounded-xl border border-blue-600 bg-blue-50 px-4 text-sm font-bold text-blue-700 hover:bg-blue-100">Tambah satuan</button>
        </div>
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button data-testid="users-tab-student" className={pill(tab === "student")} onClick={() => setTab("student")}>Siswa ({students.length})</button>
          <button data-testid="users-tab-teacher" className={pill(tab === "teacher")} onClick={() => setTab("teacher")}>Guru ({teachers.length})</button>
        </div>
        {tab === "student" && (
          <div data-testid="users-class-filter" className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-slate-600">Kelas</span>
            {["Semua", ...classes.map((c) => c.name)].map((k) => <button data-testid={`users-filter-${slug(k)}`} key={k} className={pill(klass === k)} onClick={() => setKlass(k)}>{k}</button>)}
          </div>
        )}
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table data-testid="users-table" className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-700"><tr><th className="px-5 py-3.5">Nama</th><th className="px-5 py-3.5">Username</th><th className="px-5 py-3.5">{tab === "student" ? "Kelas" : "Peran"}</th><th className="px-5 py-3.5">Aksi</th></tr></thead>
            <tbody>
              {rows.map((u) => (
                <tr data-testid={`user-row-${u.username}`} key={u.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-5 py-3 font-bold">{u.display_name}</td>
                  <td className="px-5 py-3 text-slate-600">{u.username}</td>
                  <td className="px-5 py-3"><span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-800">{u.class_name ?? "Guru"}</span></td>
                  <td className="px-5 py-3">
                    <button data-testid={`user-reset-${u.username}`} onClick={() => setResetUser(u)} className="mr-4 font-bold text-blue-700">Atur ulang password</button>
                    <button data-testid={`user-delete-${u.username}`} onClick={() => { if (window.confirm(`Hapus akun ${u.display_name}?`)) remove.mutate(u.id); }} className="font-bold text-red-700">Hapus</button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td data-testid="users-empty" colSpan={4} className="px-5 py-10 text-center text-slate-500">Belum ada akun pada filter ini.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {addOpen && (
        <Modal testId="add-user-modal" title="Tambah akun satuan" onClose={() => setAddOpen(false)}>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {(["student", "teacher"] as const).map((r) => <button data-testid={`add-user-role-${r}`} key={r} onClick={() => setForm({ ...form, role: r })} className={`h-10 rounded-xl border text-sm font-bold ${form.role === r ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-600"}`}>{r === "student" ? "Siswa" : "Guru"}</button>)}
            </div>
            <Input data-testid="add-user-name" placeholder="Nama lengkap" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />
            <Input data-testid="add-user-username" placeholder="Username (huruf kecil, angka, _)" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
            <Input data-testid="add-user-password" type="password" placeholder="Password awal (min. 6 karakter)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            {form.role === "student" && (
              <select data-testid="add-user-class" value={form.class_name || classes[0]?.name || ""} onChange={(e) => setForm({ ...form, class_name: e.target.value })} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
                {classes.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            )}
            {create.isError && <p data-testid="add-user-error" className="text-sm font-semibold text-red-600">{errorText(create.error)}</p>}
            <Button data-testid="add-user-submit" disabled={!form.display_name || form.username.length < 3 || form.password.length < 6 || create.isPending} onClick={() => create.mutate()} className="h-11 w-full rounded-xl bg-blue-600 font-bold">Buat akun</Button>
          </div>
        </Modal>
      )}
      {resetUser && (
        <Modal testId="reset-password-modal" title={`Atur ulang password`} onClose={() => setResetUser(null)}>
          <p className="mb-3 text-sm text-slate-600">Akun: <b>{resetUser.display_name}</b> (@{resetUser.username})</p>
          <Input data-testid="reset-password-input" type="password" placeholder="Password baru (min. 6 karakter)" value={newPass} onChange={(e) => setNewPass(e.target.value)} />
          {reset.isError && <p data-testid="reset-password-error" className="mt-2 text-sm font-semibold text-red-600">{errorText(reset.error)}</p>}
          <Button data-testid="reset-password-submit" disabled={newPass.length < 6 || reset.isPending} onClick={() => reset.mutate()} className="mt-4 h-11 w-full rounded-xl bg-blue-600 font-bold">Simpan password baru</Button>
        </Modal>
      )}
    </>
  );
}

/* ---------------- Impor Excel ---------------- */
export function AdminImport({ initialRole }: { initialRole: "student" | "teacher" }) {
  const qc = useQueryClient();
  const [role, setRole] = useState<"student" | "teacher">(initialRole);
  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [created, setCreated] = useState<AccountCard[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const columns = role === "student" ? ["nama", "username", "password_awal", "kelas"] : ["nama", "username", "password_awal"];

  const upload = useMutation({
    mutationFn: (file: File) => { const fd = new FormData(); fd.append("role", role); fd.append("file", file); return apiUpload<ImportPreview>("/admin/import/preview", fd); },
    onSuccess: (p) => setPreview(p),
    onError: (e) => { setPreview(null); toast.error(errorText(e)); },
  });
  const commit = useMutation({
    mutationFn: () => apiPost<ImportCommitResult>("/admin/import/commit", { role, rows: preview?.rows ?? [] }),
    onSuccess: (r) => {
      ["admin-users", "admin-overview", "admin-classes"].forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));
      toast.success(`${r.created} akun berhasil dibuat${r.skipped ? `, ${r.skipped} dilewati` : ""}`);
      const made = new Set(r.usernames);
      setCreated((preview?.rows ?? []).filter((row) => made.has(row.username)).map((row) => ({ display_name: row.display_name, username: row.username, password: row.password, class_name: row.class_name, role })));
      setPreview(null); setFileName(null);
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const pickRole = (r: "student" | "teacher") => { setRole(r); setPreview(null); setFileName(null); setCreated([]); };
  const sorted = useMemo(() => preview ? [...preview.rows].sort((a, b) => Number(a.valid) - Number(b.valid) || a.row - b.row) : [], [preview]);
  const Step = ({ n, title }: { n: number; title: string }) => <div className="mb-4 flex items-center gap-2.5"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-xs font-extrabold text-white">{n}</span><p className="font-extrabold">{title}</p></div>;

  return (
    <>
      <PageHeader title="Impor Akun dari Excel" copy="Tidak perlu memasukkan nama satu per satu: unggah satu berkas .xlsx." />
      <div className="grid gap-4 lg:grid-cols-3">
        <div data-testid="import-step-role" className="rounded-2xl border border-slate-200 bg-white p-5">
          <Step n={1} title="Pilih jenis akun" />
          <div className="grid grid-cols-2 gap-2">
            {(["student", "teacher"] as const).map((r) => <button data-testid={`import-role-${r}`} key={r} onClick={() => pickRole(r)} className={`h-11 rounded-xl border text-sm font-bold ${role === r ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-700"}`}>{r === "student" ? "Siswa" : "Guru"}</button>)}
          </div>
          <p className="mt-4 text-sm text-slate-600">{role === "student" ? "Untuk siswa, kolom kelas wajib sama dengan nama kelas yang terdaftar di menu Kelola Kelas." : "Akun guru tidak memerlukan kolom kelas."}</p>
        </div>
        <div data-testid="import-step-template" className="rounded-2xl border border-slate-200 bg-white p-5">
          <Step n={2} title="Unduh templat" />
          <p className="text-sm text-slate-600">Isi templat dengan kolom berikut, lalu simpan sebagai .xlsx.</p>
          <div className="mt-3 flex flex-wrap gap-2">{columns.map((c) => <span key={c} className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold">{c}</span>)}</div>
          <a data-testid="import-template-download" href={`/api/admin/import/template?role=${role}`} className="mt-4 flex h-11 items-center justify-center rounded-xl border border-slate-300 text-sm font-bold hover:bg-slate-50">Unduh templat_{role === "student" ? "siswa" : "guru"}.xlsx</a>
        </div>
        <div data-testid="import-step-upload" className="rounded-2xl border border-slate-200 bg-white p-5">
          <Step n={3} title="Unggah berkas" />
          <button data-testid="import-dropzone" onClick={() => inputRef.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) { setFileName(f.name); upload.mutate(f); } }} className="flex h-[118px] w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-sm hover:border-blue-400 hover:bg-blue-50/40">
            <Upload size={20} className="text-slate-600" />
            <span className="mt-2 font-bold">{fileName ?? "Klik atau seret berkas .xlsx"}</span>
            <span className="text-xs text-slate-500">{upload.isPending ? "Membaca berkas..." : preview ? `${preview.rows.length} baris terbaca` : "Maksimal 1000 baris"}</span>
          </button>
          <input data-testid="import-file-input" ref={inputRef} type="file" accept=".xlsx" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFileName(f.name); upload.mutate(f); } e.target.value = ""; }} />
        </div>
      </div>
      <div data-testid="import-step-preview" className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <Step n={4} title="Pratinjau dan periksa" />
          {preview && <div className="flex gap-2"><span data-testid="import-valid-count" className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">{preview.valid_count} valid</span><span data-testid="import-invalid-count" className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">{preview.invalid_count} perlu diperbaiki</span></div>}
        </div>
        {preview ? (
          <>
            <div className="max-h-[420px] overflow-auto">
              <table data-testid="import-preview-table" className="w-full min-w-[640px] text-left text-sm">
                <thead className="sticky top-0 border-y border-slate-200 bg-slate-50 text-slate-700"><tr><th className="px-5 py-3">Baris</th><th className="px-5 py-3">Nama</th><th className="px-5 py-3">Username</th>{role === "student" && <th className="px-5 py-3">Kelas</th>}<th className="px-5 py-3">Status</th></tr></thead>
                <tbody>
                  {sorted.map((r) => (
                    <tr data-testid={`import-row-${r.row}`} key={r.row} className={`border-b border-slate-100 ${r.valid ? "" : "bg-red-50"}`}>
                      <td className="px-5 py-3">{r.row}</td><td className="px-5 py-3 font-bold">{r.display_name || "-"}</td><td className="px-5 py-3 text-slate-600">{r.username || "-"}</td>
                      {role === "student" && <td className="px-5 py-3 text-slate-600">{r.class_name ?? "-"}</td>}
                      <td className={`px-5 py-3 font-bold ${r.valid ? "text-emerald-700" : "text-red-700"}`}>{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-5">
              <p className="text-sm text-slate-600">Baris yang tidak valid dilewati. Perbaiki di Excel (atau tambahkan kelasnya di Kelola Kelas) lalu unggah ulang.</p>
              <div className="flex gap-2">
                <Button data-testid="import-cancel-button" variant="outline" onClick={() => { setPreview(null); setFileName(null); }} className="h-11 rounded-xl">Batal</Button>
                <Button data-testid="import-commit-button" disabled={!preview.valid_count || commit.isPending} onClick={() => commit.mutate()} className="h-11 rounded-xl bg-blue-600 font-bold">{commit.isPending ? "Mengimpor..." : `Impor ${preview.valid_count} akun`}</Button>
              </div>
            </div>
          </>
        ) : <p data-testid="import-preview-empty" className="px-5 pb-6 text-sm text-slate-500">Unggah berkas untuk melihat pratinjau dan hasil pemeriksaan tiap baris.</p>}
      </div>
      {created.length > 0 && (
        <div data-testid="import-cards-banner" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div><p className="font-extrabold text-emerald-900">{created.length} akun baru siap dibagikan</p><p className="text-sm text-emerald-800">Cetak kartu berisi username dan password awal. Data password hanya tersedia di halaman ini, jadi cetak sebelum meninggalkan halaman.</p></div>
          <Button data-testid="import-print-cards-button" onClick={() => printAccountCards(created)} className="h-11 rounded-xl bg-emerald-700 font-bold hover:bg-emerald-800">Cetak kartu akun</Button>
        </div>
      )}
    </>
  );
}
