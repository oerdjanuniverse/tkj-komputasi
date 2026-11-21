import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronDown, ChevronUp, GripVertical, ImagePlus, Plus, Sparkles } from "lucide-react";

import MaterialContent, { imageMarker } from "@/components/MaterialContent";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiDelete, apiGet, apiPost, apiPut, apiUpload } from "@/lib/api";
import type { Activity, AiDraftResponse, HardQuestion, ImageUploadResponse, AiQuestionsResponse, TeacherClassCard, ClassDetail, MaterialSaveInput, MessageResponse, Recap, TeacherMaterial, TeacherQuestionInput } from "@/lib/types";
import { Note, PageHeader, errorText } from "@/pages/AdminPages";

export function useTeacherClasses(enabled = true) {
  return useQuery({ queryKey: ["teacher-classes"], queryFn: () => apiGet<TeacherClassCard[]>("/teacher/classes"), retry: false, enabled });
}

const GURU_PILL = "bg-emerald-100 text-emerald-800";
const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const dash = (v: number | null | undefined) => (v === null || v === undefined ? "-" : String(v));

function timeAgo(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "baru saja";
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  return `${Math.round(hours / 24)} hari lalu`;
}

function ProgressBar({ value, testId }: { value: number; testId?: string }) {
  return <div className="h-2 rounded-full bg-slate-200"><div data-testid={testId} className="h-2 rounded-full bg-blue-600 transition-[width] duration-700" style={{ width: `${Math.min(100, value)}%` }} /></div>;
}

const statusStyle: Record<string, string> = { "Selesai": "bg-green-100 text-green-800", "Sedang belajar": "bg-blue-100 text-blue-800", "Belum mulai": "bg-slate-200 text-slate-700" };

