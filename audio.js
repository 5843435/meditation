// 瞑想音楽生成 — Web Audio API
class MeditationAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.nodes = [];
    this.bellTimeout = null;
    this.bowlInterval = null;
  }

  _ensureContext() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  // 温かいパッド音（協和音程のみ）
  _createPad() {
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // C4-G4-C5 の協和音（完全5度＋オクターブ）で温かみのある音
    const voices = [
      { freq: 261.6, gain: 0.035, type: 'sine' },      // C4
      { freq: 392.0, gain: 0.020, type: 'sine' },      // G4
      { freq: 523.3, gain: 0.012, type: 'sine' },      // C5
      { freq: 329.6, gain: 0.015, type: 'triangle' },  // E4（三角波で柔らかく）
    ];

    voices.forEach((v, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = v.type;
      osc.frequency.setValueAtTime(v.freq, now);

      // とてもゆっくりな揺れ（ビブラートではなくコーラス的な広がり）
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(0.03 + i * 0.01, now);
      lfoGain.gain.setValueAtTime(v.freq * 0.001, now); // ごくわずか
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(now);

      // ゆっくりフェードイン（6秒）
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(v.gain, now + 6);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);

      this.nodes.push(osc, gain, lfo, lfoGain);
    });
  }

  // そよ風のようなノイズ
  _createBreathNoise() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    // バンドパスで高音だけ通す（風の音）
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(800, now);
    filter.Q.setValueAtTime(0.5, now);

    // 呼吸のように音量が上下
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.008, now + 6);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(0.12, now); // 8秒で1サイクル
    lfoGain.gain.setValueAtTime(0.005, now);
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    lfo.start(now);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);

    this.nodes.push(noise, filter, gain, lfo, lfoGain);
  }

  // シンギングボウル（調和的な倍音のみ）
  _playBowl() {
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // C5〜E5 の範囲でランダム（明るく温かい帯域）
    const fundamental = 523 + Math.random() * 137;
    // 調和的な倍音のみ（整数比）
    const partials = [1, 2, 3, 4];
    const decays = [5, 3, 2, 1.5];
    const volumes = [0.025, 0.012, 0.006, 0.003];

    partials.forEach((ratio, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(fundamental * ratio, now);

      // アタックをほんの少しだけ入れてカチッとさせない
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(volumes[i], now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decays[i]);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + decays[i] + 0.1);
    });
  }

  // 終了ベル音（澄んだ高音）
  _playBell() {
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const freq = 880; // A5 — 澄んだ高音
    const partials = [1, 2, 3];
    const volumes = [0.06, 0.025, 0.01];

    partials.forEach((ratio, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, now);

      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(volumes[i], now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 4);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 4.1);
    });
  }

  // 瞑想音楽を開始
  start(durationSec) {
    this._ensureContext();
    const ctx = this.ctx;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(1, ctx.currentTime);
    this.masterGain.connect(ctx.destination);

    this._createPad();
    this._createBreathNoise();

    // 定期的にシンギングボウルを鳴らす（12-20秒ごと、控えめに）
    const scheduleBowl = () => {
      this._playBowl();
      const next = 12000 + Math.random() * 8000;
      this.bowlInterval = setTimeout(() => scheduleBowl(), next);
    };
    this.bowlInterval = setTimeout(() => scheduleBowl(), 4000);

    // 終了4秒前からフェードアウト
    const fadeStart = Math.max(0, (durationSec - 4) * 1000);
    this.bellTimeout = setTimeout(() => {
      this._fadeOutDrone();
    }, fadeStart);
  }

  _fadeOutDrone() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.linearRampToValueAtTime(0, now + 3.5);
  }

  // ベル音を3回鳴らす（終了通知）
  playEndBells() {
    this._ensureContext();

    if (!this.masterGain) {
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
    }
    this.masterGain.gain.setValueAtTime(1, this.ctx.currentTime);

    this._playBell();
    setTimeout(() => this._playBell(), 1500);
    setTimeout(() => this._playBell(), 3000);
  }

  // すべて停止
  stop() {
    clearTimeout(this.bellTimeout);
    clearTimeout(this.bowlInterval);

    this.nodes.forEach(node => {
      try { node.stop(); } catch (_) {}
      try { node.disconnect(); } catch (_) {}
    });
    this.nodes = [];

    if (this.masterGain) {
      try { this.masterGain.disconnect(); } catch (_) {}
      this.masterGain = null;
    }
  }
}

window.MeditationAudio = MeditationAudio;
