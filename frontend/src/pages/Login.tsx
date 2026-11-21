import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ArrowRight, BrainCircuit, Check, LockKeyhole, Network, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiPost, ApiError } from "@/lib/api";
import type { Role, User } from "@/lib/types";

const roles: Array<{ id: Role; label: string; hint: string }> = [
  { id: "student", label: "Siswa", hint: "Lanjutkan materi dan latihan KKA." },
  { id: "teacher", label: "Guru", hint: "Pantau progres belajar kelas." },
  { id: "superadmin", label: "Super Admin", hint: "Kelola akun dan ruang belajar." },
];

function errorText(error: unknown) {
  if (error instanceof ApiError && typeof error.body === "object" && error.body !== null && "detail" in error.body) {
    return String((error.body as { detail: unknown }).detail);
  }
  return "Tidak dapat masuk. Periksa kembali username dan password.";
}

export default function Login() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [role, setRole] = useState<Role>("student");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const selectedRole = roles.find((item) => item.id === role) ?? roles[0];
  const loginMutation = useMutation({
    mutationFn: () => apiPost<User>("/auth/login", { username, password, role }),
    onSuccess: async (user) => {
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      toast.success(`Selamat datang, ${user.display_name}`);
      navigate("/app");
    },
  });

  return (
    <main data-testid="login-page" className="min-h-svh bg-[#f8fafc] text-[#0f172a] lg:grid lg:grid-cols-2">
      <section data-testid="login-brand-panel" className="relative flex min-h-[460px] flex-col justify-between overflow-hidden bg-[#0f172a] px-7 py-8 text-white sm:px-12 sm:py-12 lg:min-h-svh lg:px-16 lg:py-14">
        <div className="absolute -right-20 top-20 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="absolute bottom-10 left-8 h-40 w-40 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div data-testid="login-brand-mark" className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 shadow-lg shadow-blue-950/50"><Network size={20} /></div>
          <div>
            <p data-testid="login-brand-name" className="text-lg font-extrabold tracking-tight">HildanDeswari.School</p>
            <p data-testid="login-brand-subtitle" className="text-xs text-slate-400">KKA · Kelas X TKJ · SMK Rajasa Surabaya</p>
          </div>
        </div>
        <div className="relative max-w-xl py-12 lg:py-0">
          <p data-testid="login-hero-eyebrow" className="mb-5 text-xs font-bold uppercase tracking-[0.2em] text-blue-300">AI LEARNING ASSISTANT</p>
          <h1 data-testid="login-hero-title" className="max-w-xl text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">Belajar berpikir komputasional, ditemani asisten AI.</h1>
          <p data-testid="login-hero-description" className="mt-6 max-w-lg text-base leading-7 text-slate-300">Materi, latihan soal dengan feedback, progres, dan tanya jawab terarah untuk membantu siswa TKJ belajar lebih runtut.</p>
          <div data-testid="login-feature-list" className="mt-8 flex flex-wrap gap-2">
            {['Materi terstruktur', 'Latihan & feedback', 'Asisten AI berpagar', 'Pantau kelas'].map((item) => <span data-testid={`login-feature-${item.toLowerCase().replaceAll(' ', '-')}`} key={item} className="rounded-full border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-200">{item}</span>)}
          </div>
        </div>
        <p data-testid="login-admin-note" className="relative text-xs text-slate-400">Akun siswa dan guru didaftarkan oleh Super Admin sekolah.</p>
      </section>
      <section data-testid="login-form-panel" className="flex items-center justify-center px-5 py-10 sm:px-10 lg:px-16">
        <div data-testid="login-card" className="w-full max-w-md animate-rise rounded-3xl border border-slate-200 bg-white p-7 shadow-[0_18px_60px_rgba(15,23,42,0.08)] sm:p-9">
          <div className="mb-7">
            <div data-testid="login-lock-icon" className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><LockKeyhole size={19} /></div>
            <h2 data-testid="login-title" className="text-2xl font-extrabold tracking-tight">Masuk ke Akun</h2>
            <p data-testid="login-hint" className="mt-2 text-sm leading-6 text-slate-500">{selectedRole.hint}</p>
          </div>
          <div data-testid="login-role-tabs" className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-1.5">
            {roles.map((item) => <button type="button" data-testid={`login-role-${item.id}`} aria-pressed={role === item.id} key={item.id} onClick={() => { setRole(item.id); loginMutation.reset(); }} className={`rounded-xl px-2 py-2.5 text-xs font-bold transition-colors ${role === item.id ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>{item.label}</button>)}
          </div>
          <form data-testid="login-form" className="mt-7 space-y-5" onSubmit={(event) => { event.preventDefault(); loginMutation.mutate(); }}>
            <div>
              <label data-testid="login-username-label" htmlFor="username" className="mb-2 block text-sm font-bold text-slate-700">Username</label>
              <Input data-testid="login-username-input" id="username" autoComplete="username" placeholder="contoh: aisyah_putri" value={username} onChange={(event) => setUsername(event.target.value)} />
            </div>
            <div>
              <label data-testid="login-password-label" htmlFor="password" className="mb-2 block text-sm font-bold text-slate-700">Password</label>
              <Input data-testid="login-password-input" id="password" type="password" autoComplete="current-password" placeholder="Masukkan password" value={password} onChange={(event) => setPassword(event.target.value)} />
            </div>
            {loginMutation.isError && <p data-testid="login-error" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{errorText(loginMutation.error)}</p>}
            <Button data-testid="login-submit-button" type="submit" disabled={loginMutation.isPending || !username || !password} className="h-12 w-full gap-2 rounded-xl bg-blue-600 font-bold hover:bg-blue-700">{loginMutation.isPending ? "Memeriksa..." : "Masuk ke ruang belajar"}<ArrowRight size={17} /></Button>
          </form>
          <div data-testid="login-security-note" className="mt-6 flex gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-3.5 text-xs leading-5 text-slate-600"><ShieldCheck className="mt-0.5 shrink-0 text-blue-600" size={16} /><span>Akun dibuat dan diatur oleh Super Admin. Jika lupa password, hubungi pengelola sekolah.</span></div>
          <div data-testid="login-scope-note" className="mt-5 flex items-center justify-center gap-2 text-xs font-semibold text-slate-400"><BrainCircuit size={14} /> Hanya KKA · Berpikir Komputasional · TKJ</div>
        </div>
      </section>
    </main>
  );
}