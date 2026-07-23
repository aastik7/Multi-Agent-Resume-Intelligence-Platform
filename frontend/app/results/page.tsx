"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Download, Copy, Check, ArrowLeft, ChevronDown, ChevronUp,
  Loader2, AlertCircle, TrendingUp, Target, Globe, FileText,
  Mail, CheckCircle2, XCircle, AlertTriangle,
} from "lucide-react";
import { NumberTicker } from "@/components/ui/number-ticker";
import { AnimatedGridPattern } from "@/components/ui/animated-grid-pattern";
import { cn } from "@/lib/utils";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface SkillAnalysis {
  fit_score: number;
  matched_skills: string[];
  missing_skills: string[];
  missing_preferred?: string[];
  alignment_insights: string[];
  partial_matches?: {
    jd_skill: string;
    candidate_skill: string;
    score: number;
    match_method?: "exact" | "semantic";
  }[];
  score_breakdown?: {
    required: { matched: number; total: number; coverage: number; weight: number };
    preferred: { matched: number; total: number; coverage: number; weight: number };
  };
  semantic_threshold?: number;
}

interface Results {
  job_id: string;
  parsed_resume: Record<string, unknown>;
  parsed_jd: Record<string, unknown>;
  research_insights: {
    market_trends: string[];
    in_demand_skills: string[];
    role_context: string;
    sources: string[];
  };
  skill_analysis: SkillAnalysis;
  optimized_resume: string;
  cover_letter: string;
  completed_agents: string[];
  errors: string[];
}

/* ── Copy Button ── */
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all duration-200 hover:scale-105 active:scale-95",
        copied
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
          : "border-white/10 bg-white/[0.04] text-white/50 hover:border-white/20 hover:text-white/70"
      )}
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {copied ? "Copied!" : "Copy"}
    </button>
  );
}

/* ── Score Ring ── */
function ScoreRing({ score }: { score: number }) {
  const r = 52;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (score / 100) * circumference;
  const color = score >= 75 ? "#10b981" : score >= 50 ? "#f59e0b" : "#ef4444";
  const label = score >= 75 ? "Strong Match" : score >= 50 ? "Good Match" : "Needs Work";

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative h-36 w-36">
        <svg className="h-full w-full" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
          <motion.circle
            cx="60" cy="60" r={r} fill="none"
            stroke={color} strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
            className="score-ring"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold tabular-nums" style={{ color }}>
            <NumberTicker value={score} delay={0.3} />
          </span>
          <span className="text-xs text-white/30">/ 100</span>
        </div>
      </div>
      <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ background: `${color}20`, color, border: `1px solid ${color}40` }}>
        {label}
      </span>
    </div>
  );
}

