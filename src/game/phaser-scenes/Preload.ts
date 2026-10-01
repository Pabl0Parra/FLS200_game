import Phaser from 'phaser';
import { SLOTS, SLOT_KEYS, resolveSlotUrls, type SlotKey } from '../assets/manifest';
import { PLACEHOLDERS } from '../assets/placeholders';
import { bus } from '../bus';

/* Every file in src/assets/sprites (except the docs), as path → url. New files
   are picked up by the dev server; no code change needed. The glob is
   deliberately wider than *.png (and case-sensitive matching would miss
   buoy.PNG), so misnamed drops reach resolveSlotUrls and get reported. */
const FOUND = import.meta.glob<string>(['../../assets/sprites/*', '!../../assets/sprites/*.md'], {
  eager: true,
  query: '?url',
  import: 'default',
});

function makePlaceholder(scene: Phaser.Scene, key: SlotKey): void {
  const { w, h } = SLOTS[key].size;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  PLACEHOLDERS[key](tex.context, w, h);
  tex.refresh();
}

export class Preload extends Phaser.Scene {
  private failed: SlotKey[] = [];

  constructor() {
    super('Preload');
  }

  preload(): void {
    const { urls } = resolveSlotUrls(FOUND);
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      if ((SLOT_KEYS as string[]).includes(file.key)) this.failed.push(file.key as SlotKey);
    });
    for (const key of SLOT_KEYS) {
      const url = urls[key];
      if (url) this.load.image(key, url);
    }
  }

  create(): void {
    for (const key of SLOT_KEYS) {
      if (!this.textures.exists(key)) makePlaceholder(this, key);
    }
    const { missing, unknown } = resolveSlotUrls(FOUND);
    const placeholders = [...missing, ...this.failed];
    if (import.meta.env.DEV && (placeholders.length > 0 || unknown.length > 0)) {
      console.warn(
        `[sprites] placeholders in use: ${placeholders.join(', ') || 'none'}; ` +
          `files matching no slot: ${unknown.join(', ') || 'none'} (see src/assets/sprites/SPRITES.md)`,
      );
    }
    bus.emit('boot:ready');
  }
}
