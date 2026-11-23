import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { BarChart3, BookText, GraduationCap, LayoutDashboard, Menu, MessageCircle, SquarePlus, Upload, Users, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiGet, apiPost } from "@/lib/api";
import type { MessageResponse, User } from "@/lib/types";
import { AdminClasses, AdminDashboard, AdminImport, AdminUsers, errorText, useClasses } from "@/pages/AdminPages";
import { StudentChat, StudentHistory, StudentHome, StudentMaterials } from "@/pages/StudentPages";
import { TeacherClass, TeacherHome, TeacherMaterials, TeacherRecap, useTeacherClasses } from "@/pages/TeacherPages";

type NavItem = { href: string; label: string; icon: typeof LayoutDashboard; testId: string; match: (path: string, search: URLSearchParams) => boolean };
type NavGroup = { title?: string; items: NavItem[] };
const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const exact = (p: string) => (path: string) => path === p;
const starts = (p: string) => (path: string) => path.startsWith(p);

function useMe() {
  return useQuery({ queryKey: ["me"], queryFn: () => apiGet<User>("/auth/me"), retry: false, staleTime: 60_000 });
}

function classItems(names: string[], base: string, param: string): NavItem[] {
  return names.map((name) => ({
    href: `${base}?${param}=${encodeURIComponent(name)}`, label: `Kelas ${name}`, icon: GraduationCap, testId: `sidebar-class-${slug(name)}`,
    match: (path, search) => path.startsWith(base) && search.get(param) === name,
  }));
}