/* ── Collapsible Section ── */
function Section({
  title, icon, children, defaultOpen = false, badge,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  badge?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-white/[0.07] bg-white/[0.02] overflow-hidden"
    >
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-white/[0.02]"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.06]">
            {icon}
          </div>
          <span className="text-sm font-semibold text-white/85">{title}</span>
          {badge && (
            <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-xs text-indigo-400">
              {badge}
            </span>
          )}
        </div>
        {open ? <ChevronUp className="h-4 w-4 shrink-0 text-white/25" /> : <ChevronDown className="h-4 w-4 shrink-0 text-white/25" />}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="border-t border-white/[0.05] px-5 pb-5 pt-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function ResultsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const jobId = searchParams.get("job_id");

  const [results, setResults] = useState<Results | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [resumeEdited, setResumeEdited] = useState("");
  const [coverEdited, setCoverEdited] = useState("");

  useEffect(() => {
    if (!jobId) { router.push("/"); return; }

    const fetchResults = async () => {
      try {
        const res = await fetch(`${API_URL}/api/results/${jobId}`);
        if (!res.ok) {
          if (res.status === 404) { setTimeout(fetchResults, 3000); return; }
          throw new Error("Failed to fetch results.");
        }
        const data = await res.json();
        setResults(data);
        setResumeEdited(data.optimized_resume || "");
        setCoverEdited(data.cover_letter || "");
        setLoading(false);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : "Failed to load results.");
        setLoading(false);
      }
    };

    fetchResults();
  }, [jobId, router]);

  const downloadText = (text: string, name: string) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = name;
    a.click();
  };

  if (loading) return (
    <div className="min-h-dvh bg-[#030712] flex flex-col items-center justify-center gap-4">
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-indigo-500/20 blur-xl" />
        <Loader2 className="relative h-10 w-10 text-indigo-400 animate-spin" />
      </div>
      <p className="text-sm text-white/40">Loading your results...</p>
    </div>
  );

  if (error) return (
    <div className="min-h-dvh bg-[#030712] flex flex-col items-center justify-center gap-4">
      <AlertCircle className="h-10 w-10 text-red-400" />
      <p className="font-semibold text-red-400">{error}</p>
      <button onClick={() => router.push("/")} className="rounded-xl border border-white/10 px-6 py-3 text-sm text-white/60 hover:bg-white/[0.04]">Go Home</button>
    </div>
  );

  if (!results) return null;

  const sa = results.skill_analysis;
  const jd = results.parsed_jd as Record<string, unknown>;
  const ri = results.research_insights;
  const score = Math.round(sa?.fit_score || 0);

  return (
    <div className="relative min-h-dvh bg-[#030712]">
      <AnimatedGridPattern numSquares={25} maxOpacity={0.05} className="text-indigo-400 [mask-image:radial-gradient(800px_circle_at_top_center,white,transparent)]" />
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 h-[250px] w-[700px] rounded-full bg-indigo-600/8 blur-[100px]" />

      <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 py-12">
        {/* Header */}
        <div className="mb-10 flex items-center justify-between">
          <button
            onClick={() => router.push("/")}
            className="group inline-flex items-center gap-2 text-sm text-white/40 transition-colors hover:text-white/70"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
            New Analysis
          </button>
          <div className="text-right">
            <p className="mono text-xs text-indigo-400">{jobId?.slice(0, 8)}...</p>
            <p className="text-xs text-white/25">{results.completed_agents.length}/6 agents</p>
          </div>
        </div>

        <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="mb-2">
          <h1 className="text-3xl font-bold text-white sm:text-4xl">
            Analysis{" "}
            <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
              Results
            </span>
          </h1>
          <p className="mt-1.5 text-sm text-white/40">
            <span className="text-white/60 font-medium">{(jd.job_title as string) || "Target Role"}</span>
            {jd.company ? <span className="text-white/30"> · {String(jd.company)}</span> : ""}
            {jd.industry ? <span className="text-white/20"> · {String(jd.industry)}</span> : ""}
          </p>
        </motion.div>

        {results.errors.length > 0 && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] px-4 py-3 text-sm text-amber-400">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {results.errors.join(" · ")}
          </div>
        )}

        <div className="sep my-8" />

        {/* ── Score + Skills ── */}
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          {/* Score */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
            className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.07] bg-white/[0.02] p-6"
          >
            <p className="mb-4 text-xs uppercase tracking-widest text-white/30">Skill Alignment</p>
            <ScoreRing score={score} />
            {sa?.score_breakdown && (
              <div className="mt-4 w-full space-y-1.5 border-t border-white/[0.06] pt-3 text-[11px]">
                {sa.score_breakdown.required.total > 0 && (
                  <div className="flex justify-between text-white/35">
                    <span>Required · {sa.score_breakdown.required.weight}% weight</span>
                    <span className="tabular-nums text-white/55">
                      {sa.score_breakdown.required.matched}/{sa.score_breakdown.required.total}
                    </span>
                  </div>
                )}
                {sa.score_breakdown.preferred.total > 0 && (
                  <div className="flex justify-between text-white/35">
                    <span>Preferred · {sa.score_breakdown.preferred.weight}% weight</span>
                    <span className="tabular-nums text-white/55">
                      {sa.score_breakdown.preferred.matched}/{sa.score_breakdown.preferred.total}
                    </span>
                  </div>
                )}
              </div>
            )}
          </motion.div>

          {/* Matched */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5"
          >
            <div className="mb-3 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <p className="text-sm font-semibold text-emerald-400">
                Matched <span className="text-emerald-400/60 font-normal">({sa?.matched_skills?.length || 0})</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(sa?.matched_skills || []).slice(0, 14).map((s) => (
                <span key={s} className="chip chip-green">{s}</span>
              ))}
              {!sa?.matched_skills?.length && <p className="text-xs text-white/25">No matches found</p>}
            </div>
          </motion.div>

          {/* Missing */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5"
          >
            <div className="mb-3 flex items-center gap-2">
              <XCircle className="h-4 w-4 text-red-400" />
              <p className="text-sm font-semibold text-red-400">
                Missing <span className="text-red-400/60 font-normal">({(sa?.missing_skills?.length || 0)})</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(sa?.missing_skills || []).slice(0, 10).map((s) => (
                <span key={s} className="chip chip-red">{s}</span>
              ))}
              {(sa?.missing_preferred || []).slice(0, 5).map((s) => (
                <span key={s} className="chip chip-orange">{s}</span>
              ))}
              {!sa?.missing_skills?.length && (
                <p className="text-xs text-emerald-400">All required skills matched! 🎉</p>
              )}
            </div>
          </motion.div>
        </div>

        {/* Alignment Insights */}
        {!!sa?.alignment_insights?.length && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="mb-4 rounded-2xl border border-purple-500/20 bg-purple-500/[0.04] p-5"
          >
            <div className="mb-4 flex items-center gap-2">
              <Target className="h-4 w-4 text-purple-400" />
              <p className="text-sm font-semibold text-purple-300">Alignment Insights</p>
            </div>
            <div className="space-y-2.5">
              {sa.alignment_insights.map((insight, i) => (
                <div key={i} className="flex gap-3 text-sm leading-relaxed text-white/50">
                  <span className="shrink-0 font-bold text-purple-400">{i + 1}.</span>
                  {insight}
                </div>
              ))}
            </div>
          </motion.div>
        )}

        <div className="space-y-3">
          {/* Web Research */}
          {ri && (
            <Section title="Market Research Insights" icon={<Globe className="h-4 w-4 text-cyan-400" />} badge="Tavily">
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <p className="mb-3 text-xs uppercase tracking-widest text-white/25">Market Trends</p>
                  <ul className="space-y-2">
                    {ri.market_trends?.map((t, i) => (
                      <li key={i} className="flex gap-2.5 text-sm text-white/45">
                        <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="mb-3 text-xs uppercase tracking-widest text-white/25">In-Demand Skills</p>
                  <div className="flex flex-wrap gap-1.5">
                    {ri.in_demand_skills?.map((s) => <span key={s} className="chip chip-cyan">{s}</span>)}
                  </div>
                  {ri.role_context && (
                    <p className="mt-4 text-xs leading-relaxed text-white/35">{ri.role_context}</p>
                  )}
                </div>
              </div>
            </Section>
          )}

          {/* Optimized Resume */}
          <Section
            title="ATS-Optimized Resume"
            icon={<FileText className="h-4 w-4 text-indigo-400" />}
            defaultOpen
            badge="Editable"
          >
            <div className="flex justify-end gap-2 mb-3">
              <CopyButton text={resumeEdited} />
              <button
                onClick={() => downloadText(resumeEdited, "optimized_resume.txt")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-white/50 transition-all hover:scale-105 hover:border-white/20 hover:text-white/70"
              >
                <Download className="h-3 w-3" />
                .txt
              </button>
            </div>
            <textarea
              className="input-21st mono"
              style={{ height: "480px", lineHeight: "1.75", fontSize: "12.5px" }}
              value={resumeEdited}
              onChange={(e) => setResumeEdited(e.target.value)}
            />
            <p className="mt-2 text-xs text-white/20">✏️ Editable inline — make tweaks before copying</p>
          </Section>

          {/* Cover Letter */}
          <Section
            title="Personalized Cover Letter"
            icon={<Mail className="h-4 w-4 text-emerald-400" />}
            defaultOpen
            badge="Editable"
          >
            <div className="flex justify-end gap-2 mb-3">
              <CopyButton text={coverEdited} />
              <button
                onClick={() => downloadText(coverEdited, "cover_letter.txt")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-white/50 transition-all hover:scale-105 hover:border-white/20 hover:text-white/70"
              >
                <Download className="h-3 w-3" />
                .txt
              </button>
            </div>
            <textarea
              className="input-21st"
              style={{ height: "380px", lineHeight: "1.85", fontSize: "13.5px" }}
              value={coverEdited}
              onChange={(e) => setCoverEdited(e.target.value)}
            />
            <p className="mt-2 text-xs text-white/20">✏️ Personalize before sending</p>
          </Section>
        </div>

        {/* Footer CTA */}
        <div className="mt-12 flex justify-center pb-12">
          <button
            onClick={() => router.push("/")}
            className="group inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-7 py-3 text-sm text-white/50 transition-all hover:border-white/15 hover:text-white/70"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
            Analyze Another Resume
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ResultsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-dvh bg-[#030712] flex items-center justify-center">
        <Loader2 className="h-8 w-8 text-indigo-400 animate-spin" />
      </div>
    }>
      <ResultsContent />
    </Suspense>
  );
}
