import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiPost, ApiError } from "@/lib/api";
import type { Role, User } from "@/lib/types";

const roles: Array<{ id: Role; label: string; hint: string }> = [
  { id: "student", label: "Siswa", hint: "Gunakan akun yang didaftarkan sekolah, ya." },
  { id: "teacher", label: "Guru", hint: "Gunakan akun guru yang didaftarkan Super Admin." },
  { id: "superadmin", label: "Super Admin", hint: "Akses khusus pengelola sistem dan pendaftaran akun." },
];

const features = ["Materi", "Latihan & feedback", "Asisten AI", "Pantau kelas"];

function errorText(error: unknown) {
  if (error instanceof ApiError && typeof error.body === "object" && error.body !== null && "detail" in error.body) {
    const detail = (error.body as { detail: unknown }).detail;
    if (typeof detail === "string") return detail;
  }
  return "Tidak dapat masuk. Periksa kembali username dan password.";
}

export default function Login() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [role, setRole] = useState<Role>("student");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [missing, setMissing] = useState(false);
  const selected = roles.find((r) => r.id === role) ?? roles[0];
  const login = useMutation({
    mutationFn: () => apiPost<User>("/auth/login", { username, password, role }),
    onSuccess: (user) => {
      queryClient.clear();
      queryClient.setQueryData(["me"], user);
      toast.success(`Selamat datang, ${user.display_name}`);
      navigate("/app");
    },
  });

  return (
    <main data-testid="login-page" className="min-h-svh bg-[#f8fafc] text-[#0f172a] lg:grid lg:grid-cols-2">
      <section data-testid="login-brand-panel" className="flex flex-col justify-between gap-12 bg-[#0f172a] px-8 py-10 text-white sm:px-16 sm:py-16 lg:min-h-svh">
        <div>
          <p data-testid="login-brand-name" className="text-xl font-extrabold">HildanDeswari.School</p>
          <p data-testid="login-brand-subtitle" className="text-sm text-slate-300">KKA · Kelas X TKJ · SMK Rajasa Surabaya</p>
        </div>
        <div className="max-w-[520px] animate-rise">
          <p data-testid="login-hero-eyebrow" className="text-sm font-semibold tracking-[0.04em] text-blue-300">AI LEARNING ASSISTANT</p>
          <h1 data-testid="login-hero-title" className="mt-6 text-4xl font-extrabold leading-[1.15] sm:text-[44px]">Belajar Berpikir Komputasional, ditemani asisten AI.</h1>
          <p data-testid="login-hero-description" className="mt-6 text-base leading-relaxed text-slate-300">Materi, latihan soal dengan feedback, pengayaan, dan tanya jawab dengan chatbot dalam satu website.</p>
          <div data-testid="login-feature-list" className="mt-6 flex flex-wrap gap-2">
            {features.map((f) => <span data-testid={`login-feature-${f.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`} key={f} className="rounded-full bg-slate-800 px-3.5 py-2 text-[13px] text-slate-200">{f}</span>)}
          </div>
        </div>
        <p data-testid="login-admin-note" className="text-[13px] text-slate-400">Akun guru dan siswa didaftarkan oleh Super Admin.</p>
      </section>
      <section className="flex items-center justify-center px-6 py-12">
        <div data-testid="login-card" className="flex w-full max-w-[440px] flex-col gap-5 rounded-3xl border border-slate-200 bg-white p-9 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
          <div>
            <h2 data-testid="login-title" className="text-[26px] font-extrabold">Masuk ke Akun</h2>
            <p data-testid="login-hint" className="mt-1.5 text-sm text-slate-600">{selected.hint}</p>
          </div>
          <div data-testid="login-role-tabs" className="grid grid-cols-3 gap-2">
            {roles.map((r) => (
              <button type="button" data-testid={`login-role-${r.id}`} aria-pressed={role === r.id} key={r.id} onClick={() => { setRole(r.id); login.reset(); }}
                className={`h-[46px] rounded-xl border text-sm font-semibold transition-colors ${role === r.id ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}>{r.label}</button>
            ))}
          </div>
          <form data-testid="login-form" className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); if (!username.trim() || !password) { setMissing(true); return; } setMissing(false); login.mutate(); }}>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="username" className="text-sm font-semibold">Username</label>
              <Input data-testid="login-username-input" id="username" autoComplete="username" placeholder="contoh: aisyah_putri" value={username} onChange={(e) => setUsername(e.target.value)} className="h-[46px] rounded-xl border-slate-300 bg-white px-3.5 text-sm shadow-none md:text-sm" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="password" className="text-sm font-semibold">Password</label>
              <Input data-testid="login-password-input" id="password" type="password" autoComplete="current-password" placeholder="Masukkan password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-[46px] rounded-xl border-slate-300 bg-white px-3.5 text-sm shadow-none md:text-sm" />
            </div>
            {missing && <p data-testid="login-missing" className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">Isi username dan password terlebih dahulu.</p>}
            {login.isError && <p data-testid="login-error" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{errorText(login.error)}</p>}
            <Button data-testid="login-submit-button" type="submit" disabled={login.isPending} className="h-12 w-full rounded-xl bg-blue-600 text-[15px] font-bold hover:bg-blue-700 disabled:opacity-100">{login.isPending ? "Memeriksa..." : "Masuk"}</Button>
          </form>
          {role === "superadmin" && (
            <div data-testid="login-demo-account" className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-[13px] leading-relaxed text-slate-700">
              <p className="font-bold text-blue-800">Akun demo Super Admin</p>
              <p>Username: <button type="button" data-testid="login-demo-fill" onClick={() => { setUsername("admin_sekolah"); setPassword("password123"); setMissing(false); }} className="font-mono font-bold text-slate-900 underline decoration-dotted">admin_sekolah</button> · Password: <span className="font-mono font-bold text-slate-900">password123</span></p>
              <p className="mt-1 text-xs text-slate-500">Klik username untuk mengisi otomatis. Ganti password setelah masuk.</p>
            </div>
          )}
          <p data-testid="login-forgot-note" className="text-center text-[13px] text-[#556070]">Lupa password? Hubungi Super Admin sekolah untuk mengatur ulang.</p>
        </div>
      </section>
    </main>
  );
}
