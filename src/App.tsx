import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  BookOpen,
  Eye,
  FlaskConical,
  Home,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { sfx } from './audio/sfx';
import { BOSSES } from './data/bosses';
import { CARDS } from './data/cards';
import { ActionBar } from './components/ActionBar';
import { DungeonArena, type ActiveParryState, type SpellVfxKind } from './components/DungeonArena';
import { DungeonMapBar } from './components/DungeonMapBar';
import { EigenChallengeModal } from './components/EigenChallengeModal';
import { FXLayer } from './components/FXLayer';
import { HandFan } from './components/HandFan';
import { MathLensModal } from './components/MathLensModal';
import { ProofDrawer } from './components/ProofDrawer';
import { RewardScreen } from './components/RewardScreen';
import { SandboxBar } from './components/SandboxBar';
import { TavernScreen } from './components/TavernScreen';
import { TitleScreen } from './components/TitleScreen';
import { combatReducer, createInitialGameState } from './game/combatReducer';

export function App() {
  const [state, dispatch] = useReducer(combatReducer, undefined, createInitialGameState);
  const [proofOpen, setProofOpen] = useState(false);
  const [mathLensOpen, setMathLensOpen] = useState(false);
  const [audioOn, setAudioOn] = useState(true);
  const [vfxTrigger, setVfxTrigger] = useState<{ nonce: number; kind: SpellVfxKind } | null>(null);
  const [parryState, setParryState] = useState<ActiveParryState | null>(null);
  const lastProofIdRef = useRef<string | null>(null);

  const fireVfx = useCallback((kind: SpellVfxKind) => {
    setVfxTrigger((prev) => ({ nonce: (prev?.nonce ?? 0) + 1, kind }));
  }, []);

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

  const bossId = state.bossOrder[state.bossIndex] ?? 'nullspace_golem';
  const boss = BOSSES[bossId] ?? BOSSES.nullspace_golem;
  const currentIntent = boss.intents[state.bossIntentIndex % boss.intents.length];
  const difficultyBonus = state.difficulty === 'klausur_hard' ? 3 : 0;

  const handlePlayCard = useCallback(
    (cardUid: string) => {
      if (parryState?.active) return;
      const inst = state.hand.find((c) => c.uid === cardUid);
      const def = inst ? CARDS[inst.defId] : null;
      sfx.playCardSnap();
      if (def) {
        if (def.kind === 'skill') {
          fireVfx('shield');
        } else if (def.id === 'eigen_strike' || def.id === 'determinant_burst' || def.id === 'extrema_hunter') {
          fireVfx('beam');
        } else if (def.discipline === 'analysis') {
          fireVfx('meteor');
        } else {
          fireVfx('slash');
        }
      }
      dispatch({ type: 'PLAY_CARD', cardUid });
    },
    [state.hand, parryState, fireVfx],
  );

  // Trigger real-time ε-δ Parry Mini-Game when ending turn!
  const handleStartEndTurnParry = useCallback(() => {
    if (parryState?.active || state.eigenChallenge) return;
    const incomingDmg = currentIntent.damage + difficultyBonus;
    if (incomingDmg <= 0) {
      dispatch({ type: 'END_TURN', parryResult: 'miss' });
      return;
    }
    const hasEpsWard = Boolean(state.analysis.epsilonWard);
    const zoneCenter = 0.56 + ((state.turn * 17) % 20) / 100; // Varies nicely between 0.56 and 0.75
    setParryState({
      active: true,
      bossAttackName: currentIntent.name,
      incomingDmg,
      zoneCenter,
      zoneHalfWidth: hasEpsWard ? 0.16 : 0.085,
    });
  }, [parryState, state.eigenChallenge, currentIntent, difficultyBonus, state.analysis.epsilonWard, state.turn]);

  const handleResolveParry = useCallback(
    (result: 'perfect' | 'guard' | 'miss') => {
      setParryState(null);
      if (result === 'perfect') {
        sfx.playParryClang();
        fireVfx('parry');
      } else if (result === 'guard') {
        sfx.playShieldUp();
        fireVfx('shield');
      } else {
        sfx.playCritImpact();
        fireVfx('boss_hit');
      }
      dispatch({ type: 'END_TURN', parryResult: result });
    },
    [fireVfx],
  );

  const handleUsePotion = useCallback(
    (kind: 'hp' | 'mana') => {
      if (parryState?.active) return;
      sfx.playPotion();
      fireVfx('shield');
      dispatch({ type: 'USE_POTION', kind });
    },
    [parryState, fireVfx],
  );

  const handleUseOverdrive = useCallback(() => {
    if (parryState?.active) return;
    sfx.playOverdriveUlt();
    fireVfx('ult');
    dispatch({ type: 'USE_OVERDRIVE' });
  }, [parryState, fireVfx]);

  // Keyboard shortcuts: 1-7 Cards, Q HP Potion, W Mana Elixir, R Overdrive, Space End Turn (or Parry!), G Math Lens, P Proofs, M Audio
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (state.screen !== 'battle') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (parryState?.active) return; // Parry listener captures Space!

      const key = e.key.toLowerCase();
      if (key === 'g') {
        e.preventDefault();
        setMathLensOpen((prev) => !prev);
        return;
      }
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
      if (state.eigenChallenge || mathLensOpen) return;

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
        handleStartEndTurnParry();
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
    parryState,
    mathLensOpen,
    handlePlayCard,
    handleStartEndTurnParry,
    handleUsePotion,
    handleUseOverdrive,
  ]);

  const handleExpireFx = useCallback((id: string) => {
    dispatch({ type: 'CLEAR_FX', id });
  }, []);

  const shakeClass =
    state.shakeNonce > 0 && state.shakeKind === 'heavy'
      ? 'animate-shake-heavy'
      : state.shakeNonce > 0 && state.shakeKind === 'fizzle'
        ? 'animate-shake-fizzle'
        : '';

  return (
    <div className="bg-grimoire-dark relative min-h-screen w-full text-[#efe3c8]">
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
            className={`mx-auto flex min-h-[100dvh] max-w-[1380px] flex-col justify-between px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 sm:px-5 sm:py-2 ${shakeClass}`}
          >
            {/* ── TOP OAK & GOLD ROYAL HEADER ──────────────────────── */}
            <header className="panel-iron flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5 sm:px-3.5">
              <div className="flex items-center gap-1.5 sm:gap-2.5">
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'RETURN_TITLE' })}
                  className="flex items-center gap-1.5 rounded-lg border-2 border-[#fde047] bg-[#2563eb] px-2.5 py-1 font-display text-xs font-bold tracking-wide text-white shadow transition hover:brightness-110"
                  title="Zur Heldenauswahl"
                >
                  <Home className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">VECTORIA</span>
                </button>

                <span className="rounded-lg border-2 border-[#b88940] bg-[#291a0e] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#fef08a] sm:text-[10.5px]">
                  Z{state.turn}
                </span>

                {/* Compact Mobile Boss Step + Gold */}
                <span className="rounded-lg border-2 border-[#fde047] bg-[#b45309] px-2 py-0.5 font-mono text-[10px] font-extrabold text-white md:hidden">
                  {state.bossIndex + 1}/{state.bossOrder.length} · {state.rpg.gold}g
                </span>

                <DungeonMapBar state={state} />
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  id="btn-toggle-lens"
                  onClick={() => setMathLensOpen((o) => !o)}
                  className="flex items-center gap-1 rounded-lg border-2 border-[#93c5fd] bg-[#2563eb] px-2 py-1 font-mono text-[10.5px] font-extrabold text-white shadow transition hover:brightness-110 sm:px-2.5 sm:text-[11px]"
                  title="Live 2D Matrix & Kurve öffnen [G]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Linse [G]</span>
                </button>

                <button
                  type="button"
                  id="btn-toggle-sandbox"
                  onClick={() => dispatch({ type: 'TOGGLE_SANDBOX' })}
                  className={`flex items-center gap-1 rounded-lg border-2 px-2 py-1 font-mono text-[10.5px] font-extrabold transition sm:px-2.5 sm:text-[11px] ${
                    state.sandboxMode
                      ? 'border-[#fef08a] bg-[#d97706] text-white shadow'
                      : 'border-[#8a6035] bg-[#291a0e] text-[#f2d9aa] hover:border-[#fde047]'
                  }`}
                  title="Sandbox Lab"
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sandbox</span>
                </button>

                <button
                  type="button"
                  id="btn-toggle-proof"
                  onClick={() => setProofOpen((o) => !o)}
                  className={`flex items-center gap-1 rounded-lg border-2 px-2 py-1 font-mono text-[10.5px] font-extrabold transition sm:px-2.5 sm:text-[11px] ${
                    proofOpen
                      ? 'border-[#fef08a] bg-[#d97706] text-white shadow'
                      : 'border-[#8a6035] bg-[#291a0e] text-[#f2d9aa] hover:border-[#fde047]'
                  }`}
                  title="Grimoire Beweis-Buch [P]"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Beweise</span>
                  <span>({state.proofLog.length})</span>
                </button>

                <button
                  type="button"
                  id="btn-toggle-audio"
                  onClick={() => setAudioOn((a) => !a)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-[#8a6035] bg-[#291a0e] text-[#fef08a] transition hover:border-[#fde047]"
                  aria-label={audioOn ? 'Ton stummschalten' : 'Ton aktivieren'}
                >
                  {audioOn ? <Volume2 className="h-3.5 w-3.5 text-[#fde047]" /> : <VolumeX className="h-3.5 w-3.5 text-[#8a6d4b]" />}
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

            {/* ── FULL-VIEWPORT ANIMATED DUNGEON BATTLEFIELD ────────── */}
            <main className="my-1.5 flex flex-1 flex-col sm:my-2">
              <DungeonArena
                state={state}
                boss={boss}
                intent={currentIntent}
                difficultyBonus={difficultyBonus}
                vfxTrigger={vfxTrigger}
                parryState={parryState}
                onResolveParry={handleResolveParry}
                onOpenMathLens={() => setMathLensOpen(true)}
              />
            </main>

            {/* ── WROUGHT-IRON ACTION BAR + GRIMOIRE HAND FAN ──────── */}
            <footer className="space-y-1">
              <ActionBar
                state={state}
                parryActive={Boolean(parryState?.active)}
                onUsePotion={handleUsePotion}
                onUseOverdrive={handleUseOverdrive}
                onEndTurn={handleStartEndTurnParry}
              />
              <HandFan
                state={state}
                disabled={Boolean(parryState?.active)}
                onPlayCard={handlePlayCard}
              />
            </footer>
          </div>
        )}
      </div>

      <FXLayer
        fxQueue={state.fxQueue}
        onExpire={handleExpireFx}
        hitstopNonce={state.hitstopNonce}
      />

      <MathLensModal
        open={mathLensOpen}
        onClose={() => setMathLensOpen(false)}
        state={state}
        boss={boss}
        onSelectX0={(x0) => dispatch({ type: 'SANDBOX_SET_X0', x0 })}
      />

      <ProofDrawer
        open={proofOpen}
        onClose={() => setProofOpen(false)}
        entries={state.proofLog}
      />

      {state.eigenChallenge && (
        <EigenChallengeModal
          challenge={state.eigenChallenge}
          onSelect={(lambda) => {
            fireVfx('beam');
            dispatch({ type: 'RESOLVE_EIGEN_CHALLENGE', selectedLambda: lambda });
          }}
        />
      )}
    </div>
  );
}

export default App;
