import { GameEngine } from './core/GameEngine';

declare global {
  interface Window {
    __CONDUIT_ENGINE__?: GameEngine;
  }
}

function bootstrap(): void {
  const canvas = document.getElementById('renderCanvas');
  const uiRoot = document.getElementById('ui-root');

  if (!(canvas instanceof HTMLCanvasElement) || !(uiRoot instanceof HTMLElement)) {
    throw new Error('[TheConduit] Missing #renderCanvas or #ui-root in index.html');
  }

  const engine = new GameEngine({
    canvas,
    uiRoot,
    enableStubPreview: false,
  });

  window.__CONDUIT_ENGINE__ = engine;
  engine.start();

  void engine.loadFullMission().catch((err) => {
    console.error('[TheConduit] Mission bootstrap error:', err);
  });

  window.addEventListener('beforeunload', () => {
    engine.dispose();
  });
}

bootstrap();
