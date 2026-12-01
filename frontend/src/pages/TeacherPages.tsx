import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileUp, Plus, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiDelete, apiGet, apiPost, apiPostStream, apiPut, apiUpload } from "@/lib/api";
import { readSse } from "@/lib/sse";
import type { Activity, AiQuestionsResponse, PdfTextResponse, TeacherClassCard, ClassDetail, MaterialSaveInput, MessageResponse, Recap, TeacherMaterial, TeacherQuestionInput } from "@/lib/types";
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
// `uid` is a client-only stable React key: new and AI-made questions have no server id yet.
type DraftQuestion = TeacherQuestionInput & { uid: string };
type Draft = Omit<MaterialSaveInput, "quiz_questions"> & { id: string | null; quiz_questions: DraftQuestion[] };
const newUid = () => crypto.randomUUID();
const withUid = (q: TeacherQuestionInput): DraftQuestion => ({ ...q, uid: q.id ?? newUid() });
const toDraft = (m: TeacherMaterial): Draft => ({ id: m.id, title: m.title, summary: m.summary, content: m.content, quiz_questions: m.quiz_questions.map((q) => withUid({ id: q.id, prompt: q.prompt, options: q.options, correct_index: q.correct_index, level: q.level })) });
const emptyDraft = (): Draft => ({ id: null, title: "", summary: "", content: "", quiz_questions: [] });
const newQuestion = (): DraftQuestion => ({ id: null, prompt: "", options: ["", "", "", ""], correct_index: 0, level: "C1", uid: newUid() });
const OPTION_SLOTS = ["A", "B", "C", "D", "E", "F"];

