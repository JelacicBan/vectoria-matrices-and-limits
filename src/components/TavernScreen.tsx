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
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-6">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-5xl rounded-2xl border border-amber-500/35 bg-[#0c111e]/95 p-5 shadow-[0_0_60px_rgba(245,158,11,0.12)] backdrop-blur-xl sm:p-7"
      >
        {/* Top Tavern Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-amber-400/50 bg-amber-950/60 text-amber-300">
              <Flame className="h-6 w-6 animate-pulse" />
            </div>
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-amber-400">
                RASTPLATZ // TAVERNE ZUM GOLDENEN EIGENWERT
              </p>
              <h2 className="font-display text-2xl font-bold text-slate-50">
                Rüste dich für den nächsten Raid!
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-3 py-1.5 font-mono text-xs font-bold text-emerald-200">
              <Heart className="h-4 w-4 text-emerald-400" />
              {state.playerHp}/{state.playerMaxHp} HP
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-950/60 px-3.5 py-1.5 font-mono text-sm font-extrabold text-amber-300">
              <Coins className="h-4 w-4 text-amber-400" />
              {state.rpg.gold} Gold
            </div>
          </div>
        </div>

        {/* 3 Tavern Stations */}
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Station 1: Relikt-Händler */}
          <div className="rounded-xl border border-slate-800 bg-[#080c16] p-4">
            <div className="mb-3 flex items-center gap-2 text-cyan-300">
              <Store className="h-4 w-4" />
              <h3 className="font-display text-sm font-bold uppercase tracking-wider">
                Relikt-Händler
              </h3>
            </div>
            <div className="space-y-2.5">
              {state.tavernShopRelics.length === 0 ? (
                <p className="text-xs text-slate-400">Alle Relikte bereits ausgerüstet!</p>
              ) : (
                state.tavernShopRelics.map((relicId) => {
                  const relic = RELICS[relicId];
                  if (!relic) return null;
                  const canAfford = state.rpg.gold >= relic.cost;
                  return (
                    <div
                      key={relic.id}
                      className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-bold text-slate-100">
                          {relic.name}
                        </span>
                        <span className="font-mono text-[10px] uppercase text-amber-300">
                          {relic.rarity}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-slate-400">
                        {relic.description}
                      </p>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyRelic(relic.id)}
                        className="mt-2 w-full rounded-lg border border-amber-500/50 bg-amber-950/60 py-1 font-mono text-xs font-bold text-amber-200 transition hover:bg-amber-900/80 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Kaufen · {relic.cost}g
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Station 2: Lagerfeuer & Alchemie */}
          <div className="rounded-xl border border-slate-800 bg-[#080c16] p-4">
            <div className="mb-3 flex items-center gap-2 text-emerald-300">
              <FlaskRound className="h-4 w-4" />
              <h3 className="font-display text-sm font-bold uppercase tracking-wider">
                Lagerfeuer &amp; Tränke
              </h3>
            </div>
            <div className="space-y-3">
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-3">
                <div className="font-display text-xs font-bold text-emerald-200">
                  Am Lagerfeuer rasten
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Stelle sofort +35 HP wieder her.
                </p>
                <button
                  type="button"
                  disabled={state.rpg.gold < 15 || state.playerHp >= state.playerMaxHp}
                  onClick={onHeal}
                  className="mt-2 w-full rounded-lg border border-emerald-500/60 bg-emerald-950/80 py-1.5 font-mono text-xs font-bold text-emerald-200 transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {state.playerHp >= state.playerMaxHp ? 'HP Voll' : 'Heilen (+35 HP) · 15g'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={state.rpg.gold < 18}
                  onClick={() => onBuyPotion('hp')}
                  className="rounded-lg border border-emerald-500/40 bg-slate-900 p-2.5 text-left transition hover:border-emerald-400 disabled:opacity-40"
                >
                  <div className="font-mono text-xs font-bold text-emerald-300">
                    Heiltrank (×{state.rpg.hpPotions})
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">+25 HP [Q]</div>
                  <div className="mt-1.5 font-mono text-xs font-bold text-amber-300">18g</div>
                </button>

                <button
                  type="button"
                  disabled={state.rpg.gold < 22}
                  onClick={() => onBuyPotion('mana')}
                  className="rounded-lg border border-cyan-500/40 bg-slate-900 p-2.5 text-left transition hover:border-cyan-400 disabled:opacity-40"
                >
                  <div className="font-mono text-xs font-bold text-cyan-300">
                    Mana-Elixier (×{state.rpg.manaPotions})
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">+2 Mana [W]</div>
                  <div className="mt-1.5 font-mono text-xs font-bold text-amber-300">22g</div>
                </button>
              </div>
            </div>
          </div>

          {/* Station 3: Runen-Schmiede (+1 Forged) */}
          <div className="rounded-xl border border-slate-800 bg-[#080c16] p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-300">
                <Hammer className="h-4 w-4" />
                <h3 className="font-display text-sm font-bold uppercase tracking-wider">
                  Runen-Schmiede (+1)
                </h3>
              </div>
              <span className="font-mono text-[10px] text-amber-300">25g / Karte</span>
            </div>
            <p className="mb-2.5 text-[11px] text-slate-400">
              Schmiede eine Karte auf <span className="font-bold text-amber-300">+1</span> (+5 DMG / +4 Schild dauerhaft!).
            </p>
            <div className="space-y-1.5">
              {upgradeableCards.map(({ idx, def }) => (
                <button
                  key={`${def.id}_${idx}`}
                  type="button"
                  disabled={state.rpg.gold < 25}
                  onClick={() => onForgeCard(idx)}
                  className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-left transition hover:border-amber-400/60 hover:bg-amber-950/30 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <div>
                    <span className="font-display text-xs font-semibold text-slate-100">
                      {def.name}
                    </span>
                    <span className="ml-2 font-mono text-[10px] text-slate-400">
                      {def.topicLabel}
                    </span>
                  </div>
                  <span className="flex items-center gap-1 font-mono text-[10px] font-bold text-amber-300">
                    <Sparkles className="h-3 w-3" /> +1 (25g)
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer: Next Raid Launch */}
        <div className="mt-6 flex flex-col items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-950/15 px-4 py-3 sm:flex-row">
          <div>
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-rose-400">
              NÄCHSTER RAID-BOSS
            </span>
            <div className="font-display text-base font-bold text-slate-50">
              {nextBoss ? `${nextBoss.name} (LV.${nextBoss.level}) — ${nextBoss.title}` : 'Finaler Raid'}
            </div>
          </div>

          <button
            type="button"
            id="btn-tavern-continue"
            onClick={onContinue}
            className="flex items-center gap-2 rounded-xl border border-amber-400/70 bg-gradient-to-r from-amber-600 to-rose-600 px-6 py-2.5 font-display text-sm font-bold tracking-wide text-white shadow-[0_0_24px_rgba(245,158,11,0.3)] transition hover:brightness-110 active:scale-95"
          >
            Weiter zum Raid (+12 HP)
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </motion.div>
    </div>
  );
};