/* ---------------- Dasbor Guru ---------------- */
export function TeacherHome() {
  const classes = useTeacherClasses();
  const activities = useQuery({ queryKey: ["teacher-activities"], queryFn: () => apiGet<Activity[]>("/teacher/activities"), retry: false, refetchInterval: 30_000 });
  const cards = classes.isError ? [] : classes.data ?? [];
  const feed = activities.isError ? [] : activities.data ?? [];
  return (
    <>
      <PageHeader title="Dasbor Guru" copy="Pilih kelas untuk memantau progres dan nilai siswa." pill="Guru" pillClass={GURU_PILL} />
      <h2 className="mb-3.5 text-lg font-extrabold">Kelas saya</h2>
      <section className="grid gap-4 md:grid-cols-2">
        {cards.map((c) => (
          <div data-testid={`teacher-class-card-${slug(c.name)}`} key={c.name} className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between"><p className="text-xl font-extrabold">{c.name}</p><span className="rounded-full bg-sky-100 px-2.5 py-1 text-xs font-bold text-sky-800">Kelas penelitian</span></div>
            <div className="mt-4 grid grid-cols-3 gap-3">
              <div><p className="text-xs font-semibold text-slate-600">Siswa</p><p data-testid={`teacher-class-students-${slug(c.name)}`} className="text-2xl font-extrabold">{c.student_count}</p></div>
              <div><p className="text-xs font-semibold text-slate-600">Percobaan kuis</p><p data-testid={`teacher-class-attempts-${slug(c.name)}`} className="text-2xl font-extrabold">{c.quiz_attempts}</p></div>
              <div><p className="text-xs font-semibold text-slate-600">Rata-rata nilai</p><p data-testid={`teacher-class-average-${slug(c.name)}`} className="text-2xl font-extrabold">{dash(c.average_score)}</p></div>
            </div>
            <div className="mb-2 mt-5 flex justify-between text-sm text-slate-600"><span>Progres baca kelas</span><span>{c.average_progress}%</span></div>
            <ProgressBar value={c.average_progress} />
            <Link data-testid={`teacher-monitor-${slug(c.name)}`} to={`/app/class?name=${encodeURIComponent(c.name)}`} className="mt-5 flex h-[46px] items-center justify-center rounded-xl bg-blue-600 text-sm font-bold text-white hover:bg-blue-700">Pantau kelas {c.name}</Link>
          </div>
        ))}
        {cards.length === 0 && <div data-testid="teacher-class-empty" className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Belum ada kelas. Super Admin dapat menambahkannya di menu Kelola Kelas.</div>}
      </section>
      <h2 className="mb-3.5 mt-8 text-lg font-extrabold">Aktivitas terbaru</h2>
      <div data-testid="teacher-activity-list" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {feed.map((a) => (
          <div data-testid={`activity-${a.id}`} key={a.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 text-sm last:border-0">
            <p><b>{a.display_name}</b> {a.class_name ? `(${a.class_name}) ` : ""}{a.text}</p>
            <span className="text-[13px] text-slate-500">{timeAgo(a.created_at)}</span>
          </div>
        ))}
        {feed.length === 0 && <p data-testid="teacher-activity-empty" className="px-5 py-8 text-center text-sm text-slate-500">Belum ada aktivitas siswa.</p>}
      </div>
    </>
  );
}

/* ---------------- Pantau Kelas ---------------- */
export function TeacherClass({ name }: { name: string }) {
  const { data, isError, isPending } = useQuery({ queryKey: ["teacher-class", name], queryFn: () => apiGet<ClassDetail>(`/teacher/class?name=${encodeURIComponent(name)}`), retry: false, enabled: !!name });
  const card = data?.card; const students = isError ? [] : data?.students ?? [];
  const stats = [
    { label: "Jumlah siswa", value: dash(card?.student_count) },
    { label: "Progres baca rata-rata", value: card ? `${card.average_progress}%` : "-" },
    { label: "Percobaan kuis", value: dash(card?.quiz_attempts) },
    { label: "Rata-rata nilai", value: dash(card?.average_score) },
  ];
  return (
    <>
      <PageHeader title={`Kelas ${name}`} copy="Pantau progres baca, percobaan kuis, dan nilai setiap siswa.">
        <Link data-testid="class-recap-link" to={`/app/recap?class=${encodeURIComponent(name)}`} className="flex h-11 items-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold hover:bg-slate-50">Lihat rekap nilai kelas ini</Link>
      </PageHeader>
      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {stats.map((s) => <div data-testid={`class-stat-${slug(s.label)}`} key={s.label} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-[13px] font-semibold text-slate-600">{s.label}</p><p className="mt-2 text-3xl font-extrabold">{s.value}</p></div>)}
      </section>
      <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table data-testid="class-student-table" className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-700"><tr><th className="px-5 py-3.5">Siswa</th><th className="px-5 py-3.5">Progres baca</th><th className="px-5 py-3.5">Percobaan kuis</th><th className="px-5 py-3.5">Nilai terbaik</th><th className="px-5 py-3.5">Status</th></tr></thead>
            <tbody>
              {students.map((s) => (
                <tr data-testid={`class-student-row-${s.username}`} key={s.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-5 py-3 font-bold">{s.display_name}</td>
                  <td className="px-5 py-3"><div className="flex items-center gap-2.5"><div className="w-[120px]"><ProgressBar value={s.progress_percent} /></div><span className="text-[13px] text-slate-600">{s.progress_percent}%</span></div></td>
                  <td className="px-5 py-3">{s.quiz_attempts}</td>
                  <td className="px-5 py-3 font-bold">{dash(s.best_score)}</td>
                  <td className="px-5 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusStyle[s.status] ?? statusStyle["Belum mulai"]}`}>{s.status}</span></td>
                </tr>
              ))}
              {!isPending && students.length === 0 && <tr><td data-testid="class-student-empty" colSpan={5} className="px-5 py-10 text-center text-slate-500">{isError ? "Kelas tidak ditemukan." : "Belum ada siswa di kelas ini."}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

/* ---------------- Kelola Materi ---------------- */
type Draft = MaterialSaveInput & { id: string | null };
const toDraft = (m: TeacherMaterial): Draft => ({ id: m.id, title: m.title, summary: m.summary, content: m.content, published: m.published, quiz_questions: m.quiz_questions.map((q) => ({ id: q.id, prompt: q.prompt, options: q.options, correct_index: q.correct_index, level: q.level, explanation: q.explanation })) });
const emptyDraft = (): Draft => ({ id: null, title: "", summary: "", content: "", quiz_questions: [], published: false });
const newQuestion = (): TeacherQuestionInput => ({ id: null, prompt: "", options: ["", "", "", ""], correct_index: 0, level: "C1", explanation: "" });

function QuestionEditor({ q, index, onChange, onRemove }: { q: TeacherQuestionInput; index: number; onChange: (q: TeacherQuestionInput) => void; onRemove: () => void }) {
  return (
    <div data-testid={`question-editor-${index}`} className="space-y-2.5 rounded-xl border border-blue-200 bg-blue-50/40 p-4">
      <Textarea data-testid={`question-prompt-${index}`} rows={2} placeholder="Tulis pertanyaan" value={q.prompt} onChange={(e) => onChange({ ...q, prompt: e.target.value })} className="bg-white" />
      {q.options.map((opt, oi) => (
        <div key={oi} className="flex items-center gap-2">
          <input data-testid={`question-correct-${index}-${oi}`} type="radio" name={`correct-${index}`} checked={q.correct_index === oi} onChange={() => onChange({ ...q, correct_index: oi })} aria-label={`Kunci jawaban ${oi + 1}`} />
          <Input data-testid={`question-option-${index}-${oi}`} placeholder={`Pilihan ${String.fromCharCode(65 + oi)}`} value={opt} onChange={(e) => onChange({ ...q, options: q.options.map((o, i) => (i === oi ? e.target.value : o)) })} className="bg-white" />
        </div>
      ))}
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm">Kategori
          <select data-testid={`question-level-${index}`} value={q.level} onChange={(e) => onChange({ ...q, level: e.target.value })} className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm">{["C1", "C2", "C3", "C4", "C5", "C6"].map((l) => <option key={l}>{l}</option>)}</select>
        </label>
        <button data-testid={`question-remove-${index}`} onClick={onRemove} className="text-sm font-bold text-red-700">Hapus soal</button>
      </div>
      <Textarea data-testid={`question-explanation-${index}`} rows={2} placeholder="Penjelasan singkat mengapa jawabannya benar (tampil ke siswa setelah mengirim kuis)" value={q.explanation} onChange={(e) => onChange({ ...q, explanation: e.target.value })} className="bg-white" />
      <p className="text-xs text-slate-500">Pilih bulatan di samping jawaban yang benar.</p>
    </div>
  );
}

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/** Phone photos are often > 2 MB: scale down to 1600px and re-encode as JPEG before upload. */
async function shrinkImage(file: File): Promise<Blob> {
  if (file.size <= MAX_IMAGE_BYTES || file.type === "image/gif") return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b ?? file), "image/jpeg", 0.85));
}

export function TeacherMaterials() {
  const qc = useQueryClient();
  const { data = [], isError } = useQuery({ queryKey: ["teacher-materials"], queryFn: () => apiGet<TeacherMaterial[]>("/teacher/materials"), retry: false });
  const materials = isError ? [] : data;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [preview, setPreview] = useState(false);
  const [orderIds, setOrderIds] = useState<string[] | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!draft && materials.length) setDraft(toDraft(materials[0])); }, [materials, draft]);
  const byId = new Map(materials.map((m) => [m.id, m]));
  const ordered = (orderIds ?? materials.map((m) => m.id)).map((id) => byId.get(id)).filter((m): m is TeacherMaterial => !!m);
  const current = materials.find((m) => m.id === draft?.id);
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["teacher-materials"] }); void qc.invalidateQueries({ queryKey: ["materials"] }); };
  const payload = (d: Draft): MaterialSaveInput => ({ title: d.title, summary: d.summary, content: d.content, published: d.published, quiz_questions: d.quiz_questions.map((q) => ({ ...q, options: q.options.filter((o) => o.trim()) })) });
  const save = useMutation({
    mutationFn: (d: Draft) => (d.id ? apiPut<TeacherMaterial>(`/teacher/materials/${d.id}`, payload(d)) : apiPost<TeacherMaterial>("/teacher/materials", payload(d))),
    onSuccess: (m) => { refresh(); setDraft(toDraft(m)); setEditing(null); toast.success(m.published ? "Materi diterbitkan dan langsung tampil untuk siswa" : "Draf disimpan. Siswa belum dapat melihatnya."); },
    onError: (e) => toast.error(errorText(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiDelete<MessageResponse>(`/teacher/materials/${id}`),
    onSuccess: () => { refresh(); setDraft(null); toast.success("Bagian materi dihapus"); },
    onError: (e) => toast.error(errorText(e)),
  });
  const ai = useMutation({
    mutationFn: (d: Draft) => apiPost<AiQuestionsResponse>("/teacher/materials/ai-questions", payload({ ...d, title: d.title || "Berpikir Komputasional", quiz_questions: [] })),
    onSuccess: (r) => { setDraft((d) => (d ? { ...d, quiz_questions: [...d.quiz_questions, ...r.questions.map((q) => ({ ...q, id: null }))] } : d)); toast.success(`${r.questions.length} soal dari AI ditambahkan. Periksa lalu klik Simpan.`); },
    onError: (e) => toast.error(errorText(e)),
  });
  const aiDraft = useMutation({
    mutationFn: (d: Draft) => apiPost<AiDraftResponse>("/teacher/materials/ai-draft", { title: d.title, summary: d.summary }),
    onSuccess: (r) => { setDraft((d) => (d ? { ...d, summary: r.summary || d.summary, content: r.content } : d)); toast.success("Draf dari AI siap. Sunting dulu, lalu simpan sebagai draf atau terbitkan."); },
    onError: (e) => toast.error(errorText(e)),
  });
  const requestDraft = () => {
    if (!draft) return;
    if (draft.content.trim() && !window.confirm("Isi materi yang sekarang akan diganti dengan draf dari AI. Lanjutkan?")) return;
    aiDraft.mutate(draft);
  };
  const reorder = useMutation({
    mutationFn: (ids: string[]) => apiPut<TeacherMaterial[]>("/teacher/materials-order", { ids }),
    onSuccess: (list) => { qc.setQueryData(["teacher-materials"], list); void qc.invalidateQueries({ queryKey: ["materials"] }); setOrderIds(null); toast.success("Urutan bagian disimpan"); },
    onError: (e) => { setOrderIds(null); toast.error(errorText(e)); refresh(); },
  });
  const move = (ids: string[], from: number, to: number) => { const next = [...ids]; const [item] = next.splice(from, 1); next.splice(to, 0, item); return next; };
  const commitOrder = (ids: string[]) => { if (ids.join() !== materials.map((m) => m.id).join()) reorder.mutate(ids); else setOrderIds(null); };
  const onDragOver = (overId: string) => {
    if (!dragId || dragId === overId) return;
    const ids = orderIds ?? materials.map((m) => m.id);
    setOrderIds(move(ids, ids.indexOf(dragId), ids.indexOf(overId)));
  };
  const nudge = (id: string, delta: number) => {
    const ids = materials.map((m) => m.id); const from = ids.indexOf(id); const to = from + delta;
    if (to < 0 || to >= ids.length) return;
    const next = move(ids, from, to); setOrderIds(next); reorder.mutate(next);
  };
  const upload = useMutation({
    mutationFn: async (file: File) => {
      const blob = await shrinkImage(file);
      if (blob.size > MAX_IMAGE_BYTES) throw new Error("too-big");
      const form = new FormData();
      form.append("file", blob, file.name);
      return apiUpload<ImageUploadResponse>("/teacher/images", form);
    },
    onSuccess: (r) => {
      const caption = window.prompt("Keterangan gambar (opsional), misalnya: Topologi star lab TKJ") ?? "";
      const marker = imageMarker(r.id, caption);
      setDraft((d) => {
        if (!d) return d;
        const el = contentRef.current;
        const at = el && !preview ? el.selectionStart : d.content.length;
        const before = d.content.slice(0, at); const after = d.content.slice(at);
        const content = `${before}${before && !before.endsWith("\n") ? "\n" : ""}${marker}\n${after.startsWith("\n") ? after.slice(1) : after}`;
        return { ...d, content };
      });
      toast.success("Gambar disisipkan. Klik Simpan agar tersimpan di materi.");
    },
    onError: (e) => toast.error(e instanceof Error && e.message === "too-big" ? "Ukuran gambar maksimal 2 MB" : errorText(e)),
  });
  const pick = (m: TeacherMaterial) => { setDraft(toDraft(m)); setEditing(null); setPreview(false); };
  const setQ = (i: number, q: TeacherQuestionInput) => setDraft((d) => (d ? { ...d, quiz_questions: d.quiz_questions.map((x, xi) => (xi === i ? q : x)) } : d));
  const valid = !!draft && draft.title.trim().length >= 2 && draft.quiz_questions.every((q) => q.prompt.trim().length >= 3 && q.options.filter((o) => o.trim()).length >= 2 && q.options[q.correct_index]?.trim());

  return (
    <>
      <PageHeader title="Kelola Materi" copy="Materi KKA elemen Berpikir Komputasional. Perubahan langsung tampil di kedua kelas.">
        <div className="flex flex-wrap gap-2">
          <button data-testid="materials-ai-button" disabled={!draft || ai.isPending} onClick={() => draft && ai.mutate(draft)} className="flex h-11 items-center gap-2 rounded-xl border border-blue-600 bg-blue-50 px-4 text-sm font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-50"><Sparkles size={16} />{ai.isPending ? "AI sedang menyusun..." : "Buat dengan bantuan AI"}</button>
          <Button data-testid="materials-add-button" onClick={() => { setDraft(emptyDraft()); setEditing(null); }} className="h-11 rounded-xl bg-blue-600 px-4 font-bold">Tambah bagian</Button>
        </div>
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div data-testid="materials-list" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4"><p className="font-extrabold">Bagian materi</p><p className="text-xs text-slate-500">Seret atau pakai panah untuk mengubah urutan. Urutan langsung berlaku untuk siswa.</p></div>
          {ordered.map((m, index) => {
            const active = m.id === draft?.id;
            return (
              <div data-testid={`materials-row-${m.id}`} key={m.id} draggable={!reorder.isPending}
                onDragStart={(e) => { setDragId(m.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", m.id); }}
                onDragOver={(e) => { e.preventDefault(); onDragOver(m.id); }}
                onDrop={(e) => { e.preventDefault(); if (orderIds) commitOrder(orderIds); setDragId(null); }}
                onDragEnd={() => { if (orderIds && dragId) commitOrder(orderIds); setDragId(null); }}
                className={`group flex items-center border-b border-slate-200 transition-colors last:border-0 ${dragId === m.id ? "opacity-50" : ""} ${active ? "bg-blue-50" : "hover:bg-slate-50"}`}>
                <span data-testid={`materials-drag-${m.id}`} title="Seret untuk mengubah urutan" className="cursor-grab pl-3 text-slate-400 active:cursor-grabbing"><GripVertical size={16} /></span>
                <button data-testid={`materials-item-${m.id}`} onClick={() => pick(m)} className="flex min-w-0 flex-1 items-center gap-3.5 py-3.5 pl-2 pr-2 text-left">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold ${active ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-700"}`}>{index + 1}</span>
                  <span className="min-w-0"><span className="block text-sm font-bold">{m.title}</span><span className="block text-xs text-slate-500">{m.quiz_questions.length} soal latihan{!m.published && <span data-testid={`materials-draft-badge-${m.id}`} className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800">Draf</span>}</span></span>
                </button>
                <span className="flex flex-col pr-3">
                  <button data-testid={`materials-up-${m.id}`} aria-label="Naikkan" disabled={index === 0 || reorder.isPending} onClick={() => nudge(m.id, -1)} className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 disabled:opacity-30"><ChevronUp size={16} /></button>
                  <button data-testid={`materials-down-${m.id}`} aria-label="Turunkan" disabled={index === ordered.length - 1 || reorder.isPending} onClick={() => nudge(m.id, 1)} className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 disabled:opacity-30"><ChevronDown size={16} /></button>
                </span>
              </div>
            );
          })}
          {draft && !draft.id && <div data-testid="materials-item-new" className="flex items-center gap-3.5 bg-blue-50 px-5 py-3.5"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-extrabold text-white">{materials.length + 1}</span><span className="text-sm font-bold">{draft.title || "Bagian baru"}</span></div>}
        </div>
        {draft ? (
          <div data-testid="material-editor" className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5"><h2 data-testid="material-editor-title" className="text-lg font-extrabold">{draft.id ? `Sunting Bagian ${(ordered.findIndex((m) => m.id === draft.id) + 1) || current?.order || ""}` : "Bagian baru"}</h2><span data-testid="material-status-badge" className={`rounded-full px-2.5 py-1 text-xs font-bold ${current?.published ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{current?.published ? "Terbit" : "Draf"}</span></div>
              {draft.id && <button data-testid="material-delete-button" onClick={() => { if (window.confirm("Hapus bagian ini? Siswa tidak akan melihatnya lagi.")) remove.mutate(draft.id as string); }} className="text-sm font-bold text-red-700">Hapus bagian</button>}
            </div>
            <label className="mt-4 block text-sm font-bold">Judul bagian</label>
            <Input data-testid="material-title-input" className="mt-1.5 h-11 rounded-xl" placeholder="Contoh: Dekomposisi" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            <label className="mt-4 block text-sm font-bold">Ringkasan singkat</label>
            <Input data-testid="material-summary-input" className="mt-1.5 h-11 rounded-xl" placeholder="Satu kalimat yang tampil di bawah judul" value={draft.summary} onChange={(e) => setDraft({ ...draft, summary: e.target.value })} />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <label className="block shrink-0 whitespace-nowrap text-sm font-bold">Isi materi</label>
              <span className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1.5">
              <button data-testid="material-insert-image-button" disabled={upload.isPending || aiDraft.isPending} onClick={() => fileRef.current?.click()} className="flex items-center gap-1.5 text-sm font-bold text-blue-700 disabled:opacity-50"><ImagePlus size={15} />{upload.isPending ? "Mengunggah..." : "Sisipkan gambar"}</button>
              <input data-testid="material-image-input" ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = ""; }} />
              <button data-testid="material-preview-toggle" onClick={() => setPreview((p) => !p)} className="text-sm font-bold text-slate-700 hover:text-blue-700">{preview ? "Kembali menyunting" : "Pratinjau"}</button>
              <button data-testid="material-ai-draft-button" disabled={draft.title.trim().length < 2 || aiDraft.isPending} onClick={requestDraft} title={draft.title.trim().length < 2 ? "Isi judul bagian terlebih dahulu" : undefined} className="flex items-center gap-1.5 text-sm font-bold text-blue-700 disabled:opacity-50"><Sparkles size={15} />{aiDraft.isPending ? "AI sedang menulis..." : "Tulis draf dengan AI"}</button>
              </span>
            </div>
            {preview ? (
              <div data-testid="material-preview" className="mt-1.5 max-h-[520px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-5 text-[15px] leading-7 text-slate-700"><MaterialContent content={draft.content} testId="material-preview-body" /></div>
            ) : (
            <Textarea ref={contentRef} data-testid="material-content-input" rows={10} disabled={aiDraft.isPending} className="mt-1.5 rounded-xl" placeholder="Tulis atau tempel isi materi di sini..." value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value })} />
            )}
            <p className="mb-2 mt-5 text-sm font-bold">Soal latihan</p>
            <div className="space-y-2">
              {draft.quiz_questions.map((q, i) => editing === i
                ? <QuestionEditor key={i} q={q} index={i} onChange={(nq) => setQ(i, nq)} onRemove={() => { setDraft({ ...draft, quiz_questions: draft.quiz_questions.filter((_, xi) => xi !== i) }); setEditing(null); }} />
                : (
                  <div data-testid={`question-row-${i}`} key={i} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm">
                    <span className="min-w-0 truncate">Soal {i + 1} · Pilihan ganda · kategori {q.level}{q.prompt ? <span className="text-slate-500"> — {q.prompt}</span> : null}</span>
                    <button data-testid={`question-edit-${i}`} onClick={() => setEditing(i)} className="shrink-0 font-bold text-blue-700">Sunting</button>
                  </div>
                ))}
              <button data-testid="question-add-button" onClick={() => { setDraft({ ...draft, quiz_questions: [...draft.quiz_questions, newQuestion()] }); setEditing(draft.quiz_questions.length); }} className="flex items-center gap-1.5 text-sm font-bold text-blue-700"><Plus size={15} /> Tambah soal</button>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button data-testid="material-cancel-button" variant="outline" onClick={() => { setEditing(null); setDraft(current ? toDraft(current) : materials[0] ? toDraft(materials[0]) : null); }} className="h-11 rounded-xl">Batal</Button>
              <Button data-testid="material-save-draft-button" variant="outline" disabled={!valid || save.isPending} onClick={() => save.mutate({ ...draft, published: false })} className="h-11 rounded-xl">{current?.published ? "Jadikan draf" : "Simpan draf"}</Button>
              <Button data-testid="material-save-button" disabled={!valid || save.isPending} onClick={() => save.mutate({ ...draft, published: true })} className="h-11 rounded-xl bg-blue-600 px-5 font-bold">{save.isPending ? "Menyimpan..." : current?.published ? "Simpan" : "Terbitkan"}</Button>
            </div>
          </div>
        ) : <div data-testid="material-editor-empty" className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">Pilih bagian materi di kiri, atau klik Tambah bagian.</div>}
      </div>
      <Note>"Tulis draf dengan AI" mengisi ringkasan dan isi materi dari judul. "Buat dengan bantuan AI" menyusun 3 soal beserta penjelasannya. Hasil AI belum tersimpan: sunting dulu, lalu klik Simpan draf atau Terbitkan. Bagian berstatus Draf tidak terlihat oleh siswa. Gambar (PNG/JPG/WEBP, maks 2 MB) disisipkan sebagai baris [gambar:...] di posisi kursor; klik Pratinjau untuk melihat tampilannya.</Note>
    </>
  );
}

/* ---------------- Rekap Nilai ---------------- */
export function TeacherRecap({ initialClass }: { initialClass: string | null }) {
  const classes = useTeacherClasses();
  const names = (classes.data ?? []).map((c) => c.name);
  const [klass, setKlass] = useState<string>(initialClass ?? "");
  const selected = klass || names[0] || "all";
  const [view, setView] = useState<"best" | "attempts" | "hardest">("best");
  const hardest = useQuery({ queryKey: ["teacher-hardest", selected], queryFn: () => apiGet<HardQuestion[]>(`/teacher/hardest?class_name=${encodeURIComponent(selected)}`), retry: false, enabled: !classes.isPending && view === "hardest" });
  const hard = hardest.isError ? [] : hardest.data ?? [];
  const { data, isError } = useQuery({ queryKey: ["teacher-recap", selected], queryFn: () => apiGet<Recap>(`/teacher/recap?class_name=${encodeURIComponent(selected)}`), retry: false, enabled: !classes.isPending });
  const recap = isError || !data ? { materials: [], rows: [], attempts: [] } : data;
  const pill = (active: boolean) => `h-10 rounded-full border px-4 text-sm font-bold transition-colors ${active ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"}`;
  const viewPill = (active: boolean) => `h-10 rounded-full border px-4 text-sm font-bold transition-colors ${active ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"}`;
  const both = selected === "all";
  return (
    <>
      <PageHeader title="Rekap Nilai" copy="Nilai terbaik setiap siswa pada tiap bagian materi, dipisah per kelas.">
        <a data-testid="recap-export-button" href={`/api/teacher/recap.xlsx?class_name=${encodeURIComponent(selected)}`} className="flex h-11 items-center rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700">Unduh rekap Excel (.xlsx)</a>
      </PageHeader>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm text-slate-600">Kelas</span>
        {names.map((n) => <button data-testid={`recap-class-${slug(n)}`} key={n} className={pill(selected === n)} onClick={() => setKlass(n)}>{n}</button>)}
        <button data-testid="recap-class-all" className={pill(both)} onClick={() => setKlass("all")}>{names.length > 2 ? "Semua kelas" : "Keduanya"}</button>
        <span className="ml-4 mr-1 text-sm text-slate-600">Tampilan</span>
        <button data-testid="recap-view-best" className={viewPill(view === "best")} onClick={() => setView("best")}>Semua bagian</button>
        <button data-testid="recap-view-attempts" className={viewPill(view === "attempts")} onClick={() => setView("attempts")}>Semua percobaan</button>
        <button data-testid="recap-view-hardest" className={viewPill(view === "hardest")} onClick={() => setView("hardest")}>Soal tersulit</button>
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          {view === "hardest" ? (
            <table data-testid="recap-hardest-table" className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-700"><tr><th className="px-5 py-3.5">#</th><th className="px-5 py-3.5">Soal</th><th className="px-5 py-3.5">Jawaban benar</th><th className="px-5 py-3.5">Salah terbanyak dipilih</th><th className="px-5 py-3.5">Salah</th></tr></thead>
              <tbody>
                {hard.map((h, i) => (
                  <tr data-testid={`recap-hardest-row-${i}`} key={`${h.material_id}-${h.question_id}`} className="border-b border-slate-100 align-top last:border-0">
                    <td className="px-5 py-3.5 font-extrabold text-slate-500">{i + 1}</td>
                    <td className="max-w-[340px] px-5 py-3.5"><p className="text-xs font-bold text-blue-700">Bagian {h.material_order} · {h.material_title}</p><p className="mt-0.5 font-semibold leading-snug">{h.prompt}</p></td>
                    <td className="px-5 py-3.5 text-green-800">{h.correct_option}</td>
                    <td className="px-5 py-3.5 text-red-700">{h.common_wrong_option ?? "-"}</td>
                    <td className="w-[190px] px-5 py-3.5">
                      <div className="flex items-center gap-2"><div className="h-2 w-20 rounded-full bg-slate-200"><div className="h-2 rounded-full bg-red-500" style={{ width: `${h.wrong_rate}%` }} /></div><span data-testid={`recap-hardest-rate-${i}`} className="font-extrabold">{h.wrong_rate}%</span></div>
                      <p className="mt-1 text-xs text-slate-500">{h.wrong} dari {h.attempts} jawaban</p>
                    </td>
                  </tr>
                ))}
                {!hardest.isPending && hard.length === 0 && <tr><td data-testid="recap-hardest-empty" colSpan={5} className="px-5 py-10 text-center text-slate-500">Belum ada soal yang dijawab salah. Data dihitung dari percobaan kuis sejak fitur ini aktif.</td></tr>}
              </tbody>
            </table>
          ) : view === "best" ? (
            <table data-testid="recap-best-table" className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-700"><tr><th className="px-5 py-3.5">Siswa</th>{both && <th className="px-5 py-3.5">Kelas</th>}{recap.materials.map((m) => <th key={m.id} title={m.title} className="px-5 py-3.5">Bagian {m.order}</th>)}<th className="px-5 py-3.5">Rata-rata</th></tr></thead>
              <tbody>
                {recap.rows.map((r) => (
                  <tr data-testid={`recap-row-${r.id}`} key={r.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-5 py-3 font-bold">{r.display_name}</td>{both && <td className="px-5 py-3 text-slate-600">{r.class_name}</td>}
                    {recap.materials.map((m) => <td key={m.id} className="px-5 py-3">{dash(r.scores[m.id])}</td>)}
                    <td className="px-5 py-3 font-extrabold">{dash(r.average)}</td>
                  </tr>
                ))}
                {recap.rows.length === 0 && <tr><td data-testid="recap-empty" colSpan={recap.materials.length + 3} className="px-5 py-10 text-center text-slate-500">Belum ada siswa.</td></tr>}
              </tbody>
            </table>
          ) : (
            <table data-testid="recap-attempts-table" className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-700"><tr><th className="px-5 py-3.5">Waktu</th><th className="px-5 py-3.5">Siswa</th><th className="px-5 py-3.5">Kelas</th><th className="px-5 py-3.5">Bagian</th><th className="px-5 py-3.5">Nilai</th></tr></thead>
              <tbody>
                {recap.attempts.map((a, i) => (
                  <tr data-testid={`recap-attempt-${i}`} key={i} className="border-b border-slate-100 last:border-0">
                    <td className="px-5 py-3 text-slate-600">{new Date(a.created_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}</td>
                    <td className="px-5 py-3 font-bold">{a.display_name}</td><td className="px-5 py-3 text-slate-600">{a.class_name}</td><td className="px-5 py-3">{a.material_title}</td><td className="px-5 py-3 font-bold">{a.score}</td>
                  </tr>
                ))}
                {recap.attempts.length === 0 && <tr><td data-testid="recap-attempts-empty" colSpan={5} className="px-5 py-10 text-center text-slate-500">Belum ada percobaan kuis.</td></tr>}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <Note>Berkas Excel berisi tiga lembar: nilai terbaik per bagian, semua percobaan, dan soal tersulit. "Soal tersulit" diurutkan dari persentase jawaban salah tertinggi, sehingga mudah dipilih untuk dibahas ulang di kelas.</Note>
    </>
  );
}