function MaterialList({ materials, draft, onPick }: { materials: TeacherMaterial[]; draft: Draft | null; onPick: (m: TeacherMaterial) => void }) {
  return (
    <div data-testid="materials-list" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <p className="border-b border-slate-200 px-5 py-4 font-extrabold">Bagian materi</p>
      {materials.map((m) => {
        const active = m.id === draft?.id;
        return (
          <button data-testid={`materials-item-${m.id}`} key={m.id} onClick={() => onPick(m)} className={`flex w-full items-center gap-3.5 border-b border-slate-200 px-5 py-3.5 text-left transition-colors last:border-0 ${active ? "bg-blue-50" : "hover:bg-slate-50"}`}>
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold ${active ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-700"}`}>{m.order}</span>
            <span><span className="block text-sm font-bold">{m.title}</span><span className="block text-xs text-slate-500">{m.quiz_questions.length} soal latihan</span></span>
          </button>
        );
      })}
      {draft && !draft.id && <div data-testid="materials-item-new" className="flex items-center gap-3.5 bg-blue-50 px-5 py-3.5"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-extrabold text-white">{materials.length + 1}</span><span className="text-sm font-bold">{draft.title || "Bagian baru"}</span></div>}
    </div>
  );
}

function QuestionEditor({ q, index, onChange, onRemove }: { q: DraftQuestion; index: number; onChange: (q: DraftQuestion) => void; onRemove: () => void }) {
  return (
    <div data-testid={`question-editor-${index}`} className="space-y-2.5 rounded-xl border border-blue-200 bg-blue-50/40 p-4">
      <Textarea data-testid={`question-prompt-${index}`} rows={2} placeholder="Tulis pertanyaan" value={q.prompt} onChange={(e) => onChange({ ...q, prompt: e.target.value })} className="bg-white" />
      {q.options.map((opt, oi) => (
        <div key={`${q.uid}-${OPTION_SLOTS[oi]}`} className="flex items-center gap-2">
          <input data-testid={`question-correct-${index}-${oi}`} type="radio" name={`correct-${index}`} checked={q.correct_index === oi} onChange={() => onChange({ ...q, correct_index: oi })} aria-label={`Kunci jawaban ${oi + 1}`} />
          <Input data-testid={`question-option-${index}-${oi}`} placeholder={`Pilihan ${OPTION_SLOTS[oi]}`} value={opt} onChange={(e) => onChange({ ...q, options: q.options.map((o, i) => (i === oi ? e.target.value : o)) })} className="bg-white" />
        </div>
      ))}
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm">Kategori
          <select data-testid={`question-level-${index}`} value={q.level} onChange={(e) => onChange({ ...q, level: e.target.value })} className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm">{["C1", "C2", "C3", "C4", "C5", "C6"].map((l) => <option key={l}>{l}</option>)}</select>
        </label>
        <button data-testid={`question-remove-${index}`} onClick={onRemove} className="text-sm font-bold text-red-700">Hapus soal</button>
      </div>
    </div>
  );
}

/** Streams an AI-written reading text for a section title into the editor; stop() aborts it. */
function useAiWriter(onChunk: (text: string) => void) {
  const [writing, setWriting] = useState(false);
  const ctrl = useRef<AbortController | null>(null);
  const chunk = useRef(onChunk);
  chunk.current = onChunk;
  useEffect(() => () => ctrl.current?.abort(), []);
  const stop = () => { ctrl.current?.abort(); ctrl.current = null; setWriting(false); };
  const start = async (title: string) => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setWriting(true);
    try {
      const res = await apiPostStream("/teacher/materials/ai-draft", { title }, c.signal);
      await readSse(res, (t) => { if (!c.signal.aborted) chunk.current(t); });
      if (!c.signal.aborted) toast.success("AI selesai menulis materi. Periksa dan sunting, lalu klik Simpan.");
    } catch (e) {
      if (!c.signal.aborted) toast.error(e instanceof Error && !("status" in e) ? e.message : errorText(e));
    } finally {
      if (ctrl.current === c) { ctrl.current = null; setWriting(false); }
    }
  };
  return { writing, start, stop };
}

const toPayload = (d: Draft): MaterialSaveInput => ({
  title: d.title, summary: d.summary, content: d.content,
  quiz_questions: d.quiz_questions.map(({ uid: _uid, ...q }) => ({ ...q, options: q.options.filter((o) => o.trim()) })),
});

function isQuestionValid(q: DraftQuestion) {
  return q.prompt.trim().length >= 3 && q.options.filter((o) => o.trim()).length >= 2 && !!q.options[q.correct_index]?.trim();
}

const isDraftValid = (d: Draft | null) => !!d && d.title.trim().length >= 2 && d.quiz_questions.every(isQuestionValid);

type SetDraft = React.Dispatch<React.SetStateAction<Draft | null>>;

/** Uploads a PDF and drops its text into the editor (title from the file name when still empty). */
function usePdfImport(setDraft: SetDraft) {
  return useMutation({
    mutationFn: (file: File) => { const form = new FormData(); form.append("file", file); return apiUpload<PdfTextResponse>("/teacher/materials/pdf-text", form); },
    onSuccess: (r) => {
      setDraft((d) => (d ? { ...d, title: d.title.trim() ? d.title : r.title, content: r.content } : d));
      toast.success(`Teks dari ${r.pages} halaman PDF dimasukkan ke Isi materi. Rapikan bila perlu, lalu klik Simpan.`);
      if (r.truncated) toast.warning("PDF sangat panjang, jadi hanya sekitar 40.000 karakter pertama yang diambil.");
    },
    onError: (e) => toast.error(errorText(e)),
  });
}

function ContentToolbar({ draft, writing, pdfPending, onWrite, onStop, onPdf }: { draft: Draft; writing: boolean; pdfPending: boolean; onWrite: () => void; onStop: () => void; onPdf: (file: File) => void }) {
  const pdfRef = useRef<HTMLInputElement>(null);
  const confirmReplace = () => !draft.content.trim() || window.confirm("Isi materi yang sekarang akan diganti. Lanjutkan?");
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <label className="block shrink-0 text-sm font-bold">Isi materi</label>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {writing
            ? <button data-testid="material-ai-stop-button" onClick={onStop} className="text-sm font-bold text-red-700">Hentikan</button>
            : <button data-testid="material-ai-write-button" disabled={draft.title.trim().length < 3 || pdfPending} onClick={() => { if (confirmReplace()) onWrite(); }} className="flex items-center gap-1.5 text-sm font-bold text-blue-700 disabled:opacity-50"><Sparkles size={15} />Tulis dengan AI</button>}
          <button data-testid="material-pdf-button" disabled={writing || pdfPending} onClick={() => { if (confirmReplace()) pdfRef.current?.click(); }} className="flex items-center gap-1.5 text-sm font-bold text-blue-700 disabled:opacity-50"><FileUp size={15} />{pdfPending ? "Membaca PDF..." : "Unggah PDF"}</button>
          <input data-testid="material-pdf-input" ref={pdfRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onPdf(f); e.target.value = ""; }} />
        </span>
      </div>
      {writing && <p data-testid="material-ai-writing" className="mt-1.5 animate-pulse text-xs font-semibold text-blue-700">AI sedang menulis materi &ldquo;{draft.title}&rdquo;...</p>}
    </>
  );
}

