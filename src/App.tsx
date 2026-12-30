import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  FlaskConical,
  Home,
  Sigma,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { sfx } from './audio/sfx';
import { BOSSES } from './data/bosses';
import { CARDS } from './data/cards';
import { ActionBar } from './components/ActionBar';
import { BossSigil } from './components/BossSigil';
import { DungeonMapBar } from './components/DungeonMapBar';
import { EigenChallengeModal } from './components/EigenChallengeModal';
import { FXLayer } from './components/FXLayer';
import { HandFan } from './components/HandFan';
import { HeroFrame } from './components/HeroFrame';
import { MathStageAnalysis } from './components/MathStageAnalysis';
import { MathStageLinAlg } from './components/MathStageLinAlg';
import { ProofDrawer } from './components/ProofDrawer';
import { RewardScreen } from './components/RewardScreen';
import { SandboxBar } from './components/SandboxBar';
import { TavernScreen } from './components/TavernScreen';
import { TitleScreen } from './components/TitleScreen';
import { combatReducer, createInitialGameState } from './game/combatReducer';

export function App() {
  const [state, dispatch] = useReducer(combatReducer, undefined, createInitialGameState);
  const [proofOpen, setProofOpen] = useState(false);
  const [audioOn, setAudioOn] = useState(true);
  const lastProofIdRef = useRef<string | null>(null);

  useEffect(() => {
    sfx.enabled = audioOn;
  }, [audioOn]);

  useEffect(() => {
    const latest = state.proofLog[0];
    if (!latest || latest.id === lastProofIdRef.current) return;
    lastProofIdRef.current = latest.id;

    if (latest.discipline === 'rpg') {
      sfx.playOverdriveUlt();
    } else if (latest.outcome === 'fizzle') {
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
      if (state.lastLoot?.leveledUp) {
        sfx.playLevelUp();
      } else {
        sfx.playVictory();
      }
    }
  }, [state.screen, state.lastLoot]);

  const handlePlayCard = useCallback((cardUid: string) => {
    sfx.playCardSnap();
    dispatch({ type: 'PLAY_CARD', cardUid });
  }, []);

  const handleEndTurn = useCallback(() => {
    sfx.playMatrixLock();
    dispatch({ type: 'END_TURN' });
  }, []);

  const handleUsePotion = useCallback((kind: 'hp' | 'mana') => {
    sfx.playPotion();
    dispatch({ type: 'USE_POTION', kind });
  }, []);

  const handleUseOverdrive = useCallback(() => {
    sfx.playOverdriveUlt();
    dispatch({ type: 'USE_OVERDRIVE' });
  }, []);

  // MMORPG Keyboard Shortcuts: 1-7 Cards, Q HP Potion, W Mana Elixir, R Overdrive Ult, Space End Turn, P Proofs, M Audio
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (state.screen !== 'battle') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;

      const key = e.key.toLowerCase();
      if (key === 'p') {
        e.preventDefault();
        setProofOpen((prev) => !prev);
        return;
      }
      if (key === 'm') {
        e.preventDefault();
        setAudioOn((prev) => !prev);
        return;
      }
      if (state.eigenChallenge) return;

      if (key === 'q' && state.rpg.hpPotions > 0 && state.playerHp < state.playerMaxHp) {
        e.preventDefault();
        handleUsePotion('hp');
        return;
      }
      if (key === 'w' && state.rpg.manaPotions > 0) {
        e.preventDefault();
        handleUsePotion('mana');
        return;
      }
      if (key === 'r' && state.rpg.overdrive >= 100) {
        e.preventDefault();
        handleUseOverdrive();
        return;
      }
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
    state.rpg.hpPotions,
    state.rpg.manaPotions,
    state.rpg.overdrive,
    state.playerHp,
    state.playerMaxHp,
    handlePlayCard,
    handleEndTurn,
    handleUsePotion,
    handleUseOverdrive,
  ]);

  const handleExpireFx = useCallback((id: string) => {
    dispatch({ type: 'CLEAR_FX', id });
  }, []);

  const bossId = state.bossOrder[state.bossIndex] ?? 'nullspace_golem';
  const boss = BOSSES[bossId] ?? BOSSES.nullspace_golem;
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

        {state.screen === 'tavern' && (
          <TavernScreen
            state={state}
            onHeal={() => {
              sfx.playPotion();
              dispatch({ type: 'TAVERN_HEAL' });
            }}
            onBuyRelic={(relicId) => {
              sfx.playCoin();
              dispatch({ type: 'TAVERN_BUY_RELIC', relicId });
            }}
            onBuyPotion={(kind) => {
              sfx.playCoin();
              dispatch({ type: 'TAVERN_BUY_POTION', kind });
            }}
            onForgeCard={(deckIndex) => {
              sfx.playLevelUp();
              dispatch({ type: 'TAVERN_FORGE_CARD', deckIndex });
            }}
            onContinue={() => {
              sfx.playMatrixLock();
              dispatch({ type: 'TAVERN_CONTINUE_RAID' });
            }}
          />
        )}

        {(state.screen === 'reward' || state.screen === 'victory' || state.screen === 'defeat') && (
          <RewardScreen
            state={state}
            onPickReward={(cardDefId) => {
              sfx.playCoin();
              dispatch({ type: 'PICK_REWARD', cardDefId });
            }}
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
            className={`mx-auto flex min-h-screen max-w-[1440px] flex-col justify-between px-3 py-2 sm:px-5 ${shakeClass}`}
          >
            {/* ── TOP MMORPG RAID BAR ──────────────────────────────── */}
            <header className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-[#0b101d]/92 px-3 py-1.5 backdrop-blur-md">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'RETURN_TITLE' })}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-300 transition hover:border-slate-500 hover:text-white"
                  title="Zur Klassenauswahl"
                >
                  <Home className="h-3.5 w-3.5" />
                  <span className="hidden font-display font-bold sm:inline">VECTORIA</span>
                </button>

                <span className="rounded border border-cyan-500/30 bg-cyan-950/50 px-2 py-0.5 font-mono text-[11px] text-cyan-200">
                  ZUG {state.turn}
                </span>

                <DungeonMapBar state={state} />
              </div>

              {/* Right Toolbar */}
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
                  <span>Beweise ({state.proofLog.length})</span>
                </button>

                <button
                  type="button"
                  id="btn-toggle-audio"
                  onClick={() => setAudioOn((a) => !a)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-300 transition hover:border-slate-500 hover:text-white"
                  aria-label={audioOn ? 'Ton stummschalten' : 'Ton aktivieren'}
                >
                  {audioOn ? <Volume2 className="h-3.5 w-3.5 text-cyan-300" /> : <VolumeX className="h-3.5 w-3.5 text-slate-500" />}
                </button>
              </div>
            </header>

            {state.sandboxMode && (
              <div className="mt-1.5">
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

            {/* ── CENTER BATTLEFIELD: ARCANE MATH STAGE + RAID FRAMES ─ */}
            <main className="my-2 grid flex-1 grid-cols-1 gap-2.5 lg:grid-cols-12">
              {/* Left/Center: Live Spell Math Stage (7 cols) */}
              <section className="flex flex-col rounded-xl border border-slate-700/80 bg-[#0b101d]/92 p-2.5 shadow-2xl lg:col-span-7">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg border border-slate-800 bg-[#070a12] p-0.5">
                    <button
                      type="button"
                      id="tab-stage-linalg"
                      onClick={() => dispatch({ type: 'SET_STAGE_VIEW', view: 'linalg' })}
                      className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                        state.activeStageView === 'linalg'
                          ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/50'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Compass className="h-3.5 w-3.5" />
                      LinAlg Stage
                    </button>
                    <button
                      type="button"
                      id="tab-stage-analysis"
                      onClick={() => dispatch({ type: 'SET_STAGE_VIEW', view: 'analysis' })}
                      className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                        state.activeStageView === 'analysis'
                          ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/50'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Sigma className="h-3.5 w-3.5" />
                      Analysis Stage
                    </button>
                  </div>

                  {state.toast && (
                    <div
                      className={`flex min-w-0 max-w-full flex-1 items-center justify-end gap-1.5 truncate rounded-lg border px-2.5 py-1 text-right font-mono text-[11px] ${
                        state.toast.tone === 'gold'
                          ? 'border-amber-400/60 bg-amber-950/70 text-yellow-200'
                          : state.toast.tone === 'emerald'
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

                <div className="relative h-[220px] w-full flex-1 sm:h-[250px] lg:min-h-[270px]">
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

              {/* Right: MMORPG Raid Boss Frame + Hero Unit Frame (5 cols) */}
              <aside className="flex flex-col justify-between gap-2.5 lg:col-span-5">
                <BossSigil
                  boss={boss}
                  hp={state.bossHp}
                  maxHp={state.bossMaxHp}
                  shield={state.bossShield}
                  intent={currentIntent}
                  difficultyBonus={difficultyBonus}
                  hitNonce={state.rpg.bossHitNonce}
                  raidLog={state.raidLog}
                />

                <HeroFrame state={state} />
              </aside>
            </main>

            {/* ── MMORPG ACTION BAR + HAND FAN ─────────────────────── */}
            <footer className="space-y-1">
              <ActionBar
                state={state}
                onUsePotion={handleUsePotion}
                onUseOverdrive={handleUseOverdrive}
                onEndTurn={handleEndTurn}
              />
              <HandFan state={state} onPlayCard={handlePlayCard} />
            </footer>
          </div>
        )}
      </div>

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
