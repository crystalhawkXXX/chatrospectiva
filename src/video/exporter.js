// Genera el archivo de vídeo. Prefiere WebCodecs (fotograma a fotograma, sin saltos);
// si no está disponible, graba en tiempo real con MediaRecorder.
import {
  AudioBufferSource, BlobSource, BufferTarget, canEncodeAudio, canEncodeVideo, CanvasSource, Conversion, Input, MP4, Mp4OutputFormat, Output, WEBM, WebMOutputFormat,
} from 'mediabunny';
import { AppError } from '../data/errors.js';
import { SAMPLE_RATE } from './music.js';
import { FPS } from './plan.js';
import { HEIGHT, WIDTH } from './text.js';

const VIDEO_BITRATE = 8_000_000; // ≈ 60 MB por minuto, bajo los 100 MB que documenta Meta
const AUDIO_BITRATE = 128_000;
const MAX_SECONDS = 60;
const RETRY = 'Cierra otras pestañas y programas, recarga la página y vuelve a intentarlo. También puedes elegir otro formato.';

const RECORDER_TYPES = {
  mp4: ['video/mp4;codecs="avc1.640028,mp4a.40.2"', 'video/mp4;codecs="avc1.42E028,mp4a.40.2"', 'video/mp4'],
  webm: ['video/webm;codecs="vp9,opus"', 'video/webm;codecs="vp8,opus"', 'video/webm'],
};

// Comprueba en este navegador qué se puede generar, de mejor a peor opción.
export async function detectFormats() {
  const formats = [];
  const video = { width: WIDTH, height: HEIGHT, bitrate: VIDEO_BITRATE };
  const audio = { numberOfChannels: 2, sampleRate: SAMPLE_RATE, bitrate: AUDIO_BITRATE };
  const can = async (v, a) => {
    try {
      return (await canEncodeVideo(v, video)) && (await canEncodeAudio(a, audio));
    } catch {
      return false;
    }
  };
  const recorder = (extension) => {
    if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return;
    const mime = RECORDER_TYPES[extension].find((type) => MediaRecorder.isTypeSupported(type));
    if (mime) formats.push({ id: `recorder-${extension}`, engine: 'recorder', extension, mime, label: `${extension.toUpperCase()} · grabación en tiempo real` });
  };

  if (typeof VideoEncoder !== 'undefined' && typeof AudioEncoder !== 'undefined') {
    if (await can('avc', 'aac')) formats.push({ id: 'codecs-mp4', engine: 'codecs', extension: 'mp4', video: 'avc', audio: 'aac', label: 'MP4 · H.264 + AAC (recomendado)' });
  }
  recorder('mp4');
  if (typeof VideoEncoder !== 'undefined' && typeof AudioEncoder !== 'undefined') {
    for (const codec of ['vp9', 'vp8']) {
      if (await can(codec, 'opus')) {
        formats.push({ id: 'codecs-webm', engine: 'codecs', extension: 'webm', video: codec, audio: 'opus', label: `WebM · ${codec.toUpperCase()} + Opus (hay que convertirlo)` });
        break;
      }
    }
  }
  recorder('webm');
  return formats;
}

const cancelled = () => new DOMException('Exportación cancelada', 'AbortError');
// Cede el turno a la interfaz sin depender de temporizadores, que se frenan en segundo plano.
const yieldToPage = () => new Promise((resolve) => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    port1.close();
    resolve();
  };
  port2.postMessage(0);
});

async function encode({ stage, music, format, signal, onProgress }) {
  const output = new Output({
    format: format.extension === 'mp4' ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat(),
    target: new BufferTarget(),
  });
  try {
    const video = new CanvasSource(stage.canvas, { codec: format.video, bitrate: VIDEO_BITRATE, keyFrameInterval: 1 });
    const audio = new AudioBufferSource({ codec: format.audio, bitrate: AUDIO_BITRATE });
    output.addVideoTrack(video, { frameRate: FPS });
    output.addAudioTrack(audio);
    await output.start();
    // Las dos pistas avanzan a la vez: el archivo se escribe intercalado y cada una espera a la otra.
    const audioDone = audio.add(music).then(() => audio.close());
    audioDone.catch(() => {}); // el fallo se recoge más abajo, al esperar a que termine
    const { frames } = stage.plan;
    const started3D = stage.is3D;
    for (let frame = 0; frame < frames; frame++) {
      if (signal.aborted) throw cancelled();
      stage.render(frame / FPS);
      if (stage.is3D !== started3D) throw new AppError('La tarjeta gráfica se ha reiniciado durante la exportación.', RETRY);
      await video.add(frame / FPS, 1 / FPS);
      if (frame % 5 === 0) {
        onProgress((frame / frames) * 0.97);
        await yieldToPage();
      }
    }
    video.close();
    await audioDone;
    await output.finalize();
    if (signal.aborted) throw cancelled();
    return new Blob([output.target.buffer], { type: `video/${format.extension}` });
  } catch (error) {
    if (output.state !== 'finalized') await output.cancel().catch(() => {});
    throw error;
  }
}

