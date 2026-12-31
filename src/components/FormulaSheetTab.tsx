import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Coins, GraduationCap, Sparkles, Target } from 'lucide-react';
import { triggerHaptic } from '../audio/haptics';
import { sfx } from '../audio/sfx';
import {
  generateTieredExamTask,
  type MathTask,
  type MathTaskOption,
} from '../math/taskGenerator';
import { KaTeXMath } from './KaTeXMath';

interface FormulaCard {
  discipline: 'linalg' | 'analysis';
  title: string;
  latex: string;
  tip: string;
}

const FORMULAS: FormulaCard[] = [
  // ── LINEARE ALGEBRA 1 ──────────────────────────────────────
  {
    discipline: 'linalg',
    title: '2×2 Determinante & Invertierbarkeit',
    latex: '\\det\\begin{pmatrix}a & b\\\\ c & d\\end{pmatrix} = ad - bc \\neq 0 \\iff \\exists\\, A^{-1}',
    tip: 'Ist det(A) = 0, kollabiert die Fläche auf 0 — die Matrix ist NICHT invertierbar.',
  },
  {
    discipline: 'linalg',
    title: 'Dreiecksmatrix (Determinante & Eigenwerte)',
    latex: '\\det\\begin{pmatrix}\\lambda_1 & *\\\\ 0 & \\lambda_2\\end{pmatrix} = \\lambda_1\\lambda_2',
    tip: 'Bei oberen/unteren Dreiecksmatrizen stehen alle Eigenwerte direkt auf der Hauptdiagonale!',
  },
  {
    discipline: 'linalg',
    title: 'Dimensionssatz (Rang + Kern)',
    latex: '\\dim\\ker(A) + \\mathrm{rg}(A) = n',
    tip: 'n ist die Spaltenzahl. Linear abhängige Zeilen reduzieren den Rang.',
  },
  {
    discipline: 'linalg',
    title: 'Skalarprodukt & Orthogonalität',
    latex: '\\langle u, v \\rangle = u_1 v_1 + u_2 v_2 = 0 \\iff u \\perp v',
    tip: 'Stehen zwei Vektoren im 90°-Winkel aufeinander, ist ihr Skalarprodukt genau 0.',
  },
  {
    discipline: 'linalg',
    title: 'Eigenwert-Gleichung & Spur',
    latex: 'Av = \\lambda v,\\quad \\mathrm{tr}(A) = \\sum \\lambda_i,\\quad \\det(A) = \\prod \\lambda_i',
    tip: 'Schnell-Check in der Klausur: Summe der Eigenwerte = Spur, Produkt = Determinante!',
  },
  {
    discipline: 'linalg',
    title: 'Rechenregeln für Matrizen',
    latex: '\\det(AB) = \\det(A)\\det(B),\\quad \\det(A^T) = \\det(A)',
    tip: 'Achtung: Im Allgemeinen gilt A · B ≠ B · A (nicht kommutativ!).',
  },

  // ── ANALYSIS 1 ─────────────────────────────────────────────
  {
    discipline: 'analysis',
    title: 'Geometrische Reihe',
    latex: '\\sum_{k=0}^{\\infty} a\\,q^k = \\frac{a}{1-q} \\quad (|q| < 1)',
    tip: 'Konvergiert genau für |q| < 1. Die harmonische Reihe Σ 1/n divergiert!',
  },
  {
    discipline: 'analysis',
    title: 'Monotoniekriterium für Folgen',
    latex: 'a_n \\uparrow \\;\\land\\; a_n \\le M \\implies \\exists \\lim_{n\\to\\infty} a_n',
    tip: 'Jede monoton wachsende und nach oben beschränkte Folge konvergiert.',
  },
  {
    discipline: 'analysis',
    title: 'Zwischenwertsatz (ZWS)',
    latex: 'f \\text{ stetig},\\; f(a) < 0 < f(b) \\implies \\exists\\, c \\in (a,b): f(c)=0',
    tip: 'Vorzeichenwechsel bei stetiger Funktion garantiert eine Nullstelle dazwischen.',
  },
  {
    discipline: 'analysis',
    title: 'Ableitung, Kettenregel & Extrema',
    latex: "(g\\circ f)'(x) = g'(f(x))\\cdot f'(x),\\quad f'(x^*) = 0",
    tip: 'Jede differenzierbare Funktion ist stetig (aber |x| ist stetig und nicht diffbar!).',
  },
  {
    discipline: 'analysis',
    title: "Regel von L'Hôpital (0/0 oder ∞/∞)",
    latex: "\\lim_{x\\to x_0} \\frac{f(x)}{g(x)} = \\lim_{x\\to x_0} \\frac{f'(x)}{g'(x)}",
    tip: 'Merke: sin(kx)/x → k und (e^(kx) − 1)/x → k für x → 0!',
  },
  {
    discipline: 'analysis',
    title: 'Euler-Identität',
    latex: 'e^{i\\pi} + 1 = 0',
    tip: 'Folgt aus e^(ix) = cos(x) + i·sin(x) für x = π.',
  },
];

