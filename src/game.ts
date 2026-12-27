export const game = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<meta name="theme-color" content="#101826" />
<title>Stop The Bar</title>
<style>
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #101826; overflow: hidden; touch-action: none; -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; }
  #game { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
  #game canvas { display: block; }
  .err { color: #dfeaff; font-family: Verdana, sans-serif; text-align: center; padding-top: 38vh; font-size: 16px; line-height: 1.7; }
</style>
</head>
<body>
<div id="game"></div>
<script src="https://cdn.jsdelivr.net/npm/phaser@3.80.1/dist/phaser.min.js"></script>
<script>
"use strict";
/* ============================================================
   STOP THE BAR - a marker sweeps back and forth. Tap to stop
   it inside the target zone. Dead center = PERFECT bonus.
   Land 10 hits before your 3 lives run out.
   ============================================================ */
(function () {

  var W = 450, H = 800;
  var FONT = '"Arial Rounded MT Bold","Segoe UI",Verdana,Arial,sans-serif';
  var LS_KEY = 'stopthebar_best';

  var CFG = {
    barX: 60, barW: 330, barY: 400, barH: 38,
    speed0: 300, speedStep: 45,
    zoneW0: 96, zoneWMin: 42,
    lives: 3, winLevel: 10
  };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadBest() {
    try { var v = parseInt(localStorage.getItem(LS_KEY) || '0', 10); return (Number.isFinite(v) && v > 0) ? v : 0; }
    catch (e) { return 0; }
  }
  function saveBest(v) { try { localStorage.setItem(LS_KEY, String(v)); } catch (e) {} }

  var SFX = function () { this.ctx = null; };
  SFX.prototype.unlock = function () {
    try {
      if (!this.ctx) { var AC = window.AudioContext || window.webkitAudioContext; if (AC) this.ctx = new AC(); }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(function () {});
    } catch (e) { this.ctx = null; }
  };
  SFX.prototype.ok = function () { return this.ctx && this.ctx.state === 'running'; };
  SFX.prototype.tone = function (f, d, type, v, slide, delay) {
    if (!this.ok()) return;
    var t0 = this.ctx.currentTime + (delay || 0);
    var o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t0 + d);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v || 0.22, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t0); o.stop(t0 + d + 0.05);
  };
  SFX.prototype.noise = function (d, v, delay) {
    if (!this.ok()) return;
    var t0 = this.ctx.currentTime + (delay || 0);
    var n = Math.max(1, Math.floor(this.ctx.sampleRate * (d || 0.08)));
    var buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    var arr = buf.getChannelData(0);
    for (var i = 0; i < n; i++) arr[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var src = this.ctx.createBufferSource(); src.buffer = buf;
    var f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1200;
    var g = this.ctx.createGain(); g.gain.value = v || 0.16;
    src.connect(f); f.connect(g); g.connect(this.ctx.destination);
    src.start(t0);
  };
  SFX.prototype.click = function () { this.tone(700, 0.05, 'sine', 0.16); };
  SFX.prototype.perfect = function () { [880, 1108, 1318].forEach(function (f, i) { this.tone(f, 0.14, 'triangle', 0.22, null, i * 0.07); }, this); };
  SFX.prototype.nice = function () { this.tone(660, 0.14, 'triangle', 0.22, 880); };
  SFX.prototype.miss = function () { this.tone(220, 0.18, 'sawtooth', 0.16, 120); this.noise(0.1, 0.12); };
  SFX.prototype.win = function () { [523, 659, 784, 1047, 1319].forEach(function (f, i) { this.tone(f, 0.22, 'triangle', 0.22, null, i * 0.11); }, this); };
  SFX.prototype.over = function () { this.tone(392, 0.2, 'sine', 0.26); this.tone(311, 0.24, 'sine', 0.26, null, 0.16); this.tone(233, 0.4, 'sine', 0.26, null, 0.32); };

  function makeTextures(scene) {
    var g1 = scene.add.graphics();
    g1.fillStyle(0xffffff, 1); g1.fillCircle(12, 12, 11);
    g1.generateTexture('p_circle', 24, 24); g1.destroy();
    var g2 = scene.add.graphics();
    g2.fillStyle(0xffffff, 1); g2.fillRoundedRect(0, 0, 14, 14, 4);
    g2.generateTexture('p_sq', 14, 14); g2.destroy();
  }

  function makeBg(scene, grad, blobs) {
    var tex = scene.textures.createCanvas('bg', W, H);
    var ctx = tex.getContext();
    var grd = ctx.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, grad[0]); grd.addColorStop(0.55, grad[1]); grd.addColorStop(1, grad[2]);
    ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
    tex.refresh();
    scene.add.image(0, 0, 'bg').setOrigin(0, 0).setDepth(-100);
    scene.rebuildAmbient = function () {
      if (scene.bgC) scene.bgC.destroy(true);
      scene.bgC = scene.add.container(0, 0).setDepth(-90);
      for (var i = 0; i < blobs.length; i++) {
        var b = blobs[i];
        var img = scene.add.image(b[0], b[1], 'p_circle').setScale(b[2]).setAlpha(b[3]).setTint(b[4]);
        scene.bgC.add(img);
        scene.tweens.add({ targets: img, x: b[0] + 40, y: b[1] - 36, duration: b[5], yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      }
    };
    scene.rebuildAmbient();
  }

  var StopTheBar = new Phaser.Class({
    Extends: Phaser.Scene,
    initialize: function StopTheBar() { Phaser.Scene.call(this, { key: 'game' }); },

    create: function () {
      makeTextures(this);
      makeBg(this, ['#1a2740', '#101826', '#080d16'],
        [[90, 170, 15, 0.05, 0x4cc9f0, 5600], [370, 540, 18, 0.04, 0x2a7ba8, 6600], [200, 730, 12, 0.05, 0x9ce4ff, 5000]]);
      this.sfx = new SFX();
      this.best = loadBest();   // best level reached
      this.menuC = null; this.overC = null; this.playC = null;
      this.MENU_WORDS = ['STOP', 'THE', 'BAR'];
      this.state = 'menu';
      this.buildHud();
      this.showMenu();
      this.input.on('pointerdown', this.onDown, this);
      // hidden-boot defense: some panes boot the scene while hidden so the
      // loop callback and sys.sceneUpdate stay NOOPs; drive update via the
      // UPDATE event instead so the game can never freeze on a dark canvas
      var self = this;
      this.sys.events.on('update', function (t, d) { self.update(t, d); });
      this.time.delayedCall(1, function () { self.sys.sceneUpdate = function () {}; });
    },

    buildHud: function () {
      this.scoreTxt = this.add.text(W / 2, 66, '', { fontFamily: FONT, fontSize: '50px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5).setDepth(100).setVisible(false);
      this.scoreTxt.setShadow(0, 3, 'rgba(0,0,0,0.35)', 6, true, true);
      this.subTxt = this.add.text(W / 2, 120, '', { fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color: '#8fc4e8' }).setOrigin(0.5).setDepth(100).setVisible(false);
      this.heartsG = this.add.graphics().setDepth(100).setVisible(false);
      this.streakTxt = this.add.text(W / 2, 540, '', { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#9ce4ff' }).setOrigin(0.5).setDepth(100).setVisible(false);
    },

    flashRect: function (color, alpha, dur) {
      var r = this.add.rectangle(W / 2, H / 2, W, H, color, alpha).setDepth(200);
      this.tweens.add({ targets: r, fillAlpha: 0, duration: dur || 220, ease: 'Quad.out', onComplete: function () { r.destroy(); } });
    },

    popText: function (x, y, str, color, size) {
      var t = this.add.text(x, y, str, { fontFamily: FONT, fontSize: (size || 24) + 'px', fontStyle: 'bold', color: color || '#ffffff' }).setOrigin(0.5).setDepth(150);
      t.setShadow(0, 3, 'rgba(0,0,0,0.4)', 6, true, true);
      this.tweens.add({ targets: t, y: y - 44, alpha: { from: 1, to: 0 }, scale: { from: 0.7, to: 1.1 }, duration: 750, ease: 'Cubic.out', onComplete: function () { t.destroy(); } });
    },

    burst: function (x, y, tint, count) {
      var em = this.add.particles(0, 0, 'p_circle', {
        speed: { min: 60, max: 230 }, angle: { min: 0, max: 360 }, gravityY: 500,
        lifespan: { min: 300, max: 560 }, scale: { start: 0.85, end: 0 }, tint: tint, emitting: false
      }).setDepth(140);
      em.explode(count || 12, x, y);
      this.time.delayedCall(800, function () { em.destroy(); });
    },

    showMenu: function () {
      this.clearAll();
      this.state = 'menu';
      this.scoreTxt.setVisible(false); this.subTxt.setVisible(false);
      this.heartsG.setVisible(false); this.streakTxt.setVisible(false);
      var c = this.add.container(0, 0).setDepth(60);
      this.menuC = c;
      var words = this.MENU_WORDS, li = 0;
      for (var r = 0; r < words.length; r++) {
        var n = words[r].length, gap = 7;
        var size = Math.min(52, Math.floor((W - 40 - (n - 1) * gap) / n));
        var total = n * size + (n - 1) * gap;
        var x0 = W / 2 - total / 2 + size / 2;
        var yy = 232 + r * (size + 12) - (words.length - 1) * (size + 12) / 2;
        for (var i = 0; i < n; i++) {
          li++;
          var hue = (195 + li * 20) % 360;
          var g = this.add.graphics();
          g.fillStyle(Phaser.Display.Color.HSLToColor(hue / 360, 0.55, 0.52).color, 1);
          g.fillRoundedRect(-size / 2, -size / 2, size, size, 10);
          g.fillStyle(Phaser.Display.Color.HSLToColor(hue / 360, 0.55, 0.66).color, 1);
          g.fillRoundedRect(-size / 2 + 3, -size / 2 + 3, size - 6, size * 0.3, 7);
          g.lineStyle(2, Phaser.Display.Color.HSLToColor(hue / 360, 0.55, 0.32).color, 0.85);
          g.strokeRoundedRect(-size / 2 + 1, -size / 2 + 1, size - 2, size - 2, 10);
          g.setPosition(x0 + i * (size + gap), yy).setScale(0);
          var t = this.add.text(x0 + i * (size + gap), yy, words[r][i], { fontFamily: FONT, fontSize: Math.floor(size * 0.56) + 'px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5).setAlpha(0);
          t.setShadow(0, 3, 'rgba(0,0,0,0.4)', 6, true, true);
          c.add([g, t]);
          this.tweens.add({ targets: g, scale: { from: 0, to: 1 }, duration: 420, delay: 120 + li * 55, ease: 'Back.Out' });
          this.tweens.add({ targets: t, alpha: { from: 0, to: 1 }, duration: 300, delay: 180 + li * 55 });
          this.tweens.add({ targets: [g, t], y: yy - 8, duration: 1000, delay: 1250 + li * 40, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        }
      }
      // demo bar
      var demo = this.add.graphics();
      demo.fillStyle(0x1a2740, 1); demo.fillRoundedRect(-165, -19, 330, 38, 19);
      demo.fillStyle(0x06d6a0, 1); demo.fillRoundedRect(-40, -15, 80, 30, 15);
      demo.fillStyle(0xffffff, 1); demo.fillCircle(90, 0, 15);
      demo.setPosition(W / 2, 420);
      c.add(demo);
      this.tweens.add({ targets: demo, scaleX: 1.04, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      var tag1 = this.add.text(W / 2, 502, 'Tap to stop the marker in the zone', { fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color: '#b8dff5' }).setOrigin(0.5).setAlpha(0);
      var tag2 = this.add.text(W / 2, 526, '10 hits win - dead center is PERFECT', { fontFamily: FONT, fontSize: '13px', color: '#6a94b8' }).setOrigin(0.5).setAlpha(0);
      c.add([tag1, tag2]);
      this.tweens.add({ targets: [tag1, tag2], alpha: { from: 0, to: 1 }, duration: 400, delay: 800 });
      if (this.best > 0) {
        var chip = this.add.graphics();
        chip.fillStyle(0xffffff, 0.1); chip.fillRoundedRect(-110, -21, 220, 42, 21);
        chip.lineStyle(1.5, 0xffffff, 0.22); chip.strokeRoundedRect(-110, -21, 220, 42, 21);
        chip.setPosition(W / 2, 574);
        var bt = this.add.text(W / 2, 574, 'BEST LEVEL  ' + this.best + '/10', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffd166' }).setOrigin(0.5);
        c.add([chip, bt]);
      }
      var tp = this.add.text(W / 2, 640, 'TAP TO PLAY', { fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5).setAlpha(0);
      tp.setShadow(0, 3, 'rgba(0,0,0,0.4)', 6, true, true);
      c.add(tp);
      this.tweens.add({ targets: tp, alpha: { from: 0, to: 1 }, duration: 300, delay: 650 });
      this.tweens.add({ targets: tp, scale: 1.07, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: 950 });
    },

    clearAll: function () {
      if (this.menuC) { this.menuC.destroy(true); this.menuC = null; }
      if (this.overC) { this.overC.destroy(true); this.overC = null; }
      if (this.playC) { this.playC.destroy(true); this.playC = null; }
      this.tweens.killAll();
      this.time.removeAllEvents();
      this.rebuildAmbient();
    },

    startGame: function () {
      this.clearAll();
      this.state = 'play';
      this.level = 1;
      this.lives = CFG.lives;
      this.perfects = 0;
      this.roundState = 'aiming';
      this.playC = this.add.container(0, 0).setDepth(5);
      // bar
      this.barG = this.add.graphics();
      this.drawBar();
      this.barG.setPosition(CFG.barX, CFG.barY);
      this.playC.add(this.barG);
      // marker
      this.marker = this.add.graphics();
      this.marker.fillStyle(0x000000, 0.35); this.marker.fillCircle(0, 4, 17);
      this.marker.fillStyle(0xffffff, 1); this.marker.fillCircle(0, 0, 15);
      this.marker.fillStyle(0x4cc9f0, 1); this.marker.fillCircle(-3, -4, 6);
      this.marker.setPosition(CFG.barX, CFG.barY).setDepth(20);
      this.playC.add(this.marker);
      this.markerX = CFG.barX;
      this.travel = 0;
      this.speed = CFG.speed0;
      this.zoneX = 0; this.zoneW = 0;
      this.newZone();
      this.scoreTxt.setVisible(true); this.subTxt.setVisible(true);
      this.heartsG.setVisible(true); this.streakTxt.setVisible(true);
      this.updateHud();
      this.sfx.tone(440, 0.12, 'triangle', 0.22, 660);
    },

    drawBar: function () {
      var g = this.barG;
      g.clear();
      g.fillStyle(0x000000, 0.3);
      g.fillRoundedRect(-6, -CFG.barH / 2 + 6, CFG.barW + 12, CFG.barH, CFG.barH / 2);
      g.fillStyle(0x1a2740, 1);
      g.fillRoundedRect(0, -CFG.barH / 2, CFG.barW, CFG.barH, CFG.barH / 2);
      g.fillStyle(0x24385c, 1);
      g.fillRoundedRect(4, -CFG.barH / 2 + 4, CFG.barW - 8, CFG.barH - 8, (CFG.barH - 8) / 2);
      if (this.zoneW > 0) {
        g.fillStyle(0x06d6a0, 0.95);
        g.fillRoundedRect(this.zoneX - CFG.barX, -CFG.barH / 2 + 3, this.zoneW, CFG.barH - 6, 12);
        g.fillStyle(0xffffff, 0.35);
        g.fillRoundedRect(this.zoneX - CFG.barX + this.zoneW * 0.35, -CFG.barH / 2 + 3, this.zoneW * 0.3, CFG.barH - 6, 8);
      }
      g.lineStyle(3, 0x2a7ba8, 1);
      g.strokeRoundedRect(0, -CFG.barH / 2, CFG.barW, CFG.barH, CFG.barH / 2);
    },

    newZone: function () {
      this.zoneW = Math.max(CFG.zoneWMin, CFG.zoneW0 - (this.level - 1) * 6);
      var lo = 24, hi = CFG.barW - this.zoneW - 24;
      this.zoneX = lo + Math.random() * (hi - lo);
      this.drawBar();
    },

    update: function (time, delta) {
      if (this.state !== 'play' || !this.playC) return;
      if (this.roundState !== 'aiming') return;
      var dt = Math.min(delta, 50) / 1000;
      this.travel += this.speed * dt;
      var ph = this.travel % (CFG.barW * 2);
      this.markerX = CFG.barX + (ph < CFG.barW ? ph : CFG.barW * 2 - ph);
      this.marker.x = this.markerX;
    },

    onDown: function (p) {
      this.sfx.unlock();
      if (this.state === 'menu') { this.startGame(); return; }
      if (this.state !== 'play' || this.roundState !== 'aiming') return;
      this.resolveHit();
    },

    resolveHit: function () {
      var self = this;
      this.roundState = 'resolve';
      var rel = this.markerX - CFG.barX;
      var inZone = rel >= this.zoneX && rel <= this.zoneX + this.zoneW;
      var centerDist = Math.abs(rel - (this.zoneX + this.zoneW / 2));
      var perfect = inZone && centerDist <= this.zoneW * 0.18;
      if (inZone) {
        this.level++;
        if (perfect) { this.perfects++; this.sfx.perfect(); this.flashRect(0x06d6a0, 0.16); this.popText(CFG.barX + CFG.barW / 2, CFG.barY - 70, 'PERFECT!', '#06d6a0', 30); this.burst(this.markerX, CFG.barY, [0x06d6a0, 0xffffff], 16); }
        else { this.sfx.nice(); this.popText(CFG.barX + CFG.barW / 2, CFG.barY - 70, 'NICE!', '#9ce4ff', 26); this.burst(this.markerX, CFG.barY, [0x4cc9f0, 0xffffff], 10); }
        this.marker.setScale(1.25);
        this.tweens.add({ targets: this.marker, scale: 1, duration: 180, ease: 'Quad.out' });
        this.updateHud();
        if (this.level > CFG.winLevel) {
          this.state = 'won';
          if (CFG.winLevel > this.best) { this.best = CFG.winLevel; saveBest(this.best); }
          this.sfx.win();
          this.time.delayedCall(600, function () {
            self.showModal(true, 'PERFECT TIMING!', [
              { label: 'LEVEL', value: self.level - 1 + '/' + CFG.winLevel, big: true },
              { label: 'PERFECTS', value: String(self.perfects) },
              { label: 'BEST LEVEL', value: self.best + '/10' }
            ]);
          });
          return;
        }
      } else {
        this.lives--;
        this.sfx.miss();
        this.cameras.main.shake(200, 0.01);
        this.flashRect(0xff4d6d, 0.18);
        this.popText(CFG.barX + CFG.barW / 2, CFG.barY - 70, 'MISSED!', '#ff4d6d', 28);
        this.updateHud();
        if (this.lives <= 0) {
          this.state = 'over';
          if (this.level - 1 > this.best) { this.best = this.level - 1; saveBest(this.best); }
          this.sfx.over();
          this.time.delayedCall(600, function () {
            self.showModal(false, 'OUT OF LIVES', [
              { label: 'LEVEL', value: (self.level - 1) + '/' + CFG.winLevel, big: true },
              { label: 'PERFECTS', value: String(self.perfects) },
              { label: 'BEST LEVEL', value: self.best + '/10' }
            ]);
          });
          return;
        }
      }
      this.time.delayedCall(650, function () {
        if (self.state !== 'play') return;
        self.speed = CFG.speed0 + (self.level - 1) * CFG.speedStep;
        self.newZone();
        self.roundState = 'aiming';
      });
    },

    updateHud: function () {
      this.scoreTxt.setText('LEVEL ' + Math.min(this.level, CFG.winLevel) + '/' + CFG.winLevel);
      this.subTxt.setText('Tap anywhere to stop the marker');
      this.streakTxt.setText('PERFECTS  ' + this.perfects);
      var hg = this.heartsG;
      hg.clear();
      for (var i = 0; i < CFG.lives; i++) {
        var x = W - 30 - i * 32, y = 62;
        hg.fillStyle(i < this.lives ? 0xef476f : 0x243050, 1);
        hg.fillCircle(x - 6, y - 3, 7);
        hg.fillCircle(x + 6, y - 3, 7);
        hg.fillTriangle(x - 13, y - 1, x + 13, y - 1, x, y + 13);
      }
    },

    showModal: function (win, headline, rows) {
      var self = this;
      this.state = 'over';
      var c = this.add.container(0, 0).setDepth(300);
      this.overC = c;
      var overlay = this.add.rectangle(W / 2, H / 2, W, H, 0x05071c, 0.62).setAlpha(0);
      c.add(overlay);
      this.tweens.add({ targets: overlay, alpha: { from: 0, to: 1 }, duration: 260 });
      var pw = 332, ph = 440, py = 380;
      var pc = this.add.container(W / 2, py).setAlpha(0).setScale(0.82);
      c.add(pc);
      var panelG = this.add.graphics();
      panelG.fillStyle(0x101c2e, 0.97);
      panelG.fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 26);
      panelG.lineStyle(2, 0x2a7ba8, 0.9);
      panelG.strokeRoundedRect(-pw / 2 + 1, -ph / 2 + 1, pw - 2, ph - 2, 26);
      panelG.fillStyle(0xffffff, 0.05);
      panelG.fillRoundedRect(-pw / 2 + 12, -ph / 2 + 12, pw - 24, 64, 16);
      pc.add(panelG);
      var hl = this.add.text(0, -172, headline, { fontFamily: FONT, fontSize: '32px', fontStyle: 'bold', color: win ? '#ffd166' : '#ffffff' }).setOrigin(0.5);
      hl.setShadow(0, 3, 'rgba(0,0,0,0.4)', 6, true, true);
      pc.add(hl);
      for (var i = 0; i < rows.length; i++) {
        var row = rows[i], yL = -118 + i * 76;
        var lab = this.add.text(0, yL, row.label, { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#6a94b8' }).setOrigin(0.5).setAlpha(0.9);
        var val = this.add.text(0, yL + 34, row.value, { fontFamily: FONT, fontSize: row.big ? '38px' : '24px', fontStyle: 'bold', color: row.big ? (win ? '#ffe08a' : '#ffffff') : '#b8dff5' }).setOrigin(0.5);
        pc.add([lab, val]);
      }
      var retry = this.makeButton(0, 124, 252, 58, win ? 'PLAY AGAIN' : 'RETRY', 1, function () {
        self.overC.destroy(true); self.overC = null; self.startGame();
      });
      var menu = this.makeButton(0, 196, 252, 44, 'MENU', 0, function () {
        self.overC.destroy(true); self.overC = null; self.showMenu();
      });
      pc.add([retry, menu]);
      var sfFix = function (obj) { if (obj.setScrollFactor) obj.setScrollFactor(0); if (obj.list) for (var i = 0; i < obj.list.length; i++) sfFix(obj.list[i]); };
      sfFix(c);
      this.tweens.add({ targets: pc, alpha: { from: 0, to: 1 }, scale: { from: 0.82, to: 1 }, duration: 320, ease: 'Back.Out' });
      if (win) this.confetti();
    },

    makeButton: function (x, y, w, h, label, kind, cb) {
      var c = this.add.container(x, y);
      var g = this.add.graphics();
      var main = kind === 1;
      var base = main ? 0x4cc9f0 : 0x1d3550;
      var dark = main ? 0x2a9dbf : 0x142640;
      var draw = function (down) {
        g.clear();
        g.fillStyle(0x000000, 0.28);
        g.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, h / 2);
        g.fillStyle(down ? dark : base, 1);
        g.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
        g.fillStyle(0xffffff, down ? 0.1 : 0.18);
        g.fillRoundedRect(-w / 2 + 4, -h / 2 + 3, w - 8, h * 0.42, h * 0.2);
        g.lineStyle(2, main ? 0x9ce4ff : 0x2a7ba8, 0.9);
        g.strokeRoundedRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, h / 2);
      };
      draw(false);
      var t = this.add.text(0, 1, label, { fontFamily: FONT, fontSize: (h >= 52 ? '22px' : '19px'), fontStyle: 'bold', color: main ? '#06283a' : '#b8dff5' }).setOrigin(0.5);
      t.setShadow(0, 2, 'rgba(0,0,0,0.25)', 4, true, true);
      c.add([g, t]);
      c.setInteractive(new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h), Phaser.Geom.Rectangle.Contains);
      c.on('pointerdown', function () { draw(true); c.setScale(0.95); this.sfx.unlock(); this.sfx.click(); }, this);
      c.on('pointerout', function () { draw(false); c.setScale(1); });
      c.on('pointerup', function () { draw(false); c.setScale(1); cb(); });
      return c;
    },

    confetti: function () {
      var em = this.add.particles(0, 0, 'p_sq', {
        speed: { min: 130, max: 360 }, angle: { min: 205, max: 335 }, gravityY: 520,
        lifespan: { min: 900, max: 1700 }, scale: { start: 1, end: 0.15 }, rotate: { start: 0, end: 360 },
        tint: [0xffd166, 0xef476f, 0x06d6a0, 0x4cc9f0, 0xff9770, 0xffffff], emitting: false
      }).setDepth(330);
      em.explode(24, W * 0.3, 240);
      em.explode(24, W * 0.7, 240);
      this.time.delayedCall(2000, function () { em.destroy(); });
    }
  });

  if (window.Phaser) {
    var game = new Phaser.Game({
      type: Phaser.AUTO, parent: 'game', width: W, height: H,
      backgroundColor: '#101826', banner: false, audio: { noAudio: true },
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      render: { antialias: true },
      scene: [StopTheBar]
    });
    window.G = { get scene() { return game.scene.getScene('game'); } };
  } else {
    document.getElementById('game').innerHTML = '<div class="err">Needs internet: Phaser CDN could not be loaded.<br>Please reconnect and refresh the page.</div>';
  }

})();
</script>
</body>
</html>

`;
