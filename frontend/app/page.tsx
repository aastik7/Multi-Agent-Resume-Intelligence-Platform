"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useDropzone } from "react-dropzone";
import { motion, AnimatePresence } from "framer-motion";
import {
  Upload, FileText, Briefcase, ChevronRight, Brain,
  BarChart3, Zap, X, ArrowRight, Cpu, Globe,
  Sparkles, Check, FileSearch,
} from "lucide-react";
import { AnimatedGridPattern } from "@/components/ui/animated-grid-pattern";
import { AnimatedGradientText } from "@/components/ui/animated-gradient-text";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import { WordFadeIn } from "@/components/ui/word-fade-in";
import { cn } from "@/lib/utils";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/* ── Bento feature data ── */
const FEATURES = [
  {
    icon: Brain,
    name: "6-Agent LangGraph Pipeline",
    description: "Sequential StateGraph orchestrating specialized agents — from parsing to generation — each reading from shared TypedDict state.",
    gradient: "from-violet-500/20 to-indigo-500/20",
    border: "border-violet-500/20",
    iconColor: "text-violet-400",
    col: "col-span-2",
  },
  {
    icon: Globe,
    name: "Real-Time Tavily Search",
    description: "Live market trends & in-demand skills fetched per analysis.",
    gradient: "from-cyan-500/20 to-blue-500/20",
    border: "border-cyan-500/20",
    iconColor: "text-cyan-400",
    col: "col-span-1",
  },
  {
    icon: BarChart3,
    name: "Explainable Hybrid Scoring",
    description: "Exact matches plus MiniLM embeddings detect semantic overlap, with an auditable required-vs-preferred score breakdown.",
    gradient: "from-emerald-500/20 to-teal-500/20",
    border: "border-emerald-500/20",
    iconColor: "text-emerald-400",
    col: "col-span-1",
  },
  {
    icon: Zap,
    name: "ATS-Optimized Output",
    description: "Evidence-grounded STAR-style bullets, truthful JD keyword alignment, and editable resume + cover letter output.",
    gradient: "from-amber-500/20 to-orange-500/20",
    border: "border-amber-500/20",
    iconColor: "text-amber-400",
    col: "col-span-1",
  },
  {
    icon: Cpu,
    name: "Gemini & OpenAI",
    description: "Switch LLMs via a single env var. No code changes needed.",
    gradient: "from-pink-500/20 to-rose-500/20",
    border: "border-pink-500/20",
    iconColor: "text-pink-400",
    col: "col-span-1",
  },
];

/* ── Agent pipeline steps ── */
const PIPELINE_STEPS = [
  { icon: "📄", label: "Resume Parser" },
  { icon: "🔍", label: "JD Analyzer" },
  { icon: "🌐", label: "Web Researcher" },
  { icon: "📊", label: "Skill Gap Analyzer" },
  { icon: "✍️", label: "Resume Generator" },
  { icon: "📝", label: "Cover Letter Gen." },
];

