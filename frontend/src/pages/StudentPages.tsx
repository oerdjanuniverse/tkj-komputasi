import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { X } from "lucide-react";

import MaterialContent from "@/components/MaterialContent";
import { Button } from "@/components/ui/button";
import { apiGet, apiPost, apiPostStream } from "@/lib/api";
import type { ChatMessage, Material, Progress, QuizAttempt, QuizResult, User } from "@/lib/types";
import { Note, PageHeader, errorText } from "@/pages/AdminPages";

const EMPTY_PROGRESS: Progress = { completed_material_ids: [], quiz_scores: {}, best_score: 0, completed_count: 0, total_materials: 0, updated_at: null };
const STUDENT_PILL = "bg-teal-100 text-teal-800";

function useLearning() {
  const materials = useQuery({ queryKey: ["materials"], queryFn: () => apiGet<Material[]>("/learning/materials"), retry: false });
  const progress = useQuery({ queryKey: ["progress"], queryFn: () => apiGet<Progress>("/learning/progress"), retry: false });
  return { materials: materials.isError ? [] : materials.data ?? [], progress: progress.isError ? EMPTY_PROGRESS : progress.data ?? EMPTY_PROGRESS, loading: materials.isPending };
}

function MaterialList({ materials, progress, onOpen, showSummary = false }: { materials: Material[]; progress: Progress; onOpen: (m: Material) => void; showSummary?: boolean }) {
  const nextId = materials.find((m) => !progress.completed_material_ids.includes(m.id))?.id;
  return (
    <div data-testid="material-list" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {materials.map((m) => {
        const done = progress.completed_material_ids.includes(m.id); const score = progress.quiz_scores[m.id]; const isNext = m.id === nextId;
        const tile = done ? "bg-green-100 text-green-800" : isNext ? "bg-blue-100 text-blue-800" : "bg-slate-200 text-slate-700";
        return (
          <div data-testid={`material-row-${m.id}`} key={m.id} onClick={() => onOpen(m)} className="flex cursor-pointer flex-wrap items-center gap-3.5 border-b border-slate-200 px-5 py-4 transition-colors last:border-0 hover:bg-slate-50 sm:px-6">
            <span data-testid={`material-number-${m.id}`} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] font-extrabold ${tile}`}>{m.order}</span>
            <div className="min-w-[180px] flex-1">
              <p data-testid={`material-title-${m.id}`} className="text-[15px] font-bold">{m.title}</p>
              {showSummary && <p className="mt-0.5 text-sm text-slate-600">{m.summary}</p>}
            </div>
            {done ? <span data-testid={`material-status-${m.id}`} className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-bold text-green-800">{score !== undefined ? `Selesai · nilai ${score}` : "Selesai dibaca"}</span>
              : isNext ? <Button data-testid={`material-open-${m.id}`} onClick={(e) => { e.stopPropagation(); onOpen(m); }} className="h-10 rounded-[10px] bg-blue-600 px-4 text-[13px] font-bold">{progress.completed_count ? "Lanjutkan membaca" : "Mulai membaca"}</Button>
              : <span data-testid={`material-status-${m.id}`} className="rounded-full bg-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700">Belum mulai</span>}
          </div>
        );
      })}
      {materials.length === 0 && <p data-testid="material-empty-state" className="p-8 text-center text-sm text-slate-500">Materi sedang disiapkan guru.</p>}
    </div>
  );
}

function MaterialReader({ material, onClose }: { material: Material; onClose: () => void }) {
  const qc = useQueryClient();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const complete = useMutation({ mutationFn: () => apiPost<Progress>(`/learning/materials/${material.id}/complete`), onSuccess: (p) => { qc.setQueryData(["progress"], p); toast.success("Bagian ditandai selesai dibaca"); } });
  const quiz = useMutation({
    mutationFn: () => apiPost<QuizResult>("/learning/quiz/submit", { material_id: material.id, answers }),
    onSuccess: (r) => { qc.setQueryData(["progress"], r.progress); void qc.invalidateQueries({ queryKey: ["attempts"] }); },
    onError: (e) => toast.error(errorText(e)),
  });
  const total = material.quiz_questions.length;
  const review = new Map((quiz.data?.review ?? []).map((r) => [r.question_id, r]));
  const retry = () => { quiz.reset(); setAnswers({}); };
  return (
    <div data-testid="material-reader-modal" className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/45 p-4 sm:p-8" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="mx-auto max-w-3xl animate-rise rounded-3xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 p-6 sm:p-8">
          <div><p data-testid="reader-eyebrow" className="text-xs font-bold tracking-widest text-blue-600">{material.eyebrow}</p><h2 data-testid="reader-title" className="mt-1.5 text-2xl font-extrabold">{material.title}</h2><p className="mt-1.5 text-sm text-slate-600">{material.summary}</p></div>
          <button data-testid="reader-close-button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={19} /></button>
        </div>
        <div className="space-y-7 p-6 sm:p-8">
          <div data-testid="reader-content" className="rounded-2xl bg-slate-50 p-5 text-[15px] leading-7 text-slate-700"><MaterialContent content={material.content} testId="reader-content-body" /></div>
          <div className="flex justify-end"><Button data-testid="reader-mark-complete-button" variant="outline" disabled={complete.isPending} onClick={() => complete.mutate()} className="rounded-xl">Tandai selesai dibaca</Button></div>
          {total > 0 && (
            <div data-testid="reader-quiz-section">
              <h3 className="text-lg font-extrabold">Latihan soal · {total} soal</h3>
              <div className="mt-4 space-y-4">
                {material.quiz_questions.map((q, i) => {
                  const rv = review.get(q.id);
                  return (
                    <div data-testid={`quiz-question-${q.id}`} key={q.id} className={`rounded-2xl border p-4 ${rv ? (rv.is_correct ? "border-green-300" : "border-red-300") : "border-slate-200"}`}>
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-bold leading-6">{i + 1}. {q.prompt}</p>
                        {rv && <span data-testid={`review-badge-${q.id}`} className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${rv.is_correct ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>{rv.is_correct ? "Benar" : "Belum tepat"}</span>}
                      </div>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {q.options.map((opt, oi) => {
                          let tone = answers[q.id] === oi ? "border-blue-600 bg-blue-50 font-semibold text-blue-700" : "border-slate-200 text-slate-700 hover:border-blue-300";
                          if (rv) tone = oi === rv.correct_index ? "border-green-500 bg-green-50 font-semibold text-green-800" : oi === rv.selected_index ? "border-red-400 bg-red-50 text-red-800 line-through" : "border-slate-200 text-slate-500";
                          return <button type="button" data-testid={`quiz-option-${q.id}-${oi}`} key={oi} disabled={!!rv} onClick={() => setAnswers({ ...answers, [q.id]: oi })} className={`rounded-xl border px-3 py-2.5 text-left text-sm transition-colors disabled:cursor-default ${tone}`}>{opt}</button>;
                        })}
                      </div>
                      {rv && (
                        <div data-testid={`review-explanation-${q.id}`} className="mt-3 rounded-xl bg-slate-50 px-3.5 py-3 text-sm leading-6 text-slate-700">
                          {!rv.is_correct && <p className="font-semibold text-green-800">Jawaban benar: {rv.options[rv.correct_index]}</p>}
                          <p><span className="font-bold">Penjelasan: </span>{rv.explanation || `Jawaban yang tepat adalah "${rv.options[rv.correct_index]}".`}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              {quiz.data && <div data-testid="quiz-result" className={`mt-4 rounded-2xl p-4 ${quiz.data.score >= 80 ? "bg-green-50 text-green-900" : "bg-amber-50 text-amber-900"}`}><p data-testid="quiz-result-score" className="font-extrabold">Nilai kamu: {quiz.data.score} · {quiz.data.correct}/{quiz.data.total} benar</p><p className="mt-1 text-sm">{quiz.data.feedback}</p></div>}
              <div className="mt-4 flex flex-wrap justify-end gap-3">
                {quiz.data && <Link data-testid="reader-ask-ai-link" to="/app/chat" className="flex h-10 items-center rounded-xl border border-blue-600 px-4 text-sm font-bold text-blue-700">Tanya Asisten AI</Link>}
                {quiz.data
                  ? <Button data-testid="reader-retry-quiz-button" onClick={retry} className="h-10 rounded-xl bg-blue-600 font-bold">Coba lagi</Button>
                  : <Button data-testid="reader-submit-quiz-button" disabled={quiz.isPending || Object.keys(answers).length !== total} onClick={() => quiz.mutate()} className="h-10 rounded-xl bg-blue-600 font-bold">{quiz.isPending ? "Menilai..." : "Kirim jawaban"}</Button>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function StudentHome({ user }: { user: User }) {
  const { materials, progress } = useLearning();
  const [open, setOpen] = useState<Material | null>(null);
  const total = progress.total_materials || materials.length;
  const percent = total ? Math.round((progress.completed_count / total) * 100) : 0;
  const done = Object.keys(progress.quiz_scores).length;
  return (
    <>
      <PageHeader title={`Halo, ${user.display_name.split(" ")[0]}!`} copy="Lanjutkan belajar Berpikir Komputasional hari ini." pill={`Siswa · ${user.class_name ?? "X TKJ"}`} pillClass={STUDENT_PILL} />
      <section data-testid="student-stats" className="grid gap-4 sm:grid-cols-3">
        <div data-testid="stat-progress" className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-[13px] font-semibold text-slate-600">Progres belajar</p><p className="mt-2 text-3xl font-extrabold">{percent}%</p><div className="mt-3 h-2 rounded-full bg-slate-200"><div className="h-2 rounded-full bg-blue-600 transition-[width] duration-700" style={{ width: `${percent}%` }} /></div></div>
        <div data-testid="stat-exercises" className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-[13px] font-semibold text-slate-600">Latihan dikerjakan</p><p className="mt-2 text-3xl font-extrabold">{done} dari {total}</p></div>
        <div data-testid="stat-best-score" className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-[13px] font-semibold text-slate-600">Nilai terbaik</p><p className="mt-2 text-3xl font-extrabold">{done ? progress.best_score : "-"}</p></div>
      </section>
      <h2 className="mb-3.5 mt-8 text-lg font-extrabold">Bagian materi</h2>
      <MaterialList materials={materials} progress={progress} onOpen={setOpen} />
      <Link data-testid="student-chat-cta" to="/app/chat" className="mt-7 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-blue-600 px-6 py-5 text-white transition-transform hover:-translate-y-0.5">
        <span><span className="block text-[17px] font-extrabold">Bingung dengan materinya?</span><span className="block text-[13px] text-blue-100">Tanyakan kepada Asisten AI kapan saja.</span></span>
        <span className="flex h-[42px] items-center rounded-[10px] bg-white px-4 text-sm font-bold text-blue-700">Buka Asisten AI</span>
      </Link>
      {open && <MaterialReader key={open.id} material={open} onClose={() => setOpen(null)} />}
    </>
  );
}

export function StudentMaterials() {
  const { materials, progress } = useLearning();
  const [open, setOpen] = useState<Material | null>(null);
  return (
    <>
      <PageHeader title="Materi" copy="Baca setiap bagian Berpikir Komputasional, lalu kerjakan latihannya." pill="Siswa" pillClass={STUDENT_PILL} />
      <MaterialList materials={materials} progress={progress} onOpen={setOpen} showSummary />
      {open && <MaterialReader key={open.id} material={open} onClose={() => setOpen(null)} />}
    </>
  );
}

export function StudentHistory() {
  const { data = [], isError } = useQuery({ queryKey: ["attempts"], queryFn: () => apiGet<QuizAttempt[]>("/learning/attempts"), retry: false });
  const rows = isError ? [] : data;
  return (
    <>
      <PageHeader title="Riwayat Nilai" copy="Semua percobaan latihan yang pernah kamu kerjakan." pill="Siswa" pillClass={STUDENT_PILL} />
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table data-testid="history-table" className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-700"><tr><th className="px-5 py-3.5">Bagian materi</th><th className="px-5 py-3.5">Nilai</th><th className="px-5 py-3.5">Waktu</th></tr></thead>
            <tbody>
              {rows.map((a) => (
                <tr data-testid={`history-row-${a.id}`} key={a.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-5 py-3 font-bold">{a.material_title}</td>
                  <td className="px-5 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${a.score >= 80 ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{a.score}</span></td>
                  <td className="px-5 py-3 text-slate-600">{new Date(a.created_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}</td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td data-testid="history-empty" colSpan={3} className="px-5 py-10 text-center text-slate-500">Belum ada latihan yang dikerjakan.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function RichText({ text }: { text: string }) {
  const clean = text.replace(/^#{1,6}\s*/gm, "").replace(/^\s*\*\s+/gm, "• ").replace(/^\s*-\s+/gm, "• ");
  return <>{clean.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith("**") && part.endsWith("**") && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : <span key={i}>{part.replace(/\*/g, "")}</span>))}</>;
}

export function StudentChat() {
  const qc = useQueryClient();
  const history = useQuery({ queryKey: ["chat-history"], queryFn: () => apiGet<ChatMessage[]>("/chat/history"), retry: false });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (history.data) setMessages(history.data); }, [history.data]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [messages]);

  const send = async (preset?: string) => {
    const content = (preset ?? input).trim();
    if (!content || sending) return;
    setInput("");
    const stamp = Date.now(); const assistantId = `local-assistant-${stamp}`;
    setMessages((cur) => [...cur, { id: `local-user-${stamp}`, role: "user", content, created_at: new Date().toISOString() }, { id: assistantId, role: "assistant", content: "", created_at: new Date().toISOString() }]);
    setSending(true);
    const append = (text: string) => setMessages((cur) => cur.map((m) => (m.id === assistantId ? { ...m, content: m.content + text } : m)));
    try {
      const res = await apiPostStream("/chat/message", { message: content });
      const reader = res.body?.getReader();
      if (!reader) throw new Error("stream unavailable");
      const decoder = new TextDecoder(); let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n"); buffer = events.pop() ?? "";
        for (const ev of events) {
          const line = ev.split("\n").find((l) => l.startsWith("data: "));
          if (!line) continue;
          const payload = JSON.parse(line.slice(6)) as { content?: string };
          if (payload.content) append(payload.content);
        }
      }
      void qc.invalidateQueries({ queryKey: ["chat-history"] });
    } catch (error) {
      append(errorText(error));
    } finally {
      setSending(false);
    }
  };
  const prompts = ["Jelaskan pengenalan pola", "Beri contoh algoritma sederhana"];

  return (
    <>
      <header className="mb-6"><h1 data-testid="page-title" className="text-3xl font-extrabold tracking-tight">Asisten AI</h1><p className="mt-1.5 text-sm text-slate-600">Tanyakan hal yang belum kamu pahami dari materi KKA. Jawaban disesuaikan dengan materi di website ini.</p></header>
      <div data-testid="chat-card" className="flex min-h-[560px] flex-col rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
        <div data-testid="chat-message-list" className="flex-1 space-y-4 overflow-y-auto pb-4" style={{ maxHeight: "60vh" }}>
          {messages.length === 0 && <div data-testid="chat-empty-state" className="flex h-full min-h-[300px] flex-col items-center justify-center text-center text-sm text-slate-500"><p className="text-base font-extrabold text-slate-800">Belum ada percakapan</p><p className="mt-1 max-w-sm">Mulai dengan salah satu pertanyaan di bawah, atau tulis pertanyaanmu sendiri tentang Berpikir Komputasional.</p></div>}
          {messages.map((m) => (
            <div data-testid={`chat-message-${m.role}`} key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${m.role === "user" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-800"}`}>{m.content ? (m.role === "assistant" ? <RichText text={m.content} /> : m.content) : <span className="animate-pulse text-slate-500">Asisten sedang menulis...</span>}</div>
            </div>
          ))}
          <div ref={endRef} />
        </div>
        <div data-testid="chat-prompt-list" className="mb-3 flex flex-wrap gap-2">
          {prompts.map((p, i) => <button type="button" data-testid={`chat-prompt-${i + 1}`} key={p} disabled={sending} onClick={() => void send(p)} className="rounded-full border border-slate-300 px-3.5 py-1.5 text-[13px] text-slate-700 transition-colors hover:border-blue-400 hover:text-blue-700">{p}</button>)}
        </div>
        <form className="flex gap-2.5" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <input data-testid="chat-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Tulis pertanyaanmu..." maxLength={1200} className="h-12 flex-1 rounded-xl border border-slate-300 px-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
          <Button data-testid="chat-send-button" type="submit" disabled={sending} className="h-12 rounded-xl bg-blue-600 px-6 font-bold hover:bg-blue-700 disabled:opacity-100">{sending ? "..." : "Kirim"}</Button>
        </form>
      </div>
      <Note>Asisten hanya menjawab materi KKA Berpikir Komputasional untuk Kelas X TKJ. Pertanyaan di luar materi ditolak dengan sopan.</Note>
    </>
  );
}
