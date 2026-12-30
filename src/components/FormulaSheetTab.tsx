import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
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

export const FormulaSheetTab: React.FC = () => {
  const [filter, setFilter] = useState<'all' | 'linalg' | 'analysis'>('all');
  const shown = filter === 'all' ? FORMULAS : FORMULAS.filter((f) => f.discipline === filter);

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto px-4 py-3.5">
      <div className="app-surface flex items-center justify-between rounded-2xl px-3.5 py-2.5">
        <span className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[#0F172A]">
          <BookOpen className="h-4 w-4 text-[#9333EA]" /> Formelsammlung
        </span>
        <div className="flex gap-1">
          {(['all', 'linalg', 'analysis'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-xl px-2.5 py-1 font-display text-[11px] font-extrabold transition ${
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
              <h3 className="font-display text-xs font-extrabold text-[#0F172A]">{card.title}</h3>
              <span
                className={`shrink-0 whitespace-nowrap rounded-lg px-2 py-0.5 font-mono text-[9.5px] font-extrabold text-white ${
                  card.discipline === 'linalg' ? 'bg-[#1CB0F6]' : 'bg-[#FF9600]'
                }`}
              >
                {card.discipline === 'linalg' ? 'LINALG 1' : 'ANALYSIS 1'}
              </span>
            </div>
            <div className="my-2 flex items-center justify-center overflow-x-auto rounded-xl border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]">
              <KaTeXMath latex={card.latex} />
            </div>
            <p className="text-xs font-semibold leading-snug text-[#475569]">{card.tip}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
