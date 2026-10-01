import Phaser from 'phaser';
import { bus, type BusEvents } from './bus';
import { getDebugFlags } from './debug';
import { Boot } from './phaser-scenes/Boot';
import { Preload } from './phaser-scenes/Preload';
import { Sea, type SeaData } from './phaser-scenes/Sea';
import { VIEW } from './tuning';

/** Creates the Phaser game and wires React's bus commands to scenes.
    @returns teardown: removes listeners and destroys the game. */
export function createGame(parent: HTMLElement): () => void {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: VIEW.width,
    height: VIEW.height,
    backgroundColor: '#0C3C6E',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade' },
    scene: [Boot, Preload, Sea],
  });

  const offs = [
    bus.on('game:start', ({ level }) => {
      const data: SeaData = { level, flags: getDebugFlags() };
      game.scene.start('Sea', data);
    }),
    bus.on('game:pause', () => game.scene.pause('Sea')),
    bus.on('game:resume', () => game.scene.resume('Sea')),
    bus.on('game:quit', () => game.scene.stop('Sea')),
  ];

  if (import.meta.env.DEV) {
    window.__BUOY__ = {
      ...window.__BUOY__,
      listenerCount: (event) => bus.listenerCount(event as keyof BusEvents),
    };
  }

  return () => {
    for (const off of offs) off();
    game.destroy(true);
  };
}