function QuestionList({ questions, onChange }: { questions: DraftQuestion[]; onChange: (next: DraftQuestion[]) => void }) {
  const [editing, setEditing] = useState<number | null>(null);
  return (
    <>
      <p className="mb-2 mt-5 text-sm font-bold">Soal latihan</p>
      <div className="space-y-2">
        {questions.map((q, i) => editing === i
          ? <QuestionEditor key={q.uid} q={q} index={i} onChange={(nq) => onChange(questions.map((x, xi) => (xi === i ? nq : x)))} onRemove={() => { onChange(questions.filter((_, xi) => xi !== i)); setEditing(null); }} />
          : (
            <div data-testid={`question-row-${i}`} key={q.uid} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm">
              <span className="min-w-0 truncate">Soal {i + 1} · Pilihan ganda · kategori {q.level}{q.prompt ? <span className="text-slate-500"> — {q.prompt}</span> : null}</span>
              <button data-testid={`question-edit-${i}`} onClick={() => setEditing(i)} className="shrink-0 font-bold text-blue-700">Sunting</button>
            </div>
          ))}
        <button data-testid="question-add-button" onClick={() => { onChange([...questions, newQuestion()]); setEditing(questions.length); }} className="flex items-center gap-1.5 text-sm font-bold text-blue-700"><Plus size={15} /> Tambah soal</button>
      </div>
    </>
  );
}

type EditorProps = {
  draft: Draft; setDraft: SetDraft; order: number | undefined; saving: boolean; writer: ReturnType<typeof useAiWriter>;
  onSave: () => void; onCancel: () => void; onDelete: () => void;
};

function MaterialEditor({ draft, setDraft, order, saving, writer, onSave, onCancel, onDelete }: EditorProps) {
  const pdf = usePdfImport(setDraft);
  const write = (auto: boolean) => {
    if (writer.writing || draft.title.trim().length < 3) return;
    if (auto && (draft.id || draft.content.trim())) return; // auto only fills an empty new section
    setDraft({ ...draft, content: "" });
    void writer.start(draft.title.trim());
  };
  const showHint = !draft.id && !draft.content.trim() && !writer.writing;
  return (
    <div data-testid="material-editor" className="rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex items-center justify-between">
        <h2 data-testid="material-editor-title" className="text-lg font-extrabold">{draft.id ? `Sunting Bagian ${order ?? ""}` : "Bagian baru"}</h2>
        {draft.id && <button data-testid="material-delete-button" onClick={() => { if (window.confirm("Hapus bagian ini? Siswa tidak akan melihatnya lagi.")) onDelete(); }} className="text-sm font-bold text-red-700">Hapus bagian</button>}
      </div>
      <label className="mt-4 block text-sm font-bold">Judul bagian</label>
      <Input data-testid="material-title-input" className="mt-1.5 h-11 rounded-xl" placeholder="Contoh: Dekomposisi" value={draft.title} disabled={writer.writing} onChange={(e) => setDraft({ ...draft, title: e.target.value })} onBlur={() => write(true)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); write(true); } }} />
      {showHint && <p data-testid="material-ai-auto-hint" className="mt-1.5 text-xs text-slate-500">Tulis judul lalu tekan Enter, AI langsung menuliskan materinya. Atau unggah PDF.</p>}
      <ContentToolbar draft={draft} writing={writer.writing} pdfPending={pdf.isPending} onWrite={() => write(false)} onStop={writer.stop} onPdf={(f) => pdf.mutate(f)} />
      <Textarea data-testid="material-content-input" rows={14} readOnly={writer.writing} className="mt-1.5 rounded-xl leading-6" placeholder="Tulis atau tempel isi materi di sini..." value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value })} />
      <QuestionList key={draft.id ?? "new"} questions={draft.quiz_questions} onChange={(quiz_questions) => setDraft({ ...draft, quiz_questions })} />
      <div className="mt-6 flex justify-end gap-2">
        <Button data-testid="material-cancel-button" variant="outline" onClick={onCancel} className="h-11 rounded-xl">Batal</Button>
        <Button data-testid="material-save-button" disabled={!isDraftValid(draft) || saving || writer.writing} onClick={onSave} className="h-11 rounded-xl bg-blue-600 px-5 font-bold">{saving ? "Menyimpan..." : "Simpan"}</Button>
      </div>
    </div>
  );
}

