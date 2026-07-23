import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ResumeAI — Multi-Agent Resume Intelligence Platform",
  description:
    "Explainable resume analysis, hybrid skill matching, and evidence-grounded ATS optimization using a LangGraph multi-agent pipeline.",
  keywords: "resume, AI, ATS, job application, skill gap, cover letter",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}
