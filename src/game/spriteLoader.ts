export type SpriteUnitKey =
  | 'knight'
  | 'archer'
  | 'mage'
  | 'golem'
  | 'skeleton'
  | 'orc'
  | 'darkknight';
export type SpriteAnimName = 'walk' | 'attack' | 'die';

export interface SpriteSheetConfig {
  key: SpriteUnitKey;
  src: string;
  frameWidth: number;
  frameHeight: number;
  cols: number;
  rows: Record<SpriteAnimName, number>;
  fps: Record<SpriteAnimName, number>;
}

const BASE = (
  (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/'
).replace(/\/?$/, '/');

export const ARENA_BG_URL = `${BASE}assets/arena_bg.png`;

export const CARD_IMAGE_URLS = {
  knight: `${BASE}assets/cards/knight.png`,
  archer: `${BASE}assets/cards/archer.png`,
  mage: `${BASE}assets/cards/mage.png`,
  golem: `${BASE}assets/cards/golem.png`,
  lance: `${BASE}assets/cards/lance.png`,
  frost: `${BASE}assets/cards/frost.png`,
  boss: `${BASE}assets/cards/boss.png`,
  hydra: `${BASE}assets/cards/hydra.png`,
  inquisitor: `${BASE}assets/cards/inquisitor.png`,
} as const;

export const SPRITE_SHEET_CONFIGS: Record<SpriteUnitKey, SpriteSheetConfig> = {
  knight: {
    key: 'knight',
    src: `${BASE}assets/units/knight_sheet.png`,
    frameWidth: 128,
    frameHeight: 128,
    cols: 4,
    rows: { walk: 0, attack: 1, die: 2 },
    fps: { walk: 7, attack: 12, die: 8 },
  },
  archer: {
    key: 'archer',
    src: `${BASE}assets/units/archer_sheet.png`,
    frameWidth: 128,
    frameHeight: 128,
    cols: 4,
    rows: { walk: 0, attack: 1, die: 2 },
    fps: { walk: 8, attack: 11, die: 8 },
  },
  mage: {
    key: 'mage',
    src: `${BASE}assets/units/mage_sheet.png`,
    frameWidth: 128,
    frameHeight: 128,
    cols: 4,
    rows: { walk: 0, attack: 1, die: 2 },
    fps: { walk: 6, attack: 10, die: 8 },
  },
  golem: {
    key: 'golem',
    src: `${BASE}assets/units/golem_sheet.png`,
    frameWidth: 128,
    frameHeight: 128,
    cols: 4,
    rows: { walk: 0, attack: 1, die: 2 },
    fps: { walk: 5, attack: 9, die: 7 },
  },
  skeleton: {
    key: 'skeleton',
    src: `${BASE}assets/units/skeleton_sheet.png`,
    frameWidth: 128,
    frameHeight: 128,
    cols: 4,
    rows: { walk: 0, attack: 1, die: 2 },
    fps: { walk: 8, attack: 11, die: 8 },
  },
  orc: {
    key: 'orc',
    src: `${BASE}assets/units/orc_sheet.png`,
    frameWidth: 128,
    frameHeight: 128,
    cols: 4,
    rows: { walk: 0, attack: 1, die: 2 },
    fps: { walk: 7, attack: 10, die: 8 },
  },
  darkknight: {
    key: 'darkknight',
    src: `${BASE}assets/units/darkknight_sheet.png`,
    frameWidth: 128,
    frameHeight: 128,
    cols: 4,
    rows: { walk: 0, attack: 1, die: 2 },
    fps: { walk: 6, attack: 10, die: 7 },
  },
};

class SpriteLoaderManager {
  private cache = new Map<string, HTMLImageElement>();
  private loaded = new Set<string>();
  private failed = new Set<string>();
  private preloaded = false;

  public load(key: string, url: string): HTMLImageElement {
    const existing = this.cache.get(key);
    if (existing) return existing;

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      this.loaded.add(key);
    };
    img.onerror = () => {
      this.failed.add(key);
    };
    img.src = url;
    this.cache.set(key, img);
    return img;
  }

  public preloadAll(): void {
    if (this.preloaded || typeof window === 'undefined') return;
    this.preloaded = true;
    this.load('arena_bg', ARENA_BG_URL);
    for (const [k, url] of Object.entries(CARD_IMAGE_URLS)) {
      this.load(`card_${k}`, url);
    }
    for (const cfg of Object.values(SPRITE_SHEET_CONFIGS)) {
      this.load(`sheet_${cfg.key}`, cfg.src);
    }
  }

  public getReadyImage(key: string): HTMLImageElement | null {
    if (!this.loaded.has(key) || this.failed.has(key)) return null;
    const img = this.cache.get(key);
    if (!img || !img.complete || img.naturalWidth === 0) return null;
    return img;
  }

  /**
   * Renders a specific frame from a loaded PNG Sprite-Sheet using
   * `ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh)`.
   * Falls back cleanly to an engraved heraldic medallion if the asset is still loading/missing.
   */
  public drawSpriteFrame(
    ctx: CanvasRenderingContext2D,
    unitKey: SpriteUnitKey,
    anim: SpriteAnimName,
    animTime: number,
    cx: number,
    cy: number,
    drawSize: number,
    options?: {
      hitFlash?: boolean;
      frosted?: boolean;
      fury?: boolean;
      team?: 'player' | 'enemy';
    },
  ): void {
    const cfg = SPRITE_SHEET_CONFIGS[unitKey];
    const img = this.getReadyImage(`sheet_${unitKey}`);
    const row = cfg.rows[anim] ?? 0;
    const fps = cfg.fps[anim] ?? 7;
    const rawCol = Math.floor(animTime * fps);
    const col = anim === 'die' ? Math.min(cfg.cols - 1, rawCol) : rawCol % cfg.cols;

    const sx = col * cfg.frameWidth;
    const sy = row * cfg.frameHeight;
    const sw = cfg.frameWidth;
    const sh = cfg.frameHeight;
    const dx = cx - drawSize / 2;
    const dy = cy - drawSize / 2;

    ctx.save();

    // Subtle team/fury ring on ground
    if (options?.fury && anim !== 'die') {
      ctx.strokeStyle = 'rgba(245, 196, 78, 0.9)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(cx, cy + drawSize * 0.34, drawSize * 0.38, drawSize * 0.14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (img) {
      if (options?.hitFlash) {
        ctx.filter = 'brightness(2.3) contrast(1.1)';
      } else if (options?.frosted) {
        ctx.filter = 'hue-rotate(170deg) saturate(1.4)';
      }
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, drawSize, drawSize);
      ctx.filter = 'none';
    } else {
      // Clean engraved fallback medallion while PNG loads (never stick-men!)
      const r = drawSize * 0.36;
      ctx.fillStyle = options?.hitFlash
        ? '#FFFFFF'
        : options?.team === 'enemy'
          ? '#6E1818'
          : '#233B59';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#C89B3C';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#F5E7C4';
      ctx.font = 'bold 11px Cinzel, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(unitKey.slice(0, 2).toUpperCase(), cx, cy);
    }

    ctx.restore();
  }
}

export const spriteLoader = new SpriteLoaderManager();