interface FormulaSheetTabProps {
  weaknessLog?: Record<string, number>;
  onCrackWeakness?: (tag: string, goldReward: number) => void;
}

export const FormulaSheetTab: React.FC<FormulaSheetTabProps> = ({
  weaknessLog = {},
  onCrackWeakness,
}) => {
  const [filter, setFilter] = useState<'all' | 'linalg' | 'analysis'>('all');
  const [activeDrillTag, setActiveDrillTag] = useState<string | null>(null);
  const [drillTask, setDrillTask] = useState<MathTask | null>(null);
  const [drillFeedback, setDrillFeedback] = useState<{
    correct: boolean;
    chosenId: string;
    goldEarned: number;
  } | null>(null);

  const weaknessEntries = Object.entries(weaknessLog)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  const startDrill = (tag?: string) => {
    sfx.playCardSnap();
    triggerHaptic('tap');
    const task = generateTieredExamTask('exam', tag);
    setActiveDrillTag(tag ?? task.diagnosticTag ?? 'Klausur-Drill');
    setDrillTask(task);
    setDrillFeedback(null);
  };

  const handleDrillAnswer = (opt: MathTaskOption) => {
    if (!drillTask || drillFeedback) return;
    const correct = opt.isCorrect;
    if (correct) {
      sfx.playConvergenceChime();
      triggerHaptic('crit');
      const reward = 25;
      if (activeDrillTag && onCrackWeakness) {
        onCrackWeakness(activeDrillTag, reward);
      }
      setDrillFeedback({ correct: true, chosenId: opt.id, goldEarned: reward });
    } else {
      sfx.playSingularBuzz();
      triggerHaptic('error');
      setDrillFeedback({ correct: false, chosenId: opt.id, goldEarned: 0 });
    }
  };

  const shown = filter === 'all' ? FORMULAS : FORMULAS.filter((f) => f.discipline === filter);

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto px-4 py-3.5">
      {/* ── SCHWACHSTELLEN-DRILL (TARGETED KLAUSUR TRAINING) ───────── */}
      <div className="app-surface rounded-3xl border-2 border-[#E9D5FF] bg-gradient-to-b from-[#FAF5FF] to-white p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Target className="h-4 w-4 text-[#9333EA]" />
            <span className="font-display text-sm font-extrabold text-[#0F172A]">
              Schwachstellen-Drill
            </span>
          </div>
          <span className="flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#B45309]">
            <Coins className="h-3 w-3" /> +25 Gold
          </span>
        </div>

        {drillTask ? (
          <div className="mt-2.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#9333EA] px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-white">
                {activeDrillTag}
              </span>
              <button
                type="button"
                onClick={() => {
                  setDrillTask(null);
                  setDrillFeedback(null);
                }}
                className="font-display text-[11px] font-bold text-[#64748B] hover:text-[#0F172A]"
              >
                Schließen
              </button>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3 text-center">
              <p className="font-display text-xs font-extrabold text-[#0F172A]">
                {drillTask.prompt}
              </p>
              <div className="mt-1.5 overflow-x-auto text-sm text-[#0F172A]">
                <KaTeXMath latex={drillTask.formulaLatex} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {drillTask.options.map((opt) => {
                const isChosen = drillFeedback?.chosenId === opt.id;
                let cls = 'btn-3d-white text-[#0F172A]';
                if (drillFeedback) {
                  if (opt.isCorrect) cls = 'btn-3d-green text-white';
                  else if (isChosen) cls = 'btn-3d-red text-white';
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(drillFeedback)}
                    onClick={() => handleDrillAnswer(opt)}
                    className={`btn-3d ${cls} flex min-h-[42px] items-center justify-center rounded-xl px-2 py-1.5 text-xs font-extrabold`}
                  >
                    <KaTeXMath latex={opt.latex} />
                  </button>
                );
              })}
            </div>

            {drillFeedback && (
              <div className="space-y-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                <div
                  className={`flex items-center gap-1.5 font-display text-xs font-extrabold ${
                    drillFeedback.correct ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {drillFeedback.correct ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Schwachstelle geknackt! +{drillFeedback.goldEarned} Gold erhalten.
                    </>
                  ) : (
                    <span>Noch nicht ganz — schau dir den Rechenweg an:</span>
                  )}
                </div>

                {/* Full KaTeX Solution Steps */}
                <div className="space-y-1">
                  {(drillTask.solutionSteps ?? [drillTask.explanationLatex]).map((step, i) => (
                    <div
                      key={i}
                      className="overflow-x-auto rounded-lg bg-white px-2 py-1 text-[11px] text-[#0F172A] border border-[#E2E8F0]"
                    >
                      <span className="mr-1.5 font-mono text-[10px] font-extrabold text-[#9333EA]">
                        {i + 1}.
                      </span>
                      <KaTeXMath latex={step} />
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => startDrill(activeDrillTag ?? undefined)}
                  className="btn-3d btn-3d-violet w-full rounded-xl py-2 font-display text-xs font-extrabold"
                >
                  Nächste Aufgabe üben
                </button>
              </div>
            )}
          </div>
        ) : weaknessEntries.length > 0 ? (
          <div className="mt-2.5 space-y-2">
            <p className="text-[11px] font-semibold text-[#475569]">
              Verfehlte Klausur-Themen aus deinen Duellen — knacke sie gezielt für Bonus-Gold:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {weaknessEntries.map(([tag, count]) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => startDrill(tag)}
                  className="btn-3d btn-3d-white flex items-center gap-1.5 rounded-xl border-[#FECACA] bg-[#FFF1F2] px-2.5 py-1.5 font-display text-xs font-extrabold text-[#991B1B]"
                >
                  <GraduationCap className="h-3.5 w-3.5 text-[#DC2626]" />
                  <span>{tag}</span>
                  <span className="rounded-full bg-[#EF4444] px-1.5 py-0.2 font-mono text-[9.5px] text-white">
                    ×{count}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold text-[#475569]">
              Aktuell keine offenen Schwachstellen! Starte einen freien Klausur-Drill für +25 Gold.
            </p>
            <button
              type="button"
              onClick={() => startDrill()}
              className="btn-3d btn-3d-violet flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 font-display text-xs font-extrabold"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Drill
            </button>
          </div>
        )}
      </div>

      {/* ── FORMELSAMMLUNG ─────────────────────────────────────────── */}
      <div className="app-surface flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3 py-2.5">
        <span className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[#0F172A]">
          <BookOpen className="h-4 w-4 text-[#9333EA]" /> Formelsammlung
        </span>
        <div className="flex shrink-0 gap-1">
          {(['all', 'linalg', 'analysis'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-xl px-2 py-1 font-display text-[11px] font-extrabold transition ${
                filter === f
                  ? 'bg-[#1CB0F6] text-white shadow-sm'
                  : 'bg-[#F1F5F9] text-[#64748B]'
              }`}
            >
              {f === 'all' ? 'Alle' : f === 'linalg' ? 'LinAlg' : 'Analysis'}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5 pb-2">
        {shown.map((card) => (
          <div
            key={card.title}
            className="app-surface rounded-2xl p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-xs font-extrabold text-[#0F172A]">
                {card.title}
              </h4>
              <span
                className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[9.5px] font-extrabold uppercase text-white ${
                  card.discipline === 'linalg' ? 'bg-[#1CB0F6]' : 'bg-[#FF9600]'
                }`}
              >
                {card.discipline === 'linalg' ? 'LinAlg 1' : 'Analysis 1'}
              </span>
            </div>
            <div className="mt-2 overflow-x-auto rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-center text-sm text-[#0F172A]">
              <KaTeXMath latex={card.latex} />
            </div>
            <p className="mt-2 text-[11px] font-semibold leading-snug text-[#475569]">
              {card.tip}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
