import { describe, expect, it } from 'vitest';
import {
  advanceToNextCampaignBoss,
  createMedievalWorld,
  grantMathForgeReward,
  stepMedievalWorld,
} from '../medievalArena';

describe('VECTORIA v11.0 3-Boss Medieval Arena Engine', () => {
  it('fires telegraphed Boss Strike when intentTimer expires and absorbs damage with playerShield first', () => {
    const world = createMedievalWorld(0, false);
    world.units = []; // isolate Boss Intent test
    world.playerShield = 10;
    world.playerCastleHp = 260;
    world.intentIndex = 0; // Eiserner Hieb: 16 DMG
    world.intentTimer = 0.03;

    stepMedievalWorld(world, 0.05, 1.0);

    // 10 absorbed by shield, 6 through to castle HP!
    expect(world.playerShield).toBe(0);
    expect(world.playerCastleHp).toBe(254);
    expect(world.intentIndex).toBe(1);
  });

  it('advances across the 3-Boss campaign with Relic bonuses (Eisenherz + Blutkelch)', () => {
    const world = createMedievalWorld(0, false);
    world.playerCastleHp = 180;
    advanceToNextCampaignBoss(world, 'eisenherz');

    expect(world.bossIndex).toBe(1);
    expect(world.enemyCastleMaxHp).toBe(320); // Die Reihen-Hydra
    expect(world.playerCastleMaxHp).toBe(300); // 260 + 40
    expect(world.playerCastleHp).toBe(255); // 180 + 75

    // Equip Blutkelch for Boss 3 & verify Klausur solve heals +12 HP
    advanceToNextCampaignBoss(world, 'blutkelch');
    expect(world.bossIndex).toBe(2);
    expect(world.enemyCastleMaxHp).toBe(390); // Großinquisitor L'Hôpital
    world.playerCastleHp = 200;
    grantMathForgeReward(world, 5, true, 8);
    expect(world.playerCastleHp).toBe(212);
    expect(world.furyTimer).toBeGreaterThan(0);
  });
});
