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
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-6">
      {/* Full-Bleed Painterly Campfire Sanctuary Backdrop */}
      <img
        src="./art/tavern_bg.jpg"
        alt="Gothic Dungeon Campfire Sanctuary"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover brightness-[0.48] contrast-[1.06]"
      />
      <div className="vignette-arena fixed inset-0" />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="panel-iron relative z-10 w-full max-w-5xl rounded-xl p-5 sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#4f3b24] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg border-2 border-[#d99b44] bg-[#2e1d0c] text-[#f5c76b]">
              <Flame className="h-6 w-6 animate-pulse" />
            </div>
            <div>
              <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.24em] text-[#c99a4b]">
                LAGERFEUER &amp; SCHMIEDE // ZWISCHENSTOPP
              </p>
              <h2 className="font-display text-2xl font-bold text-[#f7ebd2]">
                Rüste dich für den nächsten Boss
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-lg border border-[#49b87c]/60 bg-[#122e1f] px-3 py-1.5 font-mono text-xs font-bold text-[#a4f2c8]">
              <Heart className="h-4 w-4 text-[#5cd694]" />
              {state.playerHp}/{state.playerMaxHp} HP
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-[#e8c47a]/70 bg-[#2e200d] px-3.5 py-1.5 font-mono text-sm font-extrabold text-[#ffe49e]">
              <Coins className="h-4 w-4 text-[#f2c45a]" />
              {state.rpg.gold} Gold
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Station 1: Relikt-Händler */}
          <div className="rounded-lg border border-[#4d3923] bg-[#120d0a]/90 p-4">
            <div className="mb-3 flex items-center gap-2 text-[#ebd08d]">
              <Store className="h-4 w-4 text-[#c99a4b]" />
              <h3 className="font-display text-sm font-bold uppercase tracking-wider">
                Relikt-Händler
              </h3>
            </div>
            <div className="space-y-2.5">
              {state.tavernShopRelics.length === 0 ? (
                <p className="text-sm text-[#a69274]">Alle Relikte bereits ausgerüstet!</p>
              ) : (
                state.tavernShopRelics.map((relicId) => {
                  const relic = RELICS[relicId];
                  if (!relic) return null;
                  const canAfford = state.rpg.gold >= relic.cost;
                  return (
                    <div
                      key={relic.id}
                      className="rounded border border-[#423220] bg-[#1a130e] p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-bold text-[#f5e7cb]">
                          {relic.name}
                        </span>
                        <span className="font-mono text-[9.5px] uppercase text-[#d9a24e]">
                          {relic.rarity}
                        </span>
                      </div>
                      <p className="mt-1 font-serif text-xs leading-snug text-[#c4b08e]">
                        {relic.description}
                      </p>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyRelic(relic.id)}
                        className="mt-2 w-full rounded border border-[#c99a4b] bg-[#30210e] py-1 font-mono text-xs font-bold text-[#ffe6a6] transition hover:bg-[#473014] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Kaufen · {relic.cost}g
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Station 2: Lagerfeuer & Tränke */}
          <div className="rounded-lg border border-[#4d3923] bg-[#120d0a]/90 p-4">
            <div className="mb-3 flex items-center gap-2 text-[#8ef0ba]">
              <FlaskRound className="h-4 w-4 text-[#49b87c]" />
              <h3 className="font-display text-sm font-bold uppercase tracking-wider">
                Lagerfeuer &amp; Alchemie
              </h3>
            </div>
            <div className="space-y-3">
              <div className="rounded border border-[#3a6b4e] bg-[#11241a] p-3">
                <div className="font-display text-xs font-bold text-[#b8f5d3]">
                  Am Feuer rasten
                </div>
                <p className="mt-0.5 font-serif text-xs text-[#9ec4ad]">
                  Stelle sofort +35 HP wieder her.
                </p>
                <button
                  type="button"
                  disabled={state.rpg.gold < 15 || state.playerHp >= state.playerMaxHp}
                  onClick={onHeal}
                  className="mt-2 w-full rounded border border-[#49b87c] bg-[#184029] py-1.5 font-mono text-xs font-bold text-[#d4ffea] transition hover:bg-[#22593a] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {state.playerHp >= state.playerMaxHp ? 'HP Voll' : 'Heilen (+35 HP) · 15g'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={state.rpg.gold < 18}
                  onClick={() => onBuyPotion('hp')}
                  className="rounded border border-[#3b6e50] bg-[#16120e] p-2.5 text-left transition hover:border-[#49b87c] disabled:opacity-40"
                >
                  <div className="font-mono text-xs font-bold text-[#8ef0ba]">
                    Heiltrank (×{state.rpg.hpPotions})
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#a89474]">+25 HP [Q]</div>
                  <div className="mt-1.5 font-mono text-xs font-bold text-[#f2c45a]">18g</div>
                </button>

                <button
                  type="button"
                  disabled={state.rpg.gold < 22}
                  onClick={() => onBuyPotion('mana')}
                  className="rounded border border-[#3b6966] bg-[#16120e] p-2.5 text-left transition hover:border-[#65c6bf] disabled:opacity-40"
                >
                  <div className="font-mono text-xs font-bold text-[#8ee6df]">
                    Mana-Elixier (×{state.rpg.manaPotions})
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#a89474]">+2 Mana [W]</div>
                  <div className="mt-1.5 font-mono text-xs font-bold text-[#f2c45a]">22g</div>
                </button>
              </div>
            </div>
          </div>

          {/* Station 3: Runen-Schmiede (+1) */}
          <div className="rounded-lg border border-[#4d3923] bg-[#120d0a]/90 p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#f2c45a]">
                <Hammer className="h-4 w-4" />
                <h3 className="font-display text-sm font-bold uppercase tracking-wider">
                  Amboss (+1 Schmiede)
                </h3>
              </div>
              <span className="font-mono text-[10px] text-[#e8c47a]">25g</span>
            </div>
            <p className="mb-2.5 font-serif text-xs text-[#bfa987]">
              Schmiede eine Karte auf <span className="font-bold text-[#f5c85b]">+1</span> (+5 DMG / +4 Schild dauerhaft!).
            </p>
            <div className="space-y-1.5">
              {upgradeableCards.map(({ idx, def }) => (
                <button
                  key={`${def.id}_${idx}`}
                  type="button"
                  disabled={state.rpg.gold < 25}
                  onClick={() => onForgeCard(idx)}
                  className="flex w-full items-center justify-between rounded border border-[#423220] bg-[#1a130e] px-2.5 py-1.5 text-left transition hover:border-[#e8c47a] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <div>
                    <span className="font-display text-xs font-bold text-[#f5e7cb]">
                      {def.name}
                    </span>
                    <span className="ml-2 font-mono text-[9.5px] text-[#a38e6d]">
                      {def.topicLabel}
                    </span>
                  </div>
                  <span className="flex items-center gap-1 font-mono text-[10px] font-bold text-[#f5c85b]">
                    <Sparkles className="h-3 w-3" /> +1 (25g)
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Next Raid Banner */}
        <div className="mt-5 flex flex-col items-center justify-between gap-3 rounded-lg border border-[#8f2e2e]/60 bg-[#240e0e]/85 px-4 py-3 sm:flex-row">
          <div>
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#e67a6e]">
              NÄCHSTER BOSS
            </span>
            <div className="font-display text-base font-bold text-[#f7ebd2]">
              {nextBoss ? `${nextBoss.name} (LV.${nextBoss.level}) — ${nextBoss.title}` : 'Finaler Boss'}
            </div>
          </div>

          <button
            type="button"
            id="btn-tavern-continue"
            onClick={onContinue}
            className="flex items-center gap-2 rounded-lg border-2 border-[#ebd08d] bg-gradient-to-b from-[#a82d2d] to-[#6b1818] px-6 py-2 font-display text-sm font-extrabold uppercase tracking-wider text-[#fff5df] shadow-[0_0_24px_rgba(184,50,50,0.45)] transition hover:brightness-115 active:scale-95"
          >
            Zum nächsten Boss (+12 HP)
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </motion.div>
    </div>
  );
};