export default function HomePage() {
  const router = useRouter();
  const [resumeText, setResumeText] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeStep, setActiveStep] = useState<number | null>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      setUploadedFile(acceptedFiles[0]);
      setResumeText("");
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"], "text/plain": [".txt"] },
    maxFiles: 1,
  });

  const handleAnalyze = async () => {
    if (!resumeText.trim() && !uploadedFile) {
      setError("Please provide your resume — paste the text or upload a file.");
      return;
    }
    if (!jobDescription.trim()) {
      setError("Please paste the job description.");
      return;
    }
    setError("");
    setIsLoading(true);

    // Animate pipeline steps
    for (let i = 0; i < PIPELINE_STEPS.length; i++) {
      await new Promise((r) => setTimeout(r, 160));
      setActiveStep(i);
    }

    try {
      const formData = new FormData();
      formData.append("job_description", jobDescription);
      if (uploadedFile) formData.append("resume_file", uploadedFile);
      else formData.append("resume_text", resumeText);

      const res = await fetch(`${API_URL}/api/analyze`, { method: "POST", body: formData });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Failed to start analysis.");
      }
      const data = await res.json();
      router.push(`/analysis?job_id=${data.job_id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Backend not responding. Is it running?");
      setIsLoading(false);
      setActiveStep(null);
    }
  };

  return (
    <div className="relative min-h-dvh bg-[#030712] overflow-x-hidden">
      {/* ── Animated background ── */}
      <AnimatedGridPattern
        numSquares={40}
        maxOpacity={0.08}
        duration={3}
        className="text-indigo-400 [mask-image:radial-gradient(600px_circle_at_center,white,transparent)]"
      />

      {/* ── Radial glow at top ── */}
      <div className="pointer-events-none absolute inset-0 flex items-start justify-center">
        <div className="h-[400px] w-[800px] rounded-full bg-indigo-600/10 blur-[120px] -translate-y-1/2" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        {/* ── Nav ── */}
        <nav className="flex items-center justify-between py-6">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 ring-1 ring-indigo-500/30">
              <Sparkles className="h-4 w-4 text-indigo-400" />
            </div>
            <span className="font-semibold text-sm text-white/90">ResumeAI</span>
          </div>
          <div className="flex items-center gap-1 text-xs text-white/40 mono">
            FastAPI · LangGraph · Next.js
          </div>
        </nav>

        {/* ── Hero ── */}
        <section className="pt-16 pb-12 text-center">
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mb-6 flex justify-center"
          >
            <AnimatedGradientText>
              <FileSearch className="mr-2 inline h-3.5 w-3.5 text-indigo-300" />
              <span className="text-xs text-white/80">
                6-Agent LangGraph Pipeline · Real-time SSE Streaming
              </span>
            </AnimatedGradientText>
          </motion.div>

          <WordFadeIn
            words="Multi-Agent Resume Intelligence"
            delay={0.08}
            className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl text-white leading-[1.1] tracking-tight"
          />

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.5 }}
            className="mx-auto mt-5 max-w-xl text-[15px] leading-relaxed text-white/50"
          >
            Paste your resume + job description. Six specialized AI agents analyze,
            research, score, and rewrite — generating ATS-optimized output in under a minute.
          </motion.p>

          {/* Pipeline steps indicator */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-1.5"
          >
            {PIPELINE_STEPS.map((step, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <motion.div
                  animate={activeStep === i ? { scale: [1, 1.15, 1], opacity: [0.5, 1, 0.7] } : {}}
                  transition={{ duration: 0.4 }}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs transition-all duration-300",
                    activeStep !== null && activeStep > i
                      ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-400"
                      : activeStep === i
                      ? "bg-indigo-500/20 border border-indigo-500/40 text-indigo-300"
                      : "bg-white/[0.04] border border-white/10 text-white/40"
                  )}
                >
                  <span>{step.icon}</span>
                  <span>{step.label}</span>
                  {activeStep !== null && activeStep > i && <Check className="h-2.5 w-2.5" />}
                </motion.div>
                {i < PIPELINE_STEPS.length - 1 && (
                  <ChevronRight className="h-3 w-3 text-white/20" />
                )}
              </div>
            ))}
          </motion.div>
        </section>

        {/* ── Input Card ── */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="mb-16 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-6 shadow-2xl shadow-black/40 backdrop-blur-xl"
        >
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Resume Input */}
            <div className="flex flex-col gap-3">
              <label className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-white/40">
                <FileText className="h-3.5 w-3.5" />
                Your Resume
              </label>

              {/* Dropzone */}
              <div
                {...getRootProps()}
                className={cn(
                  "dropzone-21st flex min-h-[100px] flex-col items-center justify-center gap-2 p-5 text-center",
                  isDragActive && "drag-active",
                  uploadedFile && "border-emerald-500/40 bg-emerald-500/[0.04]"
                )}
              >
                <input {...getInputProps()} />
                {uploadedFile ? (
                  <div className="flex items-center gap-3 w-full">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 ring-1 ring-emerald-500/25">
                      <FileText className="h-4 w-4 text-emerald-400" />
                    </div>
                    <div className="flex-1 text-left min-w-0">
                      <p className="truncate text-sm font-medium text-emerald-400">{uploadedFile.name}</p>
                      <p className="text-xs text-white/30">{(uploadedFile.size / 1024).toFixed(1)} KB</p>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); setUploadedFile(null); }}
                      className="shrink-0 rounded-md p-1 hover:bg-red-500/15 transition-colors"
                    >
                      <X className="h-3.5 w-3.5 text-white/40" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
                      <Upload className="h-4 w-4 text-white/40" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white/60">
                        {isDragActive ? "Drop your resume here" : "Drop PDF or TXT"}
                      </p>
                      <p className="text-xs text-white/30">or click to browse</p>
                    </div>
                  </>
                )}
              </div>

              {/* Divider */}
              <div className="flex items-center gap-3">
                <div className="sep flex-1" />
                <span className="text-xs text-white/25">or paste text</span>
                <div className="sep flex-1" />
              </div>

              <textarea
                className="input-21st"
                style={{ height: "192px" }}
                placeholder="Paste your resume text here..."
                value={resumeText}
                onChange={(e) => { setResumeText(e.target.value); if (e.target.value) setUploadedFile(null); }}
                disabled={!!uploadedFile}
              />
            </div>

            {/* Job Description */}
            <div className="flex flex-col gap-3">
              <label className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-white/40">
                <Briefcase className="h-3.5 w-3.5" />
                Job Description
              </label>
              <textarea
                className="input-21st flex-1"
                style={{ height: "340px" }}
                placeholder={`Paste the full job description here...\n\nInclude requirements, responsibilities, and preferred qualifications for best results.`}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
              />
            </div>
          </div>

          {/* Error */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="mt-4 flex items-center gap-2 rounded-xl border border-red-500/25 bg-red-500/[0.08] px-4 py-3 text-sm text-red-400"
              >
                <X className="h-4 w-4 shrink-0" />
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          {/* CTA */}
          <div className="mt-5 flex items-center justify-between gap-4">
            <p className="text-xs text-white/25">
              ⚡ ~30–60 seconds · 6 agents run sequentially
            </p>
            <ShimmerButton
              onClick={handleAnalyze}
              disabled={isLoading}
              background="rgba(99, 102, 241, 0.15)"
              shimmerColor="#c4b5fd"
              borderRadius="12px"
              className="h-11 px-7 text-sm font-semibold text-indigo-200 border-indigo-500/30 hover:border-indigo-400/50 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <div className="h-4 w-4 rounded-full border-2 border-indigo-400/30 border-t-indigo-400 animate-spin" />
                  Starting pipeline...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Analyze My Resume
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </ShimmerButton>
          </div>
        </motion.div>

        {/* ── Bento Features Grid ── */}
        <section className="mb-20">
          <motion.h2
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.9 }}
            className="mb-6 text-center text-xs uppercase tracking-[0.2em] text-white/30"
          >
            How it works
          </motion.h2>

          <div className="grid grid-cols-3 gap-3">
            {FEATURES.map((feat, i) => {
              const Icon = feat.icon;
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.9 + i * 0.08, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  className={cn(
                    "glass glass-hover relative overflow-hidden rounded-2xl p-5",
                    feat.col
                  )}
                >
                  {/* gradient bg */}
                  <div className={cn("pointer-events-none absolute inset-0 bg-gradient-to-br opacity-60", feat.gradient)} />

                  <div className="relative z-10">
                    <div className={cn("mb-3 flex h-9 w-9 items-center justify-center rounded-xl border bg-white/[0.05]", feat.border)}>
                      <Icon className={cn("h-4 w-4", feat.iconColor)} />
                    </div>
                    <h3 className="mb-1.5 text-sm font-semibold text-white/90">{feat.name}</h3>
                    <p className="text-xs leading-relaxed text-white/40">{feat.description}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* ── Footer ── */}
        <footer className="pb-10 text-center text-xs text-white/20">
          Multi-Agent Resume Intelligence Platform · LangGraph · FastAPI · Next.js
        </footer>
      </div>
    </div>
  );
}
