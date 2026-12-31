import React, { useState } from 'react';
import { BookOpen, Check, Flame, ScrollText, Target } from 'lucide-react';
import { triggerHaptic } from '../audio/haptics';
import { sfx } from '../audio/sfx';
import { generateBossMathTask, type BossMathTask } from '../math/bossMath';
import type { MathTaskOption } from '../math/taskGenerator';
import { KaTeXMath } from './KaTeXMath';

interface FormulaCard {
  discipline: 'linalg' | 'analysis';
  title: string;
  latex: string;
  tip: string;
}

const FORMULAS: FormulaCard[] = [
  {
    discipline: 'linalg',
    title: '3×3-Determinante (Laplace / Sarrus)',
    latex: '\\det(A) = \\sum_{j=1}^3 (-1)^{1+j} a_{1j}\\det(A_{1j}) \\neq 0 \\iff \\exists\\, A^{-1}',
    tip: 'Entwickle immer nach der Zeile oder Spalte mit den meisten Nullen. Achtung: det(A+B) ≠ det(A)+det(B)!',
  },
  {
    discipline: 'linalg',
    title: 'Dimensionssatz (Rang + Kern)',
    latex: '\\dim\\ker(A) + \\mathrm{rg}(A) = n \\quad (A \\in \\mathbb{R}^{m\\times n})',
    tip: 'Entscheidend ist die Spaltenanzahl n, nicht m. Jede Nullzeile nach Gauß reduziert den Rang.',
  },
  {
    discipline: 'linalg',
    title: 'Eigenwerte, Spur & Determinante',
    latex: '\\chi_A(\\lambda) = \\lambda^2 - \\mathrm{tr}(A)\\lambda + \\det(A) = 0',
    tip: 'λ = 0 ist genau dann Eigenwert, wenn A singulär ist (det(A) = 0).',
  },
  {
    discipline: 'linalg',
    title: 'Matrizen-Nullteiler & Nilpotenz',
    latex: 'A B = 0 \\not\\Rightarrow (A = 0 \\lor B = 0),\\quad \\begin{pmatrix}0&1\\\\0&0\\end{pmatrix}^2 = 0',
    tip: 'Kürzen (AB = AC ⇒ B = C) ist nur erlaubt, wenn A invertierbar ist!',
  },
  {
    discipline: 'analysis',
    title: "Regel von L'Hôpital (Strenge Prüfung)",
    latex: '\\lim_{x\\to x_0} \\frac{f(x)}{g(x)} = \\lim_{x\\to x_0} \\frac{f\'(x)}{g\'(x)} \\quad \\text{nur bei } \\frac{0}{0},\\; \\frac{\\infty}{\\infty}',
    tip: 'Prüfe vor JEDER Anwendung erneut auf 0/0 oder ∞/∞ — sonst liefert L’Hôpital ein falsches Ergebnis!',
  },
  {
    discipline: 'analysis',
    title: 'Zwischenwertsatz & Stetigkeit',
    latex: 'f \\in C([a,b]),\\; f(a)\\cdot f(b) < 0 \\implies \\exists\\, c\\in(a,b): f(c)=0',
    tip: 'Polstellen wie 1/x auf [−1,1] verletzen die Stetigkeit auf dem Intervall. |x| ist stetig, aber nicht diffbar bei 0.',
  },
  {
    discipline: 'analysis',
    title: 'Quotienten- & Leibniz-Kriterium',
    latex: 'q = \\lim_{n\\to\\infty}\\left|\\frac{a_{n+1}}{a_n}\\right| < 1 \\implies \\sum a_n \\text{ abs. konv.}',
    tip: 'Nullfolge (a_n → 0) ist nur NOTWENDIG, nicht hinreichend (Gegenbeispiel: harmonische Reihe Σ 1/n).',
  },
  {
    discipline: 'analysis',
    title: 'Produkt-, Kettenregel & Extrema',
    latex: "(u\\cdot v)' = u'v + uv',\\quad f'(x_0)=0 \\land f''(x_0) > 0 \\implies \\text{Min}",
    tip: 'Vergiss niemals die innere Ableitung bei e^(ax) oder sin(ax²)!',
  },
];

interface FormulaSheetTabProps {
  weaknessLog?: Record<string, number>;
  onCrackWeakness?: (tag: string) => void;
}