// MediaRecorder crea MP4 fragmentados. Se reempaqueta sin recomprimir en un MP4 normal, con el índice al principio.
async function flatten(blob) {
  const input = new Input({ source: new BlobSource(blob), formats: [MP4] });
  try {
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
    const conversion = await Conversion.init({ input, output });
    if (!conversion.isValid || conversion.discardedTracks.length) return blob;
    await conversion.execute();
    return new Blob([output.target.buffer], { type: 'video/mp4' });
  } finally {
    input.dispose();
  }
}

async function record({ stage, music, format, signal, onProgress }) {
  const context = new (globalThis.AudioContext ?? globalThis.webkitAudioContext)({ sampleRate: SAMPLE_RATE });
  let stream;
  let recorder;
  let source;
  const { duration } = stage.plan;
  try {
    await context.resume();
    const destination = context.createMediaStreamDestination();
    source = context.createBufferSource();
    source.buffer = music;
    source.connect(destination);
    stage.render(0);
    stream = stage.canvas.captureStream(FPS);
    stream.addTrack(destination.stream.getAudioTracks()[0]);
    recorder = new MediaRecorder(stream, { mimeType: format.mime, videoBitsPerSecond: VIDEO_BITRATE, audioBitsPerSecond: AUDIO_BITRATE });

    const chunks = [];
    await new Promise((resolve, reject) => {
      const interrupted = () => reject(new AppError('La grabación se ha interrumpido porque la pestaña ha dejado de estar visible.', 'Vuelve a exportar y deja esta pestaña a la vista hasta que termine.'));
      const onHidden = () => document.hidden && interrupted();
      document.addEventListener('visibilitychange', onHidden, { signal });
      signal.addEventListener('abort', () => reject(cancelled()), { once: true });
      recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);
      recorder.onerror = () => reject(new AppError('El navegador ha detenido la grabación.', RETRY));
      recorder.onstop = resolve;
      if (document.hidden) interrupted();
      recorder.start(1000);
      const origin = context.currentTime + 0.05;
      source.start(origin);
      let last = performance.now();
      const tick = () => {
        if (recorder.state !== 'recording' || signal.aborted) return;
        const now = performance.now();
        if (now - last > 1500) return reject(new AppError('El equipo se ha quedado parado durante la grabación y el vídeo saldría con saltos.', RETRY));
        last = now;
        const time = Math.max(0, context.currentTime - origin);
        if (time >= duration) return recorder.stop();
        stage.render(time);
        onProgress((time / duration) * 0.97);
        requestAnimationFrame(tick);
      };
      tick();
    });
    const blob = new Blob(chunks, { type: `video/${format.extension}` });
    return format.extension === 'mp4' ? await flatten(blob) : blob;
  } finally {
    if (recorder) {
      recorder.onstop = null;
      if (recorder.state !== 'inactive') recorder.stop();
    }
    stream?.getTracks().forEach((track) => track.stop());
    await context.close();
  }
}

// Abre el archivo terminado y confirma que está completo antes de ofrecerlo.
export async function inspectVideo(blob, expectedSeconds) {
  const input = new Input({ source: new BlobSource(blob), formats: [MP4, WEBM] });
  try {
    const video = await input.getPrimaryVideoTrack();
    const audio = await input.getPrimaryAudioTrack();
    const info = {
      width: await video.getDisplayWidth(),
      height: await video.getDisplayHeight(),
      videoCodec: await video.getCodec(),
      audioCodec: await audio.getCodec(),
      seconds: await input.computeDuration(),
      audioSeconds: await audio.computeDuration(),
      megabytes: blob.size / 1e6,
    };
    const complete = info.width === WIDTH && info.height === HEIGHT && info.seconds <= MAX_SECONDS && Math.abs(info.seconds - expectedSeconds) < 0.6 && Math.abs(info.audioSeconds - expectedSeconds) < 0.6;
    if (!complete) throw new Error('incompleto');
    return { ...info, instagramReady: info.videoCodec === 'avc' && info.audioCodec === 'aac' };
  } catch {
    throw new AppError('El vídeo ha salido incompleto y no se ha descargado.', RETRY);
  } finally {
    input.dispose();
  }
}

export async function exportVideo({ player, format, signal, onProgress }) {
  player.pause();
  let music;
  try {
    music = await player.getMusic();
  } catch {
    throw new AppError('No se ha podido crear la música, así que no se ha generado el vídeo.', RETRY);
  }
  const { stage } = player;
  try {
    const run = format.engine === 'codecs' ? encode : record;
    const blob = await run({ stage, music, format, signal, onProgress });
    const info = await inspectVideo(blob, stage.plan.duration);
    onProgress(1);
    return { blob, info, name: `chatrospectiva-2026${stage.model.isDemo ? '-demo' : ''}.${format.extension}` };
  } catch (error) {
    if (error.name === 'AbortError' || error.name === 'AppError') throw error;
    throw new AppError('El navegador no ha podido terminar el vídeo. No se ha descargado nada.', RETRY);
  } finally {
    player.draw();
  }
}
