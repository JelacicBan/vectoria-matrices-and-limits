import React, { useState } from 'react';
import { FlaskConical, Infinity as InfinityIcon, Plus, RotateCcw, Zap } from 'lucide-react';
import { ALL_CARD_IDS, CARDS } from '../data/cards';
import { ANALYSIS_FUNCTIONS } from '../math/analysis';
import type { GameState } from '../game/types';

interface SandboxBarProps {
  state: GameState;
  onAddCard: (cardDefId: string) => void;
  onToggleInfEnergy: () => void;
  onSetX0: (x0: number) => void;
  onSetFunction: (fnId: string) => void;
  onTriggerHazard: (
    hazard: 'singular' | 'divergence' | 'skew' | 'reset_arena' | 'fill_overdrive',
  ) => void;
}

export const SandboxBar: React.FC<SandboxBarProps> = ({
  state,
  onAddCard,
  onToggleInfEnergy,
  onSetX0,
  onSetFunction,
  onTriggerHazard,
}) => {
  const [selectedCard, setSelectedCard] = useState<string>('determinant_burst');

  return (
    <div className="rounded-xl border border-cyan-500/35 bg-[#0b1220]/95 px-3 py-2 shadow-lg backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-950/70 px-2 py-1 font-mono text-[10px] font-bold tracking-wider text-cyan-300">
            <FlaskConical className="h-3.5 w-3.5" /> SANDBOX LAB
          </span>

          <div className="flex items-center gap-1">
            <select
              value={selectedCard}
              onChange={(e) => setSelectedCard(e.target.value)}
              className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-200 focus:border-cyan-400 focus:outline-none"
              aria-label="Choose card to inject"
            >
              <optgroup label="Linear Algebra 1">
                {ALL_CARD_IDS.filter((id) => CARDS[id].discipline === 'linalg').map((id) => (
                  <option key={id} value={id}>
                    {CARDS[id].name} ({CARDS[id].topicLabel})
                  </option>
                ))}
              </optgroup>
              <optgroup label="Analysis 1">
                {ALL_CARD_IDS.filter((id) => CARDS[id].discipline === 'analysis').map((id) => (
                  <option key={id} value={id}>
                    {CARDS[id].name} ({CARDS[id].topicLabel})
                  </option>
                ))}
              </optgroup>
            </select>
            <button
              type="button"
              onClick={() => onAddCard(selectedCard)}
              className="flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-950/80 px-2.5 py-1 font-mono text-[11px] font-semibold text-cyan-200 transition hover:bg-cyan-900"
            >
              <Plus className="h-3 w-3" /> Karte
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={state.analysis.functionId}
            onChange={(e) => onSetFunction(e.target.value)}
            className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-amber-200 focus:border-amber-400 focus:outline-none"
            aria-label="Select Analysis curve"
          >
            {ANALYSIS_FUNCTIONS.map((f) => (
              <option key={f.id} value={f.id}>
                f(x): {f.name}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-1 font-mono text-[11px] text-amber-300">
            <span>x₀</span>
            <input
              type="range"
              min={-2.6}
              max={2.6}
              step={0.1}
              value={state.analysis.x0}
              onChange={(e) => onSetX0(parseFloat(e.target.value))}
              className="w-16 accent-amber-400"
            />
          </label>

          <button
            type="button"
            onClick={() => onTriggerHazard('fill_overdrive')}
            className="rounded-md border border-amber-400/60 bg-amber-950/70 px-2 py-1 font-mono text-[10px] font-bold text-amber-200 transition hover:bg-amber-900"
          >
            100% ULT
          </button>
          <button
            type="button"
            onClick={() => onTriggerHazard('singular')}
            className="rounded-md border border-rose-500/40 bg-rose-950/60 px-2 py-1 font-mono text-[10px] font-semibold text-rose-200 transition hover:bg-rose-900/80"
          >
            det=0
          </button>
          <button
            type="button"
            onClick={() => onTriggerHazard('divergence')}
            className="rounded-md border border-rose-500/40 bg-rose-950/60 px-2 py-1 font-mono text-[10px] font-semibold text-rose-200 transition hover:bg-rose-900/80"
          >
            +Div
          </button>
          <button
            type="button"
            onClick={() => onTriggerHazard('skew')}
            className="rounded-md border border-rose-500/40 bg-rose-950/60 px-2 py-1 font-mono text-[10px] font-semibold text-rose-200 transition hover:bg-rose-900/80"
          >
            +Skew
          </button>
          <button
            type="button"
            onClick={onToggleInfEnergy}
            className={`flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[10px] font-semibold transition ${
              state.infiniteEnergy
                ? 'border-emerald-500/50 bg-emerald-950/70 text-emerald-300'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
          >
            {state.infiniteEnergy ? <InfinityIcon className="h-3 w-3" /> : <Zap className="h-3 w-3" />}
            {state.infiniteEnergy ? '∞ Mana' : 'Mana'}
          </button>
          <button
            type="button"
            onClick={() => onTriggerHazard('reset_arena')}
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[10px] text-slate-300 transition hover:border-slate-500 hover:text-white"
            title="Arena zurücksetzen"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