export const FormulaSheetTab: React.FC<FormulaSheetTabProps> = ({
  weaknessLog = {},
  onCrackWeakness,
}) => {
  const [filter, setFilter] = useState<'all' | 'linalg' | 'analysis'>('all');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [drillTask, setDrillTask] = useState<BossMathTask | null>(null);
  const [feedback, setFeedback] = useState<{ chosenId: string; correct: boolean } | null>(null);

  const weaknessEntries = Object.entries(weaknessLog)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  const startDrill = (tag?: string) => {
    sfx.playCardSnap();
    triggerHaptic('tap');
    const tier = tag ? 2 : 3;
    const task = generateBossMathTask(tier, 'mixed', tag);
    setActiveTag(tag ?? task.diagnosticTag);
    setDrillTask(task);
    setFeedback(null);
  };

  const handleAnswer = (opt: MathTaskOption) => {
    if (!drillTask || feedback) return;
    const correct = opt.isCorrect;
    setFeedback({ chosenId: opt.id, correct });
    if (correct) {
      sfx.playConvergenceChime();
      triggerHaptic('crit');
      if (activeTag && onCrackWeakness) {
        onCrackWeakness(activeTag);
      }
    } else {
      sfx.playSingularBuzz();
      triggerHaptic('error');
    }
  };

  const shown = filter === 'all' ? FORMULAS : FORMULAS.filter((f) => f.discipline === filter);

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto px-3.5 py-3">
      {/* ── SCHWACHSTELLEN-DRILL (VERFEHLTE KLAUSUR-AUFGABEN) ──────── */}
      <div className="iron-panel-blood p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Target className="h-4 w-4 text-[#E05252]" />
            <span className="font-display text-xs font-extrabold tracking-wider text-[#F3E7D0] uppercase">
              Grimoire · Schwachstellen
            </span>
          </div>
          <span className="font-mono text-[10px] font-bold text-[#E0B95F]">
            {weaknessEntries.length} offen
          </span>
        </div>

        {drillTask ? (
          <div className="mt-2.5 space-y-2.5">
            <div className="parchment-tablet space-y-2 p-3">
              <div className="flex items-center justify-between gap-2 border-b border-[#8A6D3B]/45 pb-1">
                <span className="bg-[#1C1611] px-2 py-0.5 font-mono text-[10px] font-bold text-[#E0B95F]">
                  {activeTag}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDrillTask(null);
                    setFeedback(null);
                  }}
                  className="font-display text-[10px] font-bold text-[#5C4426] uppercase hover:text-[#1C1611]"
                >
                  Schließen
                </button>
              </div>

              <p className="font-serif text-sm font-bold leading-snug text-[#1C1611]">
                {drillTask.prompt}
              </p>

              <div className="no-scrollbar overflow-x-auto border border-[#8A6D3B]/60 bg-[#F6F0E4] px-2.5 py-2 text-center text-sm text-[#1C1611]">
                <KaTeXMath latex={drillTask.formulaLatex} />
              </div>

              {drillTask.proofLines && drillTask.proofLines.length > 0 && (
                <div className="space-y-1 border border-[#8A6D3B]/60 bg-[#F3EBD9] p-2">
                  {drillTask.proofLines.map((line, idx) => (
                    <div key={idx} className="no-scrollbar overflow-x-auto text-[11.5px] text-[#1C1611]">
                      <KaTeXMath latex={line} />
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                {drillTask.options.map((opt) => {
                  const isChosen = feedback?.chosenId === opt.id;
                  let cls = 'btn-parchment-opt';
                  if (feedback) {
                    if (opt.isCorrect) cls = 'border-2 border-[#2D5A3C] bg-[#2D5A3C] text-[#FAF3E6]';
                    else if (isChosen) cls = 'border-2 border-[#9E1B1B] bg-[#9E1B1B] text-[#FAF3E6]';
                  }
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() => handleAnswer(opt)}
                      className={`btn-forged ${cls} no-scrollbar flex min-h-[42px] items-center justify-center overflow-x-auto px-1.5 py-1.5 text-[11px] font-bold`}
                    >
                      <KaTeXMath latex={opt.latex} />
                    </button>
                  );
                })}
              </div>
            </div>

            {feedback && (
              <div className="iron-panel space-y-2 p-2.5">
                <div
                  className={`flex items-center gap-1.5 font-display text-xs font-bold uppercase ${
                    feedback.correct ? 'text-[#69B582]' : 'text-[#E05252]'
                  }`}
                >
                  {feedback.correct ? (
                    <>
                      <Check className="h-4 w-4" /> Schwachstelle gemeistert!
                    </>
                  ) : (
                    <span>Rechenweg studieren:</span>
                  )}
                </div>
                <div className="space-y-1">
                  {drillTask.solutionSteps.map((step, i) => (
                    <div
                      key={i}
                      className="overflow-x-auto border border-[#4A3F32] bg-[#12100E] px-2 py-1 text-[11px] text-[#E8DFCE]"
                    >
                      <span className="mr-1.5 font-mono text-[10px] font-bold text-[#C89B3C]">
                        {i + 1}.
                      </span>
                      <KaTeXMath latex={step} />
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => startDrill(activeTag ?? undefined)}
                  className="btn-forged btn-bronze w-full py-2 font-display text-xs font-extrabold tracking-wider uppercase"
                >
                  Nächste Aufgabe
                </button>
              </div>
            )}
          </div>
        ) : weaknessEntries.length > 0 ? (
          <div className="mt-2 space-y-2">
            <p className="text-xs italic text-[#D6C2C2]">
              Tippe auf eine verfehlte Klausur-Falle, um sie direkt mit vollem Rechenweg nachzurechnen:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {weaknessEntries.map(([tag, count]) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => startDrill(tag)}
                  className="btn-forged btn-blood flex items-center gap-1.5 px-2.5 py-1.5 font-display text-[11px] font-bold"
                >
                  <Flame className="h-3 w-3 text-[#F7B5B5]" />
                  <span>{tag}</span>
                  <span className="border border-white/30 bg-black/30 px-1 font-mono text-[9.5px]">
                    ×{count}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="text-xs italic text-[#C7B9A3]">
              Keine offenen Schwachstellen vermerkt. Fordere eine zufällige Klausur-Falle heraus:
            </p>
            <button
              type="button"
              id="btn-grimoire-drill"
              onClick={() => startDrill()}
              className="btn-forged btn-bronze flex shrink-0 items-center gap-1 px-3 py-2 font-display text-[11px] font-extrabold uppercase"
            >
              <ScrollText className="h-3.5 w-3.5" />
              Üben
            </button>
          </div>
        )}
      </div>

      {/* ── FORMELSAMMLUNG ─────────────────────────────────────────── */}
      <div className="iron-panel flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <span className="flex items-center gap-1.5 font-display text-xs font-extrabold tracking-wider text-[#E0B95F] uppercase">
          <BookOpen className="h-4 w-4" /> Kodex der Sätze
        </span>
        <div className="flex shrink-0 gap-1">
          {(['all', 'linalg', 'analysis'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`border px-2 py-0.5 font-display text-[10px] font-bold uppercase transition ${
                filter === f
                  ? 'border-[#E0B95F] bg-[#9E7526] text-[#14100B]'
                  : 'border-[#4A3F32] bg-[#12100E] text-[#A89A86]'
              }`}
            >
              {f === 'all' ? 'Alle' : f === 'linalg' ? 'LinAlg' : 'Analysis'}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5 pb-2">
        {shown.map((card) => (
          <div key={card.title} className="iron-panel p-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-xs font-bold text-[#F3E7D0]">
                {card.title}
              </h4>
              <span
                className={`shrink-0 whitespace-nowrap border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                  card.discipline === 'linalg'
                    ? 'border-[#C89B3C] bg-[#261E14] text-[#E0B95F]'
                    : 'border-[#9E1B1B] bg-[#241111] text-[#F5B0B0]'
                }`}
              >
                {card.discipline === 'linalg' ? 'LinAlg 1' : 'Analysis 1'}
              </span>
            </div>
            <div className="parchment-tablet mt-2 overflow-x-auto px-2.5 py-2 text-center text-xs">
              <KaTeXMath latex={card.latex} />
            </div>
            <p className="mt-2 text-xs italic leading-snug text-[#B5A792]">
              {card.tip}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
