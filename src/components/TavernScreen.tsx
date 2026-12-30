import React from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Coins,
  Flame,
  FlaskRound,
  Hammer,
  Heart,
  Sparkles,
  Store,
} from 'lucide-react';
import { BOSSES } from '../data/bosses';
import { CARDS } from '../data/cards';
import { RELICS } from '../data/rpg';
import type { GameState } from '../game/types';

interface TavernScreenProps {
  state: GameState;
  onHeal: () => void;
  onBuyRelic: (relicId: string) => void;
  onBuyPotion: (kind: 'hp' | 'mana') => void;
  onForgeCard: (deckIndex: number) => void;
  onContinue: () => void;
}

export const TavernScreen: React.FC<TavernScreenProps> = ({
  state,
  onHeal,
  onBuyRelic,
  onBuyPotion,
  onForgeCard,
  onContinue,
}) => {
  const nextBoss = BOSSES[state.bossOrder[state.bossIndex + 1] ?? ''];
  const upgradeableCards = state.masterDeck
    .map((entry, idx) => ({ entry, idx, def: CARDS[entry.defId] }))
    .filter((item) => item.def && !item.entry.upgraded)
    .slice(0, 6);

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden px-3 py-5">
      {/* Warm Sunlit Hearthstone Inn Backdrop */}
      <img
        src="./art/tavern_bg.jpg"
        alt="Cozy Hearthstone Fantasy Inn"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover brightness-[0.82] saturate-[1.08]"
      />
      <div className="pointer-events-none fixed inset-0 bg-[#24150a]/45" />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="panel-iron relative z-10 w-full max-w-5xl rounded-2xl p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#6e4b29] pb-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[#fde047] bg-gradient-to-b from-[#f59e0b] to-[#b45309] text-white shadow">
              <Flame className="h-6 w-6" />
            </div>
            <div>
              <p className="font-mono text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[#fde047]">
                TAVERNE &amp; SCHMIEDE
              </p>
              <h2 className="font-display text-2xl font-bold text-white drop-shadow">
                Rüste dich für den nächsten Kampf!
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 rounded-xl border-2 border-[#86efac] bg-[#16a34a] px-3 py-1 font-mono text-xs font-extrabold text-white shadow">
              <Heart className="h-4 w-4 fill-current" />
              {state.playerHp}/{state.playerMaxHp} HP
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border-2 border-[#fde047] bg-gradient-to-b from-[#f59e0b] to-[#b45309] px-3.5 py-1 font-mono text-sm font-extrabold text-white shadow">
              <Coins className="h-4 w-4 text-[#fef08a]" />
              {state.rpg.gold}g
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5 lg:grid-cols-3">
          {/* Station 1: Relikt-Händler */}
          <div className="rounded-xl border-2 border-[#d4aa63] bg-[#fff9eb] p-3.5 text-[#2b1a0c] shadow">
            <div className="mb-2.5 flex items-center gap-2 text-[#1e40af]">
              <Store className="h-4 w-4" />
              <h3 className="font-display text-sm font-bold uppercase tracking-wide">
                Relikt-Händler
              </h3>
            </div>
            <div className="space-y-2">
              {state.tavernShopRelics.length === 0 ? (
                <p className="text-xs font-bold text-[#7a5a36]">Alle Relikte ausgerüstet!</p>
              ) : (
                state.tavernShopRelics.map((relicId) => {
                  const relic = RELICS[relicId];
                  if (!relic) return null;
                  const canAfford = state.rpg.gold >= relic.cost;
                  return (
                    <div
                      key={relic.id}
                      className="rounded-lg border border-[#d9ba86] bg-white p-2.5 shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-bold text-[#2b1a0c]">
                          {relic.name}
                        </span>
                        <span className="rounded bg-[#fef3c7] px-1.5 py-0.5 font-mono text-[9px] font-extrabold uppercase text-[#b45309]">
                          {relic.rarity}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] font-semibold leading-snug text-[#5c3e20]">
                        {relic.description}
                      </p>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyRelic(relic.id)}
                        className="mt-2 w-full rounded-lg border-2 border-[#fde047] border-b-4 border-b-[#92400e] bg-gradient-to-b from-[#f59e0b] to-[#d97706] py-1 font-mono text-xs font-extrabold text-white transition hover:brightness-110 active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        Kaufen · {relic.cost}g
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Station 2: Kamin & Tränke */}
          <div className="rounded-xl border-2 border-[#d4aa63] bg-[#fff9eb] p-3.5 text-[#2b1a0c] shadow">
            <div className="mb-2.5 flex items-center gap-2 text-[#15803d]">
              <FlaskRound className="h-4 w-4" />
              <h3 className="font-display text-sm font-bold uppercase tracking-wide">
                Kamin &amp; Tränke
              </h3>
            </div>
            <div className="space-y-2.5">
              <div className="rounded-lg border-2 border-[#86efac] bg-[#f0fdf4] p-3">
                <div className="font-display text-xs font-bold text-[#14532d]">
                  Warmes Mahl am Kamin
                </div>
                <p className="mt-0.5 text-[11px] font-semibold text-[#166534]">
                  Heilt sofort +35 HP!
                </p>
                <button
                  type="button"
                  disabled={state.rpg.gold < 15 || state.playerHp >= state.playerMaxHp}
                  onClick={onHeal}
                  className="mt-2 w-full rounded-lg border-2 border-[#86efac] border-b-4 border-b-[#166534] bg-gradient-to-b from-[#22c55e] to-[#16a34a] py-1.5 font-mono text-xs font-extrabold text-white transition hover:brightness-110 active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {state.playerHp >= state.playerMaxHp ? 'HP Voll' : 'Heilen (+35 HP) · 15g'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={state.rpg.gold < 18}
                  onClick={() => onBuyPotion('hp')}
                  className="rounded-lg border-2 border-[#86efac] bg-white p-2.5 text-left shadow-sm transition hover:bg-[#f0fdf4] disabled:opacity-45"
                >
                  <div className="font-mono text-xs font-extrabold text-[#15803d]">
                    Heiltrank (×{state.rpg.hpPotions})
                  </div>
                  <div className="mt-0.5 text-[10.5px] font-bold text-[#5c3e20]">+25 HP</div>
                  <div className="mt-1 font-mono text-xs font-extrabold text-[#d97706]">18g</div>
                </button>

                <button
                  type="button"
                  disabled={state.rpg.gold < 22}
                  onClick={() => onBuyPotion('mana')}
                  className="rounded-lg border-2 border-[#93c5fd] bg-white p-2.5 text-left shadow-sm transition hover:bg-[#eff6ff] disabled:opacity-45"
                >
                  <div className="font-mono text-xs font-extrabold text-[#1d4ed8]">
                    Mana (×{state.rpg.manaPotions})
                  </div>
                  <div className="mt-0.5 text-[10.5px] font-bold text-[#5c3e20]">+2 Mana</div>
                  <div className="mt-1 font-mono text-xs font-extrabold text-[#d97706]">22g</div>
                </button>
              </div>
            </div>
          </div>

          {/* Station 3: Amboss (+1 Schmiede) */}
          <div className="rounded-xl border-2 border-[#d4aa63] bg-[#fff9eb] p-3.5 text-[#2b1a0c] shadow">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#b45309]">
                <Hammer className="h-4 w-4" />
                <h3 className="font-display text-sm font-bold uppercase tracking-wide">
                  Schmiede (+1)
                </h3>
              </div>
              <span className="rounded bg-[#fef3c7] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#b45309]">
                25g
              </span>
            </div>
            <p className="mb-2 text-[11px] font-semibold text-[#5c3e20]">
              Werte eine Karte dauerhaft auf <span className="font-extrabold text-[#d97706]">+1</span> (+5 DMG / +4 Schild) auf!
            </p>
            <div className="space-y-1.5">
              {upgradeableCards.map(({ idx, def }) => (
                <button
                  key={`${def.id}_${idx}`}
                  type="button"
                  disabled={state.rpg.gold < 25}
                  onClick={() => onForgeCard(idx)}
                  className="flex w-full items-center justify-between rounded-lg border border-[#d9ba86] bg-white px-2.5 py-1.5 text-left shadow-sm transition hover:border-[#f59e0b] hover:bg-[#fffbeb] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span className="font-display text-xs font-bold text-[#2b1a0c]">
                    {def.name}
                  </span>
                  <span className="flex items-center gap-1 font-mono text-[10px] font-extrabold text-[#d97706]">
                    <Sparkles className="h-3 w-3" /> +1 (25g)
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Next Battle CTA */}
        <div className="mt-4 flex flex-col items-center justify-between gap-3 rounded-xl border-2 border-[#fde047]/60 bg-[#2b1a0e]/85 px-4 py-3 sm:flex-row">
          <div>
            <span className="font-mono text-[10px] font-extrabold uppercase tracking-widest text-[#fde047]">
              NÄCHSTER GEGNER
            </span>
            <div className="font-display text-base font-bold text-white">
              {nextBoss ? `${nextBoss.name} (LV.${nextBoss.level})` : 'Finaler Boss'}
            </div>
          </div>

          <button
            type="button"
            id="btn-tavern-continue"
            onClick={onContinue}
            className="flex items-center gap-2 rounded-xl border-2 border-[#fef08a] border-b-4 border-b-[#9a3412] bg-gradient-to-b from-[#facc15] via-[#f59e0b] to-[#ea580c] px-6 py-2 font-display text-sm font-extrabold uppercase tracking-wide text-white shadow-lg transition hover:brightness-110 active:translate-y-[2px]"
          >
            Weiter zum Kampf (+12 HP)
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </motion.div>
    </div>
  );
};
