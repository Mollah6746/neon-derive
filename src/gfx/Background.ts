import { Container, TilingSprite } from 'pixi.js';
import { CONFIG } from '../config';
import { gridTexture, starLayerTexture } from './textures';

/** Fond étoilé en parallaxe + grille néon qui suit le monde. */
export class Background {
  readonly view = new Container();
  private readonly layers: { sprite: TilingSprite; parallax: number }[] = [];

  constructor() {
    for (const l of CONFIG.starfield.layers) {
      const sprite = new TilingSprite({ texture: starLayerTexture(l.size, l.stars, l.maxRadius, l.nebulas) });
      this.layers.push({ sprite, parallax: l.parallax });
      this.view.addChild(sprite);
    }
    const grid = new TilingSprite({ texture: gridTexture(CONFIG.starfield.gridCell) });
    grid.alpha = 0.5;
    this.layers.push({ sprite: grid, parallax: 1 });
    this.view.addChild(grid);
  }

  /** Recale les couches sur la caméra (centre de l'écran = position caméra). */
  update(camX: number, camY: number, width: number, height: number): void {
    for (const { sprite, parallax } of this.layers) {
      sprite.width = width;
      sprite.height = height;
      sprite.tilePosition.set(-camX * parallax + width / 2, -camY * parallax + height / 2);
    }
  }
}
