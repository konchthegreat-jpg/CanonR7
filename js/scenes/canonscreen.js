/* Canon-style camera screen, rendered to a CanvasTexture.
   Modes: 'live' (stock UI), 'photo' (last shot review), 'off'. */

import * as THREE from 'three';

export class CanonScreen {
  constructor(w = 512, h = 340) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.mode = 'live';
    this.photo = null;
    this.flashMsgUntil = 0;
    this.draw();
  }

  setPhoto(imgBitmap, until) {
    this.mode = 'photo';
    this.photo = imgBitmap;
    this.flashMsgUntil = until;
    this.draw();
  }

  clearPhoto() {
    this.mode = 'live';
    this.photo = null;
    this.draw();
  }

  draw(state = {}) {
    const g = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    const now = performance.now();

    g.fillStyle = '#07090a';
    g.fillRect(0, 0, W, H);

    if (this.mode === 'photo' && this.photo) {
      g.drawImage(this.photo, 0, 0, W, H);
      g.fillStyle = 'rgba(0,0,0,.5)';
      g.fillRect(0, H - 34, W, 34);
      g.fillStyle = '#fff';
      g.font = '600 15px monospace';
      g.fillText('IMG 0001   RAW   ' + new Date().toLocaleTimeString(), 12, H - 12);
      if (now < this.flashMsgUntil) {
        g.fillStyle = 'rgba(118,185,0,.85)';
        g.fillRect(W / 2 - 70, 10, 140, 26);
        g.fillStyle = '#0b1005';
        g.font = '700 13px monospace';
        g.textAlign = 'center';
        g.fillText('CARD WRITING…', W / 2, 27);
        g.textAlign = 'left';
      }
    } else {
      /* live view mock */
      g.fillStyle = '#101614';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#1a2320';
      g.fillRect(0, 0, W, 30);
      g.fillRect(0, H - 34, W, 34);

      g.fillStyle = '#dfe6e2';
      g.font = '600 15px monospace';
      g.fillText('P', 12, 20);
      g.fillText(state.shutter || '1/250', W * 0.32, 20);
      g.fillText(state.aperture || 'F5.6', W * 0.52, 20);
      g.fillText('ISO ' + (state.iso || '400'), W * 0.7, 20);
      g.fillStyle = '#76B900';
      g.fillText('RAW', W - 46, 20);

      /* AF frame */
      g.strokeStyle = '#e8f2e2';
      g.lineWidth = 2;
      g.strokeRect(W / 2 - 34, H / 2 - 24, 68, 48);
      g.fillStyle = '#76B900';
      g.fillRect(W / 2 - 2, H / 2 - 2, 4, 4);

      /* grid thirds */
      g.strokeStyle = 'rgba(255,255,255,.14)';
      g.lineWidth = 1;
      for (let i = 1; i < 3; i++) {
        g.beginPath(); g.moveTo((W / 3) * i, 30); g.lineTo((W / 3) * i, H - 34); g.stroke();
        g.beginPath(); g.moveTo(0, 30 + ((H - 64) / 3) * i); g.lineTo(W, 30 + ((H - 64) / 3) * i); g.stroke();
      }

      /* AF points row */
      for (let i = 0; i < 9; i++) {
        g.fillStyle = i === 4 ? '#76B900' : 'rgba(255,255,255,.35)';
        g.fillRect(W * 0.12 + i * (W * 0.095), 38, 3, 3);
      }

      g.fillStyle = '#dfe6e2';
      g.font = '600 14px monospace';
      g.fillText(state.shutter || '1/250', 12, H - 14);
      g.fillText(state.aperture || 'F5.6', W * 0.32, H - 14);
      g.fillText('ISO ' + (state.iso || '400'), W * 0.52, H - 14);
      /* battery */
      g.strokeStyle = '#dfe6e2';
      g.strokeRect(W - 40, H - 26, 24, 12);
      g.fillRect(W - 16, H - 23, 3, 6);
      g.fillRect(W - 38, H - 24, 14, 8);

      g.fillStyle = 'rgba(255,255,255,.4)';
      g.font = '11px monospace';
      g.fillText('EOS', 12, 46);
    }
    this.texture.needsUpdate = true;
  }
}