function PageShell({ user, children }: { user: User; children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const search = new URLSearchParams(location.search);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const adminClasses = useClasses(user.role === "superadmin");
  const teacherClasses = useTeacherClasses(user.role === "teacher");
  const logout = useMutation({ mutationFn: () => apiPost<MessageResponse>("/auth/logout"), onSettled: () => { queryClient.clear(); navigate("/"); } });

  let groups: NavGroup[];
  if (user.role === "student") {
    groups = [{ items: [
      { href: "/app", label: "Dasbor Belajar", icon: LayoutDashboard, testId: "sidebar-nav-dasbor", match: exact("/app") },
      { href: "/app/materials", label: "Materi", icon: BookText, testId: "sidebar-nav-materi", match: starts("/app/materials") },
      { href: "/app/chat", label: "Asisten AI", icon: MessageCircle, testId: "sidebar-nav-asisten", match: starts("/app/chat") },
      { href: "/app/history", label: "Riwayat Nilai", icon: BarChart3, testId: "sidebar-nav-riwayat", match: starts("/app/history") },
    ] }];
  } else if (user.role === "teacher") {
    groups = [
      { items: [{ href: "/app", label: "Dasbor", icon: LayoutDashboard, testId: "sidebar-nav-dasbor-guru", match: exact("/app") }] },
      { title: "Kelas", items: classItems((teacherClasses.data ?? []).map((c) => c.name), "/app/class", "name") },
      { title: "Pembelajaran", items: [
        { href: "/app/materials", label: "Kelola Materi", icon: BookText, testId: "sidebar-nav-kelola-materi", match: starts("/app/materials") },
        { href: "/app/recap", label: "Rekap Nilai", icon: BarChart3, testId: "sidebar-nav-rekap", match: starts("/app/recap") },
        { href: "/app/chat", label: "Coba Asisten AI", icon: MessageCircle, testId: "sidebar-nav-asisten-guru", match: starts("/app/chat") },
      ] },
    ];
  } else {
    groups = [
      { items: [
        { href: "/app", label: "Dasbor", icon: LayoutDashboard, testId: "sidebar-nav-dasbor-admin", match: exact("/app") },
        { href: "/app/users", label: "Kelola Pengguna", icon: Users, testId: "sidebar-nav-pengguna", match: (p, s) => p.startsWith("/app/users") && !s.get("class") },
        { href: "/app/classes", label: "Kelola Kelas", icon: SquarePlus, testId: "sidebar-nav-kelas", match: starts("/app/classes") },
        { href: "/app/import", label: "Impor dari Excel", icon: Upload, testId: "sidebar-nav-impor", match: starts("/app/import") },
      ] },
      { title: "Pantau kelas", items: classItems((adminClasses.data ?? []).map((c) => c.name), "/app/users", "class") },
    ];
  }
  const subtitle = user.role === "student" ? (user.class_name ?? "Siswa") : user.username;

  return (
    <div data-testid="workspace-shell" className="min-h-svh bg-[#f8fafc] text-[#0f172a] lg:flex">
      {mobileOpen && <button data-testid="sidebar-mobile-backdrop" aria-label="Tutup menu" className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden" onClick={() => setMobileOpen(false)} />}
      <aside data-testid="app-sidebar" className={`fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col bg-[#0f172a] px-5 py-7 text-slate-300 transition-transform duration-300 lg:sticky lg:top-0 lg:h-svh lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-start justify-between px-2">
          <div><p data-testid="sidebar-brand-name" className="text-lg font-extrabold text-white">HildanDeswari.School</p><p className="text-[13px] text-slate-400">KKA · Kelas X TKJ</p></div>
          <button data-testid="sidebar-mobile-close" className="text-slate-400 lg:hidden" onClick={() => setMobileOpen(false)}><X size={18} /></button>
        </div>
        <nav data-testid="sidebar-navigation" className="mt-7 flex-1 space-y-6 overflow-y-auto">
          {groups.filter((g) => g.items.length).map((g, gi) => (
            <div key={g.title ?? gi}>
              {g.title && <p className="mb-2 px-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">{g.title}</p>}
              <div className="space-y-1">
                {g.items.map((item) => {
                  const Icon = item.icon; const active = item.match(location.pathname, search);
                  return <Link data-testid={item.testId} key={item.href} to={item.href} onClick={() => setMobileOpen(false)} className={`flex h-[46px] items-center gap-3 rounded-xl px-3.5 text-sm transition-colors ${active ? "bg-slate-800 font-bold text-blue-300" : "font-semibold text-slate-300 hover:bg-slate-800/60 hover:text-white"}`}><Icon size={19} />{item.label}</Link>;
                })}
              </div>
            </div>
          ))}
        </nav>
        <div data-testid="sidebar-profile" className="mt-4 space-y-3 px-2">
          <div><p data-testid="sidebar-profile-name" className="text-sm font-bold text-white">{user.display_name}</p><p data-testid="sidebar-profile-role" className="text-xs text-slate-400">{subtitle}</p></div>
          <button data-testid="change-password-button" className="block text-sm font-semibold text-slate-300 hover:text-blue-300" onClick={() => setPasswordOpen(true)}>Ganti password</button>
          <button data-testid="sidebar-logout-button" className="block text-sm font-semibold text-white hover:text-red-300" onClick={() => logout.mutate()}>Keluar</button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header data-testid="workspace-header" className="sticky top-0 z-20 flex items-center border-b border-slate-200 bg-[#f8fafc]/90 px-5 py-3 backdrop-blur-xl lg:hidden">
          <button data-testid="sidebar-mobile-open" className="rounded-lg p-2 text-slate-600" onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
          <p className="ml-2 text-sm font-extrabold">HildanDeswari.School</p>
        </header>
        <main data-testid="workspace-content" className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 lg:px-12 lg:py-10">{children}</main>
      </div>
      {passwordOpen && <PasswordModal onClose={() => setPasswordOpen(false)} />}
    </div>
  );
}

function PasswordModal({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState(""); const [next, setNext] = useState(""); const [confirm, setConfirm] = useState("");
  const mutation = useMutation({ mutationFn: () => apiPost<MessageResponse>("/auth/change-password", { current_password: current, new_password: next }), onSuccess: () => { toast.success("Password berhasil diubah"); onClose(); } });
  return (
    <div data-testid="password-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-5">
      <div className="w-full max-w-md animate-rise rounded-3xl bg-white p-7 shadow-2xl">
        <div className="flex items-start justify-between"><div><h2 data-testid="password-modal-title" className="text-xl font-extrabold">Ganti password</h2><p className="mt-1.5 text-sm text-slate-500">Gunakan password baru minimal 6 karakter.</p></div><button data-testid="password-modal-close" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div>
        <div className="mt-6 space-y-3">
          <Input data-testid="password-current-input" type="password" placeholder="Password saat ini" value={current} onChange={(e) => setCurrent(e.target.value)} />
          <Input data-testid="password-new-input" type="password" placeholder="Password baru" value={next} onChange={(e) => setNext(e.target.value)} />
          <Input data-testid="password-confirm-input" type="password" placeholder="Ulangi password baru" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          {confirm && next !== confirm && <p data-testid="password-mismatch" className="text-sm text-amber-700">Password baru belum sama.</p>}
          {mutation.isError && <p data-testid="password-error" className="text-sm font-semibold text-red-600">{errorText(mutation.error)}</p>}
          <Button data-testid="password-submit-button" disabled={!current || next.length < 6 || next !== confirm || mutation.isPending} onClick={() => mutation.mutate()} className="h-11 w-full rounded-xl bg-blue-600 font-bold">{mutation.isPending ? "Menyimpan..." : "Simpan password"}</Button>
        </div>
      </div>
    </div>
  );
}

function adminPage(path: string, params: URLSearchParams, search: string) {
  if (path.startsWith("/app/users")) return <AdminUsers key={search} initialClass={params.get("class")} openAdd={params.get("add") === "1"} />;
  if (path.startsWith("/app/classes")) return <AdminClasses />;
  if (path.startsWith("/app/import")) return <AdminImport key={search} initialRole={params.get("role") === "teacher" ? "teacher" : "student"} />;
  return <AdminDashboard />;
}

function teacherPage(path: string, params: URLSearchParams, search: string) {
  if (path.startsWith("/app/class")) return <TeacherClass key={search} name={params.get("name") ?? ""} />;
  if (path.startsWith("/app/materials")) return <TeacherMaterials />;
  if (path.startsWith("/app/recap")) return <TeacherRecap key={search} initialClass={params.get("class")} />;
  if (path.startsWith("/app/chat")) return <StudentChat />;
  return <TeacherHome />;
}

function studentPage(path: string, user: User) {
  if (path.startsWith("/app/materials")) return <StudentMaterials />;
  if (path.startsWith("/app/chat")) return <StudentChat />;
  if (path.startsWith("/app/history")) return <StudentHistory />;
  return <StudentHome user={user} />;
}

export default function Workspace() {
  const meQuery = useMe();
  const location = useLocation();
  if (meQuery.isPending) return <div data-testid="workspace-loading" className="flex min-h-svh items-center justify-center bg-[#f8fafc] text-sm font-semibold text-slate-500">Menyiapkan ruang belajar...</div>;
  if (meQuery.isError || !meQuery.data) return <Navigate to="/" replace />;
  const user = meQuery.data;
  const params = new URLSearchParams(location.search);
  const pages: Record<User["role"], () => React.ReactNode> = {
    superadmin: () => adminPage(location.pathname, params, location.search),
    teacher: () => teacherPage(location.pathname, params, location.search),
    student: () => studentPage(location.pathname, user),
  };
  return <PageShell user={user}>{pages[user.role]()}</PageShell>;
}
