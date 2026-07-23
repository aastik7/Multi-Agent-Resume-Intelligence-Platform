"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2, Circle, Loader2, AlertCircle, ArrowRight,
  Terminal
} from "lucide-react";
import { AnimatedGridPattern } from "@/components/ui/animated-grid-pattern";
import { cn } from "@/lib/utils";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type AgentStatus = "pending" | "running" | "done" | "error";

interface AgentCard {
  key: string;
  label: string;
  description: string;
  icon: string;
  status: AgentStatus;
  message?: string;
}

const AGENT_ORDER: Omit<AgentCard, "status">[] = [
  { key: "resume_parser", label: "Resume Parser", description: "Extracting skills, experience & education from your resume", icon: "📄" },
  { key: "jd_analyzer", label: "JD Analyzer", description: "Parsing job requirements and extracting ATS keywords", icon: "🔍" },
  { key: "web_researcher", label: "Web Researcher", description: "Searching Tavily for real-time market trends", icon: "🌐" },
  { key: "skill_gap_analyzer", label: "Skill Gap Analyzer", description: "Computing explainable exact + semantic alignment", icon: "📊" },
  { key: "resume_generator", label: "Resume Generator", description: "Rewriting with ATS-optimized language & STAR bullets", icon: "✍️" },
  { key: "cover_letter_generator", label: "Cover Letter Gen.", description: "Crafting a personalized tailored letter", icon: "📝" },
];

function AnalysisContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const jobId = searchParams.get("job_id");
  const eventSourceRef = useRef<EventSource | null>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);

  const [agents, setAgents] = useState<AgentCard[]>(AGENT_ORDER.map((a) => ({ ...a, status: "pending" })));
  const [logs, setLogs] = useState<string[]>([]);
  const [isDone, setIsDone] = useState(false);
  const [hasError, setHasError] = useState(false);

  const completedCount = agents.filter((a) => a.status === "done").length;
  const progress = Math.round((completedCount / agents.length) * 100);

  useEffect(() => {
    if (!jobId) { router.push("/"); return; }

    const es = new EventSource(`${API_URL}/api/stream/${jobId}`);
    eventSourceRef.current = es;

    es.onmessage = (e) => {
      const event = JSON.parse(e.data);
      const { event: evtType, agent, label, message, icon } = event;

      const time = new Date().toLocaleTimeString("en-US", { hour12: false });
      setLogs((prev) => [...prev, `[${time}] ${icon || "→"} ${label}: ${message}`]);

      if (evtType === "agent_start") setAgents((p) => p.map((a) => a.key === agent ? { ...a, status: "running", message } : a));
      else if (evtType === "agent_done") setAgents((p) => p.map((a) => a.key === agent ? { ...a, status: "done", message } : a));
      else if (evtType === "pipeline_done") { setIsDone(true); es.close(); }
      else if (evtType === "error") { setHasError(true); es.close(); }
    };

    return () => { es.close(); };
  }, [jobId, router]);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const runningAgent = agents.find((a) => a.status === "running");

  return (
    <div className="relative min-h-dvh bg-[#030712] overflow-x-hidden">
      <AnimatedGridPattern
        numSquares={30}
        maxOpacity={0.06}
        duration={4}
        className="text-indigo-400 [mask-image:radial-gradient(500px_circle_at_center,white,transparent)]"
      />
      <div className="pointer-events-none absolute inset-0 flex items-start justify-center">
        <div className="h-[300px] w-[600px] rounded-full bg-indigo-600/8 blur-[100px] -translate-y-1/3" />
      </div>

      <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 py-12">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-10 text-center"
        >
          <p className="mb-3 text-xs uppercase tracking-widest text-white/30 mono">
            job_id: <span className="text-indigo-400">{jobId?.slice(0, 12)}...</span>
          </p>
          <h1 className="text-3xl font-bold text-white sm:text-4xl">
            Running{" "}
            <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
              Pipeline
            </span>
          </h1>
          {runningAgent && (
            <motion.p
              key={runningAgent.key}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-2 text-sm text-white/40"
            >
              {runningAgent.icon} {runningAgent.message || runningAgent.description}
            </motion.p>
          )}
        </motion.div>

        {/* Progress */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-8 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5"
        >
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="text-white/40">{completedCount} / {agents.length} agents complete</span>
            <span className="font-semibold tabular-nums text-indigo-300">{progress}%</span>
          </div>
          <div className="progress-track">
            <motion.div
              className="progress-fill"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </motion.div>

        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          {/* Agent Cards */}
          <div className="space-y-3">
            {agents.map((agent, i) => (
              <motion.div
                key={agent.key}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.06, duration: 0.4 }}
                className={cn(
                  "flex items-center gap-4 rounded-xl border p-4 transition-all duration-500",
                  "border-white/[0.06] bg-white/[0.02]",
                  agent.status === "pending" && "agent-pending",
                  agent.status === "running" && "agent-running",
                  agent.status === "done" && "agent-done",
                  agent.status === "error" && "agent-error"
                )}
              >
                <div className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl transition-all",
                  agent.status === "running" && "ring-2 ring-indigo-500/30 ring-offset-1 ring-offset-transparent"
                )}>
                  {agent.status === "running" ? (
                    <motion.span
                      animate={{ scale: [1, 1.1, 1] }}
                      transition={{ duration: 1, repeat: Infinity }}
                    >
                      {agent.icon}
                    </motion.span>
                  ) : agent.icon}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-white/85">{agent.label}</p>
                    <div className="shrink-0">
                      {agent.status === "done" && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                      {agent.status === "running" && <Loader2 className="h-4 w-4 text-indigo-400 animate-spin" />}
                      {agent.status === "error" && <AlertCircle className="h-4 w-4 text-red-400" />}
                      {agent.status === "pending" && <Circle className="h-4 w-4 text-white/20" />}
                    </div>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-white/35">
                    {agent.status === "running" && agent.message ? agent.message : agent.description}
                  </p>
                  {agent.status === "running" && (
                    <div className="mt-2 progress-track">
                      <motion.div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500/60 to-purple-500/60"
                        initial={{ width: "0%" }}
                        animate={{ width: ["10%", "70%", "45%", "80%"] }}
                        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                      />
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>

          {/* Live Log Terminal */}
          <motion.div
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
            className="flex flex-col rounded-2xl border border-white/[0.06] bg-white/[0.02] overflow-hidden"
            style={{ maxHeight: "460px" }}
          >
            <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3">
              <Terminal className="h-3.5 w-3.5 text-white/30" />
              <span className="text-xs font-medium text-white/30 uppercase tracking-widest">Live Logs</span>
              <div className="ml-auto flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-1 mono" style={{ fontSize: "10.5px" }}>
              {logs.length === 0 && (
                <p className="text-white/20">Waiting for pipeline to start...</p>
              )}
              <AnimatePresence>
                {logs.map((log, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="text-white/40 leading-relaxed py-px border-b border-white/[0.03] last:border-0"
                  >
                    {log}
                  </motion.div>
                ))}
              </AnimatePresence>
              <div ref={logsEndRef} />
            </div>
          </motion.div>
        </div>

        {/* Done state */}
        <AnimatePresence>
          {isDone && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className="mt-10 text-center"
            >
              <div className="mx-auto mb-6 inline-block rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] px-8 py-6">
                <motion.p
                  initial={{ scale: 0.5 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 200 }}
                  className="text-3xl"
                >
                  🎉
                </motion.p>
                <p className="mt-2 font-semibold text-emerald-400">Analysis Complete!</p>
                <p className="mt-1 text-sm text-white/40">All 6 agents finished. Your results are ready.</p>
              </div>
              <button
                onClick={() => router.push(`/results?job_id=${jobId}`)}
                className="group inline-flex items-center gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/15 px-8 py-3.5 text-sm font-semibold text-indigo-300 transition-all duration-300 hover:bg-indigo-500/25 hover:shadow-[0_0_24px_rgba(99,102,241,0.2)]"
              >
                View Results
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>
            </motion.div>
          )}

          {hasError && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-10 text-center"
            >
              <div className="mx-auto mb-6 inline-block rounded-2xl border border-red-500/25 bg-red-500/[0.06] px-8 py-6">
                <p className="text-3xl">❌</p>
                <p className="mt-2 font-semibold text-red-400">Pipeline Error</p>
                <p className="mt-1 text-sm text-white/40">Check backend is running and API keys are set.</p>
              </div>
              <button
                onClick={() => router.push("/")}
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-8 py-3.5 text-sm font-semibold text-white/60 transition-all hover:bg-white/[0.08]"
              >
                Try Again
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function AnalysisPage() {
  return (
    <Suspense fallback={
      <div className="min-h-dvh bg-[#030712] flex items-center justify-center">
        <Loader2 className="h-8 w-8 text-indigo-400 animate-spin" />
      </div>
    }>
      <AnalysisContent />
    </Suspense>
  );
}
