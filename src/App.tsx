import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  FlaskConical,
  Heart,
  Home,
  Layers,
  Shield,
  Sigma,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { sfx } from './audio/sfx';
import { BOSSES } from './data/bosses';
import { CARDS } from './data/cards';
import { BossSigil } from './components/BossSigil';
import { EigenChallengeModal } from './components/EigenChallengeModal';
import { FXLayer } from './components/FXLayer';
import { HandFan } from './components/HandFan';
import { MathStageAnalysis } from './components/MathStageAnalysis';
import { MathStageLinAlg } from './components/MathStageLinAlg';
import { ProofDrawer } from './components/ProofDrawer';
import { RewardScreen } from './components/RewardScreen';
import { SandboxBar } from './components/SandboxBar';
import { TitleScreen } from './components/TitleScreen';
import { combatReducer, createInitialGameState } from './game/combatReducer';

export function App() {
  const [state, dispatch] = useReducer(combatReducer, undefined, createInitialGameState);
  const [proofOpen, setProofOpen] = useState(false);
  const [audioOn, setAudioOn] = useState(true);
  const lastProofIdRef = useRef<string | null>(null);

  // Sync audio mute state
  useEffect(() => {
    sfx.enabled = audioOn;
  }, [audioOn]);

  // Play contextual Web Audio SFX on new proofs & screen transitions
  useEffect(() => {
    const latest = state.proofLog[0];
    if (!latest || latest.id === lastProofIdRef.current) return;
    lastProofIdRef.current = latest.id;

    if (latest.outcome === 'fizzle') {
      sfx.playSingularBuzz();
    } else if (latest.outcome === 'crit') {
      sfx.playCritImpact();
    } else if (latest.outcome === 'counter') {
      sfx.playConvergenceChime();
    } else if (latest.outcome === 'shield') {
      sfx.playShieldUp();
    } else if (latest.discipline === 'linalg') {
      sfx.playMatrixLock();
    } else {
      sfx.playCardSnap();
    }
  }, [state.proofLog]);

  useEffect(() => {
    if (state.screen === 'reward' || state.screen === 'victory') {
      sfx.playVictory();
    }
  }, [state.screen]);

  const handlePlayCard = useCallback((cardUid: string) => {
    sfx.playCardSnap();
    dispatch({ type: 'PLAY_CARD', cardUid });
  }, []);

  const handleEndTurn = useCallback(() => {
    sfx.playMatrixLock();
    dispatch({ type: 'END_TURN' });
  }, []);

  // Keyboard shortcuts: 1-7 play card, Space end turn, P proof drawer, M mute
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (state.screen !== 'battle') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;

      if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        setProofOpen((prev) => !prev);
        return;
      }
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setAudioOn((prev) => !prev);
        return;
      }
      if (state.eigenChallenge) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleEndTurn();
        return;
      }
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= 7) {
        const card = state.hand[num - 1];
        if (card) {
          const def = CARDS[card.defId];
          if (def && ((state.sandboxMode && state.infiniteEnergy) || state.energy >= def.cost)) {
            e.preventDefault();
            handlePlayCard(card.uid);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    state.screen,
    state.hand,
    state.energy,
    state.sandboxMode,
    state.infiniteEnergy,
    state.eigenChallenge,
    handlePlayCard,
    handleEndTurn,
  ]);

  const handleExpireFx = useCallback((id: string) => {
    dispatch({ type: 'CLEAR_FX', id });
  }, []);

  const bossId = state.bossOrder[state.bossIndex] ?? 'singular_determinant';
  const boss = BOSSES[bossId] ?? BOSSES.singular_determinant;
  const currentIntent = boss.intents[state.bossIntentIndex % boss.intents.length];
  const difficultyBonus = state.difficulty === 'klausur_hard' ? 3 : 0;

  const shakeClass =
    state.shakeNonce > 0 && state.shakeKind === 'heavy'
      ? 'animate-shake-heavy'
      : state.shakeNonce > 0 && state.shakeKind === 'fizzle'
        ? 'animate-shake-fizzle'
        : '';

  return (
    <div className="bg-vectoria-backdrop relative min-h-screen w-full text-slate-100">
      <div className="noise-overlay fixed inset-0 z-0" />

      <div className="relative z-10 min-h-screen">
        {state.screen === 'title' && (
          <TitleScreen
            initialArchetype={state.archetype}
            initialDifficulty={state.difficulty}
            onStart={(archetype, difficulty, sandboxMode) =>
              dispatch({ type: 'START_RUN', archetype, difficulty, sandboxMode })
            }
          />
        )}

        {(state.screen === 'reward' || state.screen === 'victory' || state.screen === 'defeat') && (
          <RewardScreen
            state={state}
            onPickReward={(cardDefId) => dispatch({ type: 'PICK_REWARD', cardDefId })}
            onRestart={() =>
              dispatch({
                type: 'START_RUN',
                archetype: state.archetype,
                difficulty: state.difficulty,
                sandboxMode: false,
              })
            }
            onReturnTitle={() => dispatch({ type: 'RETURN_TITLE' })}
            onEnterSandbox={() =>
              dispatch({
                type: 'START_RUN',
                archetype: state.archetype,
                difficulty: state.difficulty,
                sandboxMode: true,
              })
            }
          />
        )}

        {state.screen === 'battle' && (
          <div
            key={`shake_${state.shakeNonce}`}
            className={`mx-auto flex min-h-screen max-w-[1440px] flex-col justify-between px-3 py-2.5 sm:px-5 ${shakeClass}`}
          >
            {/* ── TOP HUD BAR ───────────────────────────────────────── */}
            <header className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-[#0b101d]/90 px-3.5 py-2 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'RETURN_TITLE' })}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-300 transition hover:border-slate-500 hover:text-white"
                  title="Return to Title Screen"
                >
                  <Home className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">VECTORIA</span>
                </button>

                <div className="flex items-center gap-2 font-mono text-xs">
                  <span className="rounded border border-slate-700 bg-slate-900/90 px-2 py-0.5 text-slate-300">
                    WARDEN {state.bossIndex + 1}/{state.bossOrder.length}
                  </span>
                  <span className="rounded border border-cyan-500/30 bg-cyan-950/50 px-2 py-0.5 text-cyan-200">
                    TURN {state.turn}
                  </span>
                  {state.streak > 0 && (
                    <span className="rounded border border-emerald-500/40 bg-emerald-950/60 px-2 py-0.5 font-semibold text-emerald-300">
                      STREAK ×{state.streak}
                    </span>
                  )}
                </div>
              </div>

              {/* Right Toolbar Controls */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  id="btn-toggle-sandbox"
                  onClick={() => dispatch({ type: 'TOGGLE_SANDBOX' })}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition ${
                    state.sandboxMode
                      ? 'border-cyan-400/70 bg-cyan-950/80 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.28)]'
                      : 'border-slate-700/80 bg-slate-900 text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200'
                  }`}
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  <span>Sandbox</span>
                </button>

                <button
                  type="button"
                  id="btn-toggle-proof"
                  onClick={() => setProofOpen((o) => !o)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition ${
                    proofOpen
                      ? 'border-amber-400/70 bg-amber-950/70 text-amber-200'
                      : 'border-slate-700/80 bg-slate-900 text-slate-200 hover:border-amber-500/50 hover:text-amber-200'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Proofs ({state.proofLog.length})</span>
                </button>

                <button
                  type="button"
                  id="btn-toggle-audio"
                  onClick={() => setAudioOn((a) => !a)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-300 transition hover:border-slate-500 hover:text-white"
                  aria-label={audioOn ? 'Mute sound effects' : 'Unmute sound effects'}
                  title={audioOn ? 'Audio ON (M)' : 'Audio OFF (M)'}
                >
                  {audioOn ? <Volume2 className="h-4 w-4 text-cyan-300" /> : <VolumeX className="h-4 w-4 text-slate-500" />}
                </button>
              </div>
            </header>

            {/* Optional Sandbox Bar */}
            {state.sandboxMode && (
              <div className="mt-2">
                <SandboxBar
                  state={state}
                  onAddCard={(cardDefId) => dispatch({ type: 'SANDBOX_ADD_CARD', cardDefId })}
                  onToggleInfEnergy={() => dispatch({ type: 'SANDBOX_TOGGLE_INF_ENERGY' })}
                  onSetX0={(x0) => dispatch({ type: 'SANDBOX_SET_X0', x0 })}
                  onSetFunction={(functionId) => dispatch({ type: 'SANDBOX_SET_FUNCTION', functionId })}
                  onTriggerHazard={(hazard) => dispatch({ type: 'SANDBOX_TRIGGER_HAZARD', hazard })}
                />
              </div>
            )}

            {/* ── CENTER BATTLEFIELD: LIVE MATH STAGE + BOSS PANEL ─── */}
            <main className="my-2.5 grid flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
              {/* Live Math Stage (8 cols on desktop) */}
              <section className="flex flex-col rounded-xl border border-slate-700/80 bg-[#0b101d]/90 p-2.5 shadow-2xl lg:col-span-8">
                {/* Stage Switcher + Combat Toast */}
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg border border-slate-800 bg-[#070a12] p-0.5">
                    <button
                      type="button"
                      id="tab-stage-linalg"
                      onClick={() => dispatch({ type: 'SET_STAGE_VIEW', view: 'linalg' })}
                      className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-mono text-[11px] font-semibold transition ${
                        state.activeStageView === 'linalg'
                          ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/50'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Compass className="h-3.5 w-3.5" />
                      LinAlg 2D Stage
                    </button>
                    <button
                      type="button"
                      id="tab-stage-analysis"
                      onClick={() => dispatch({ type: 'SET_STAGE_VIEW', view: 'analysis' })}
                      className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-mono text-[11px] font-semibold transition ${
                        state.activeStageView === 'analysis'
                          ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/50'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Sigma className="h-3.5 w-3.5" />
                      Analysis Curve Stage
                    </button>
                  </div>

                  {/* Live Combat Event Toast */}
                  {state.toast && (
                    <div
                      className={`flex min-w-0 max-w-full flex-1 items-center justify-end gap-2 truncate rounded-lg border px-2.5 py-1 text-right font-mono text-[11px] ${
                        state.toast.tone === 'emerald'
                          ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-200'
                          : state.toast.tone === 'crimson'
                            ? 'border-rose-500/50 bg-rose-950/60 text-rose-200'
                            : state.toast.tone === 'amber'
                              ? 'border-amber-500/35 bg-amber-950/40 text-amber-200'
                              : 'border-cyan-500/35 bg-cyan-950/40 text-cyan-200'
                      }`}
                    >
                      <span className="shrink-0 font-bold">{state.toast.title}:</span>
                      <span className="truncate text-slate-200">{state.toast.detail}</span>
                    </div>
                  )}
                </div>

                {/* Live Interactive Viewport */}
                <div className="relative h-[225px] w-full flex-1 sm:h-[245px] lg:min-h-[245px] lg:max-h-[340px]">
                  {state.activeStageView === 'linalg' ? (
                    <MathStageLinAlg stage={state.linalg} bossMatrix={boss.bossMatrix} />
                  ) : (
                    <MathStageAnalysis
                      stage={state.analysis}
                      interactive={state.sandboxMode}
                      onSelectX0={(x0) => dispatch({ type: 'SANDBOX_SET_X0', x0 })}
                    />
                  )}
                </div>
              </section>

              {/* Right Column: Boss Sigil + Player Vitals & Controls (4 cols on desktop) */}
              <aside className="flex flex-col justify-between gap-3 lg:col-span-4">
                <BossSigil
                  boss={boss}
                  hp={state.bossHp}
                  maxHp={state.bossMaxHp}
                  shield={state.bossShield}
                  intent={currentIntent}
                  difficultyBonus={difficultyBonus}
                />

                {/* Player Status + Energy + End Turn */}
                <div className="rounded-xl border border-slate-700/80 bg-[#0d1322]/90 p-3.5 shadow-xl backdrop-blur-md">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      {/* HP */}
                      <div className="flex items-center gap-1.5 font-mono text-sm font-bold text-slate-100">
                        <Heart className="h-4 w-4 text-rose-400" />
                        <span>
                          {state.playerHp}
                          <span className="text-xs font-normal text-slate-400">
                            /{state.playerMaxHp}
                          </span>
                        </span>
                      </div>

                      {/* Shield */}
                      <div
                        className={`flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs font-bold ${
                          state.playerShield > 0
                            ? 'border-emerald-400/60 bg-emerald-950/80 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                            : 'border-slate-700/80 bg-slate-900 text-slate-400'
                        }`}
                      >
                        <Shield className="h-3.5 w-3.5" />
                        <span>{state.playerShield}</span>
                      </div>
                    </div>

                    {/* Draw / Discard Counts */}
                    <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
                      <span className="flex items-center gap-1" title="Draw Pile">
                        <Layers className="h-3.5 w-3.5 text-cyan-400" /> {state.drawPile.length}
                      </span>
                      <span>·</span>
                      <span title="Discard Pile">Disc {state.discardPile.length}</span>
                    </div>
                  </div>

                  {/* Energy Pips + End Turn Button */}
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        {Array.from({ length: Math.max(state.maxEnergy, state.energy) }).map((_, i) => {
                          const filled = i < state.energy || (state.sandboxMode && state.infiniteEnergy);
                          return (
                            <span
                              key={i}
                              className={`flex h-6 w-6 items-center justify-center rounded-md border transition ${
                                filled
                                  ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.45)]'
                                  : 'border-slate-700 bg-slate-900 text-slate-600'
                              }`}
                            >
                              <Zap className="h-3.5 w-3.5" />
                            </span>
                          );
                        })}
                      </div>
                      <span className="font-mono text-xs font-bold text-cyan-200">
                        {state.sandboxMode && state.infiniteEnergy ? '∞' : `${state.energy}/${state.maxEnergy}`}
                      </span>
                    </div>

                    <button
                      type="button"
                      id="btn-end-turn"
                      onClick={handleEndTurn}
                      disabled={Boolean(state.eigenChallenge)}
                      className="rounded-xl border border-amber-400/70 bg-gradient-to-r from-amber-600 to-rose-600 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-white shadow-[0_0_20px_rgba(245,158,11,0.28)] transition hover:brightness-110 active:scale-95 disabled:opacity-50"
                    >
                      End Turn <span className="ml-1 font-mono text-[10px] opacity-80">[Space]</span>
                    </button>
                  </div>
                </div>
              </aside>
            </main>

            {/* ── BOTTOM HAND FAN ──────────────────────────────────── */}
            <footer className="relative">
              <HandFan state={state} onPlayCard={handlePlayCard} />
            </footer>
          </div>
        )}
      </div>

      {/* Overlays */}
      <FXLayer
        fxQueue={state.fxQueue}
        onExpire={handleExpireFx}
        hitstopNonce={state.hitstopNonce}
      />

      <ProofDrawer
        open={proofOpen}
        onClose={() => setProofOpen(false)}
        entries={state.proofLog}
      />

      {state.eigenChallenge && (
        <EigenChallengeModal
          challenge={state.eigenChallenge}
          onSelect={(lambda) =>
            dispatch({ type: 'RESOLVE_EIGEN_CHALLENGE', selectedLambda: lambda })
          }
        />
      )}
    </div>
  );
}

export default App;
