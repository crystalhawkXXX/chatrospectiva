// Pista original generada por código (Web Audio). Se renderiza una vez y esa misma pista
// suena en la vista previa y va en el vídeo.
import { seededRandom } from '../data/demo.js';
import { BPM } from './plan.js';

export const SAMPLE_RATE = 48000;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
const FADE = 2.5;
const TAIL = 1.5; // cola del eco, que se solapa con la escena siguiente
const PEAK = 0.84; // ≈ −1,5 dB: deja margen para que no sature al comprimir

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
// Fa mayor: Fa – Re m – Si♭ – Do, con novenas y séptimas.
const CHORDS = [
  { bass: 41, notes: [57, 60, 64, 67] },
  { bass: 38, notes: [57, 60, 65, 69] },
  { bass: 34, notes: [58, 62, 65, 69] },
  { bass: 36, notes: [55, 60, 62, 67] },
];
const RIFF = [0, 2, 3, 1, 2, 3, 1, 2, 0, 3, 2, 1, 3, 2, 1, 3];

// Cada escena se genera aparte (mucho más rápido que una sola pasada con miles de notas).
function renderScene({ kind, duration }, index, final) {
  const end = duration + (final ? 0 : TAIL);
  const ctx = new OfflineAudioContext(2, Math.round(end * SAMPLE_RATE), SAMPLE_RATE);
  const random = seededRandom(128 + index);
  const master = ctx.destination;

  const music = ctx.createGain(); // se agacha con cada bombo
  music.connect(master);
  const drums = ctx.createGain();
  drums.connect(master);

  const echo = ctx.createDelay(1);
  echo.delayTime.value = BEAT * 0.75;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.35;
  const echoTone = ctx.createBiquadFilter();
  echoTone.type = 'lowpass';
  echoTone.frequency.value = 2600;
  echo.connect(echoTone).connect(feedback).connect(echo);
  echoTone.connect(music);

  const noise = ctx.createBuffer(1, SAMPLE_RATE * 2, SAMPLE_RATE);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = random() * 2 - 1;

  function tone({ at, length, freq, type, gain, cutoff = 8000, sweep, attack = 0.005, pan = 0, detune = 0, send = 0, bus = music }) {
    if (at >= end) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (sweep) osc.frequency.exponentialRampToValueAtTime(sweep, at + length * 0.5);
    osc.detune.value = detune;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, cutoff * 0.35), at + length);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(gain, at + attack);
    amp.gain.setTargetAtTime(0, at + Math.max(attack, length * 0.45), length * 0.18);
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    osc.connect(filter).connect(amp).connect(panner).connect(bus);
    if (send) {
      const amount = ctx.createGain();
      amount.gain.value = send;
      panner.connect(amount).connect(echo);
    }
    osc.start(at);
    osc.stop(at + length * 1.5 + 0.05);
  }

  function hiss({ at, length, gain, type, freq, to = freq, rise = false }) {
    if (at >= end) return;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(rise ? 0.0001 : gain, at);
    amp.gain.exponentialRampToValueAtTime(rise ? gain : 0.0001, at + length);
    source.connect(filter).connect(amp).connect(drums);
    source.start(at, random());
    source.stop(at + length);
  }

  function kick(at) {
    tone({ at, length: 0.32, freq: 150, sweep: 44, type: 'sine', gain: 0.95, bus: drums, attack: 0.002 });
    music.gain.setValueAtTime(0.45, at);
    music.gain.linearRampToValueAtTime(1, at + BEAT * 0.75);
  }

  const calm = kind === 'intro';
  const lift = kind === 'topics' || kind === 'profile';

  if (index > 0) {
    hiss({ at: 0, length: 1.4, gain: 0.2, type: 'highpass', freq: 3500 }); // plato en el cambio
    tone({ at: 0, length: 0.9, freq: 90, sweep: 32, type: 'sine', gain: 0.55, bus: drums });
  }
  if (!final) hiss({ at: duration - BAR / 2, length: BAR / 2 - 0.01, gain: 0.13, type: 'bandpass', freq: 500, to: 7000, rise: true });

  for (let bar = 0; bar * BAR < duration - 0.01; bar++) {
    const at = bar * BAR;
    const chord = CHORDS[bar % 4];
    chord.notes.forEach((note, i) => {
      for (const detune of [-7, 7]) tone({ at, length: BAR, freq: hz(note), type: 'sawtooth', gain: 0.036, cutoff: calm ? 900 + bar * 500 : 2200, attack: 0.09, pan: (i - 1.5) * 0.35, detune });
    });

    for (let step = 0; step < 16; step++) {
      const when = at + (step * BEAT) / 4;
      if (when >= duration) break;
      const beat = step % 4 === 0;
      if (calm ? step % 2 === 0 : lift || step % 3 !== 1) {
        const note = chord.notes[RIFF[(step + index * 5) % 16]] + (lift && step % 8 === 6 ? 24 : 12);
        tone({ at: when, length: 0.2, freq: hz(note), type: index % 2 ? 'square' : 'triangle', gain: index % 2 ? 0.05 : 0.13, cutoff: 3800, pan: step % 2 ? 0.45 : -0.45, send: 0.35 });
      }
      if (calm && bar < 2) continue;
      if (beat) kick(when);
      if (step % 4 === 2) hiss({ at: when, length: 0.07, gain: 0.16, type: 'highpass', freq: 8000 });
      if (calm) continue;
      if (step % 2 === 1) hiss({ at: when, length: 0.03, gain: 0.06, type: 'highpass', freq: 9500 });
      if (step === 4 || step === 12) hiss({ at: when, length: 0.17, gain: 0.34, type: 'bandpass', freq: 1700 });
      if (step % 4 !== 0) tone({ at: when, length: 0.16, freq: hz(chord.bass + (step % 8 === 7 ? 12 : 0)), type: 'sawtooth', gain: 0.24, cutoff: 650 });
    }
  }

  return ctx.startRendering();
}

export async function renderMusic(plan) {
  if (typeof OfflineAudioContext === 'undefined') throw new Error('Web Audio no disponible');
  const last = plan.scenes.length - 1;
  const parts = await Promise.all(plan.scenes.map((scene, i) => renderScene(scene, i, i === last)));

  const end = plan.duration;
  const ctx = new OfflineAudioContext(2, Math.round(end * SAMPLE_RATE), SAMPLE_RATE);
  const master = ctx.createGain();
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -16;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.16;
  master.connect(compressor).connect(ctx.destination);
  master.gain.setValueAtTime(0.7, 0);
  master.gain.setValueAtTime(0.7, end - FADE);
  master.gain.linearRampToValueAtTime(0, end - 0.05);
  parts.forEach((part, i) => {
    const source = ctx.createBufferSource();
    source.buffer = part;
    source.connect(master);
    source.start(plan.scenes[i].start);
  });

  const buffer = await ctx.startRendering();
  const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
  let peak = 0;
  for (const data of channels) for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  if (!(peak > 0)) throw new Error('La pista ha salido vacía');
  for (const data of channels) for (let i = 0; i < data.length; i++) data[i] *= PEAK / peak;
  return buffer;
}