export function TeacherMaterials() {
  const qc = useQueryClient();
  const { data, isError } = useQuery({ queryKey: ["teacher-materials"], queryFn: () => apiGet<TeacherMaterial[]>("/teacher/materials"), retry: false });
  const materials = useMemo(() => (isError || !data ? [] : data), [isError, data]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editorKey, setEditorKey] = useState(0); // remount the editor (closing any open question) on save/cancel/switch
  useEffect(() => { if (!draft && materials.length) setDraft(toDraft(materials[0])); }, [materials, draft]);
  const current = materials.find((m) => m.id === draft?.id);
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["teacher-materials"] }); void qc.invalidateQueries({ queryKey: ["materials"] }); };
  const writer = useAiWriter((t) => setDraft((d) => (d ? { ...d, content: d.content + t } : d)));
  const open = (d: Draft | null) => { writer.stop(); setDraft(d); setEditorKey((k) => k + 1); };
  const save = useMutation({
    mutationFn: (d: Draft) => (d.id ? apiPut<TeacherMaterial>(`/teacher/materials/${d.id}`, toPayload(d)) : apiPost<TeacherMaterial>("/teacher/materials", toPayload(d))),
    onSuccess: (m) => { refresh(); open(toDraft(m)); toast.success("Materi disimpan dan langsung tampil di kedua kelas"); },
    onError: (e) => toast.error(errorText(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiDelete<MessageResponse>(`/teacher/materials/${id}`),
    onSuccess: () => { refresh(); open(null); toast.success("Bagian materi dihapus"); },
    onError: (e) => toast.error(errorText(e)),
  });
  const ai = useMutation({
    mutationFn: (d: Draft) => apiPost<AiQuestionsResponse>("/teacher/materials/ai-questions", toPayload({ ...d, title: d.title || "Berpikir Komputasional", quiz_questions: [] })),
    onSuccess: (r) => { setDraft((d) => (d ? { ...d, quiz_questions: [...d.quiz_questions, ...r.questions.map((q) => withUid({ ...q, id: null }))] } : d)); toast.success(`${r.questions.length} soal dari AI ditambahkan. Periksa lalu klik Simpan.`); },
    onError: (e) => toast.error(errorText(e)),
  });
  const cancel = () => { const m = current ?? materials[0]; open(m ? toDraft(m) : null); };

  return (
    <>
      <PageHeader title="Kelola Materi" copy="Materi KKA elemen Berpikir Komputasional. Perubahan langsung tampil di kedua kelas.">
        <div className="flex flex-wrap gap-2">
          <button data-testid="materials-ai-button" disabled={!draft || ai.isPending} onClick={() => draft && ai.mutate(draft)} className="flex h-11 items-center gap-2 rounded-xl border border-blue-600 bg-blue-50 px-4 text-sm font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-50"><Sparkles size={16} />{ai.isPending ? "AI sedang menyusun..." : "Buat dengan bantuan AI"}</button>
          <Button data-testid="materials-add-button" onClick={() => open(emptyDraft())} className="h-11 rounded-xl bg-blue-600 px-4 font-bold">Tambah bagian</Button>
        </div>
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <MaterialList materials={materials} draft={draft} onPick={(m) => open(toDraft(m))} />
        {draft
          ? <MaterialEditor key={editorKey} draft={draft} setDraft={setDraft} order={current?.order} saving={save.isPending} writer={writer} onSave={() => save.mutate(draft)} onCancel={cancel} onDelete={() => draft.id && remove.mutate(draft.id)} />
          : <div data-testid="material-editor-empty" className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">Pilih bagian materi di kiri, atau klik Tambah bagian.</div>}
      </div>
    </>
  );
}

/* ---------------- Rekap Nilai ---------------- */
export function TeacherRecap({ initialClass }: { initialClass: string | null }) {
  const classes = useTeacherClasses();
  const names = (classes.data ?? []).map((c) => c.name);
  const [klass, setKlass] = useState<string>(initialClass ?? "");
  const selected = klass || names[0] || "all";
  const [view, setView] = useState<"best" | "attempts">("best");
  const { data, isError } = useQuery({ queryKey: ["teacher-recap", selected], queryFn: () => apiGet<Recap>(`/teacher/recap?class_name=${encodeURIComponent(selected)}`), retry: false, enabled: !classes.isPending });
  const recap = isError || !data ? { materials: [], rows: [], attempts: [], final: null } : data;
  const pill = (active: boolean) => `h-10 rounded-full border px-4 text-sm font-bold transition-colors ${active ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"}`;
  const viewPill = (active: boolean) => `h-10 rounded-full border px-4 text-sm font-bold transition-colors ${active ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"}`;
  const both = selected === "all";
  return (
    <>
      <PageHeader title="Rekap Nilai" copy="Nilai terbaik setiap siswa pada tiap sub-bab dan Uji Kompetensi Akhir, dipisah per kelas.">
        <a data-testid="recap-export-button" href={`/api/teacher/recap.xlsx?class_name=${encodeURIComponent(selected)}`} className="flex h-11 items-center rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700">Unduh rekap Excel (.xlsx)</a>
      </PageHeader>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm text-slate-600">Kelas</span>
        {names.map((n) => <button data-testid={`recap-class-${slug(n)}`} key={n} className={pill(selected === n)} onClick={() => setKlass(n)}>{n}</button>)}
        <button data-testid="recap-class-all" className={pill(both)} onClick={() => setKlass("all")}>{names.length > 2 ? "Semua kelas" : "Keduanya"}</button>
        <span className="ml-4 mr-1 text-sm text-slate-600">Tampilan</span>
        <button data-testid="recap-view-best" className={viewPill(view === "best")} onClick={() => setView("best")}>Semua bagian</button>
        <button data-testid="recap-view-attempts" className={viewPill(view === "attempts")} onClick={() => setView("attempts")}>Semua percobaan</button>
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          {view === "best" ? (
            <table data-testid="recap-best-table" className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-700"><tr><th className="px-5 py-3.5">Siswa</th>{both && <th className="px-5 py-3.5">Kelas</th>}{recap.materials.map((m) => <th key={m.id} title={m.title} className="px-5 py-3.5">Bagian {m.order}</th>)}<th className="px-5 py-3.5">Rata-rata</th>{recap.final && <th data-testid="recap-final-header" title={recap.final.title} className="border-l border-blue-200 bg-blue-50 px-5 py-3.5 text-blue-800">Uji Akhir</th>}</tr></thead>
              <tbody>
                {recap.rows.map((r) => (
                  <tr data-testid={`recap-row-${r.id}`} key={r.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-5 py-3 font-bold">{r.display_name}</td>{both && <td className="px-5 py-3 text-slate-600">{r.class_name}</td>}
                    {recap.materials.map((m) => <td key={m.id} className="px-5 py-3">{dash(r.scores[m.id])}</td>)}
                    <td className="px-5 py-3 font-extrabold">{dash(r.average)}</td>
                    {recap.final && <td data-testid={`recap-final-score-${r.id}`} className="border-l border-blue-100 bg-blue-50/60 px-5 py-3 font-extrabold text-blue-800">{dash(r.final_score)}</td>}
                  </tr>
                ))}
                {recap.rows.length === 0 && <tr><td data-testid="recap-empty" colSpan={recap.materials.length + (recap.final ? 4 : 3)} className="px-5 py-10 text-center text-slate-500">Belum ada siswa.</td></tr>}
              </tbody>
            </table>
          ) : (
            <table data-testid="recap-attempts-table" className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-700"><tr><th className="px-5 py-3.5">Waktu</th><th className="px-5 py-3.5">Siswa</th><th className="px-5 py-3.5">Kelas</th><th className="px-5 py-3.5">Bagian</th><th className="px-5 py-3.5">Nilai</th></tr></thead>
              <tbody>
                {recap.attempts.map((a, i) => (
                  <tr data-testid={`recap-attempt-${i}`} key={a.id} className="border-b border-slate-100 last:border-0">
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
      <Note>Berkas Excel berisi dua lembar: semua percobaan dan nilai terbaik per bagian.</Note>
    </>
  );
}
