// Reproductor de la vista previa. Con sonido, el reloj es el del audio: imagen y música no se desfasan.
import { renderMusic } from './music.js';
import { Stage } from './stage.js';

const AudioContextClass = globalThis.AudioContext ?? globalThis.webkitAudioContext;

export class Player {
  constructor(canvas, onChange) {
    this.stage = new Stage(canvas);
    this.onChange = onChange;
    this.time = 0;
    this.playing = false;
    this.preparing = false;
    this.muted = false;
    this.audioError = false;
    this.token = 0;
    this.signature = '';
  }

  emit() {
    this.onChange({ time: this.time, playing: this.playing, preparing: this.preparing, muted: this.muted, audioError: this.audioError, is3D: this.stage.is3D });
  }

  setContent(model, plan) {
    const signature = plan.scenes.map((s) => s.kind).join();
    if (signature !== this.signature) {
      this.pause();
      this.signature = signature;
      this.music = null;
      this.time = 0;
    }
    this.stage.setContent(model, plan);
    this.draw();
  }

  get duration() {
    return this.stage.plan.duration;
  }

  draw() {
    this.stage.render(Math.min(this.time, Math.max(0, this.duration - 1 / 30)));
    this.emit();
  }

  async getMusic() {
    if (!this.music) {
      const { signature } = this;
      const buffer = await renderMusic(this.stage.plan);
      if (signature !== this.signature) return buffer;
      this.music = buffer;
    }
    return this.music;
  }

  async play() {
    if (this.playing || this.preparing || !this.duration) return;
    const token = ++this.token;
    this.preparing = true;
    this.emit();
    let buffer = null;
    try {
      this.audio ??= new AudioContextClass();
      if (this.audio.state !== 'running') await this.audio.resume();
      buffer = await this.getMusic();
      this.audioError = false;
    } catch {
      this.audioError = true; // Se puede ver sin música; la exportación sí avisará y se detendrá.
    }
    if (token !== this.token) return;
    this.preparing = false;
    if (this.time >= this.duration - 0.05) this.time = 0;
    if (buffer) {
      this.gain = this.audio.createGain();
      this.gain.gain.value = this.muted ? 0 : 1;
      this.source = this.audio.createBufferSource();
      this.source.buffer = buffer;
      this.source.connect(this.gain).connect(this.audio.destination);
      this.source.start(0, this.time);
    }
    const clock = buffer ? () => this.audio.currentTime : () => performance.now() / 1000;
    const origin = clock() - this.time;
    this.playing = true;
    const tick = () => {
      if (!this.playing) return;
      this.time = clock() - origin;
      if (this.time >= this.duration) {
        this.time = this.duration;
        this.pause();
        return;
      }
      this.draw();
      this.frame = requestAnimationFrame(tick);
    };
    tick();
  }

  pause() {
    this.token++;
    this.preparing = false;
    this.playing = false;
    cancelAnimationFrame(this.frame);
    try {
      this.source?.stop();
    } catch { /* ya estaba parada */ }
    this.source = null;
    this.emit();
  }

  seek(time) {
    const resume = this.playing;
    this.pause();
    this.time = Math.min(this.duration, Math.max(0, time));
    this.draw();
    if (resume) this.play();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.gain) this.gain.gain.value = muted ? 0 : 1;
    this.emit();
  }

  dispose() {
    this.pause();
    this.audio?.close();
    this.stage.dispose();
  }
}
