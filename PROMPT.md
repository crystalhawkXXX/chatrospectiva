# El prompt

Cópialo entero (botón de copiar, arriba a la derecha del recuadro), pégalo en un chat nuevo de **Claude** y espera al vídeo.

Úsalo solo en el chat (web o app). No lo pegues en herramientas que ejecutan programas en tu ordenador: está pensado para el entorno aislado del chat.

Con **ChatGPT gratis** es mejor usar la web: crear el vídeo en el chat puede agotar su límite antes de terminar.

~~~text
Crea y dame para descargar un vídeo MP4 vertical con el resumen de mi año 2026 contigo, para mis historias de Instagram. No soy técnico: hazlo tú todo con tu herramienta de Python y no me enseñes código ni me des instrucciones de programación.

PASO 1. Reúne los datos con lo que recuerdes de mí y de nuestros chats anteriores.
- No inventes nada y no des cifras: no puedes contar los chats.
- Lo verá todo el mundo. Fuera nombres de personas, empresas, lugares concretos, salud, dinero, política, religión, relaciones y cualquier cosa íntima. Si dudas, fuera.
- Sé concreto, con humor amable y en español, sin emojis ni halagos genéricos.
- Si no recuerdas nada de mí, no hagas el vídeo todavía: pregúntame en un solo mensaje para qué te he usado este año, qué fue lo más curioso y qué quiero hacer en 2027. Con mi respuesta, sigue.

PASO 2. Copia el programa de abajo tal cual y cambia solo las líneas de DATOS. Lo que no sepas, déjalo como "" o [].
- IA: tu nombre (ChatGPT o Claude).
- TEMAS: de 3 a 5 temas de los que más hemos hablado, del más al menos frecuente, de 1 a 3 palabras.
- PALABRA: la palabra que resume mi año. PALABRA_MOTIVO: por qué, máximo 90 caracteres.
- MOMENTO: lo más curioso o memorable que hicimos, máximo 100 caracteres.
- PERFIL: un mote divertido de 2 a 4 palabras. PERFIL_FRASE: por qué, máximo 100 caracteres.
- RETO: un reto divertido para 2027, máximo 80 caracteres.

PASO 3. Ejecútalo. Si escribe SIGUE o se corta por tiempo, ejecuta lo mismo otra vez: continúa donde estaba. Cuando escriba LISTO, dame el archivo MP4 para descargar y dime en una lista corta los textos que salen, por si quiero cambiar algo.
Si de verdad no puedes ejecutar Python o crear el MP4, dímelo claro, sin fingir que lo has hecho, y dame los datos en un bloque JSON con estas claves: temas, palabra, palabra_motivo, momento, perfil, perfil_frase, reto_2027.

```python
import glob, hashlib, math, os, shutil, subprocess, sys, time, wave
from functools import lru_cache
import numpy as np
from PIL import Image, ImageDraw, ImageFont

# DATOS
IA = "ChatGPT"
TEMAS = ["", "", ""]
PALABRA = ""
PALABRA_MOTIVO = ""
MOMENTO = ""
PERFIL = ""
PERFIL_FRASE = ""
RETO = ""
# FIN DE DATOS

W, H, FPS, DUR, T0 = 1080, 1920, 30, 4, time.time()
OUT = next((p for p in ("/mnt/user-data/outputs", "/mnt/data") if os.path.isdir(p)), ".")
TMP = os.path.join(OUT if OUT == "." else "/tmp", "resumen_tmp")
os.makedirs(TMP, exist_ok=True)

def ffmpeg():
    if shutil.which("ffmpeg"): return "ffmpeg"
    try: import imageio_ffmpeg
    except ImportError:
        subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", "imageio-ffmpeg==0.8.2"], check=True)
        import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()
FF = ffmpeg()

def find_font():
    files = [f for d in ("/usr/share/fonts", "/usr/local/share/fonts", "C:/Windows/Fonts") for f in glob.glob(d + "/**/*.ttf", recursive=True)]
    try:
        import matplotlib
        files += glob.glob(os.path.join(matplotlib.get_data_path(), "fonts/ttf/*.ttf"))
    except ImportError: pass
    for name in ("poppins-bold", "montserrat-bold", "lato-bold", "opensans-bold", "roboto-bold", "liberationsans-bold", "dejavusans-bold", "arialbd"):
        for f in files:
            if os.path.basename(f).lower() == name + ".ttf": return f
FONT = find_font()
@lru_cache(None)
def font(size): return ImageFont.truetype(FONT, size) if FONT else ImageFont.load_default(size)

def clean(s): return " ".join("".join(c for c in str(s) if ord(c) < 0x250 or 0x2010 <= ord(c) <= 0x2026).split())
def fit(text, biggest, smallest, max_h, width=918):
    for size in range(biggest, smallest - 1, -4):
        lines, line = [], ""
        for word in text.split():
            trial = (line + " " + word).strip()
            if line and font(size).getlength(trial) > width: lines.append(line); line = word
            else: line = trial
        lines.append(line)
        if len(lines) * size * 1.16 <= max_h and max(font(size).getlength(l) for l in lines) <= width: break
    return [(l, size) for l in lines]

@lru_cache(None)
def bubble(color, size, angle):
    s = size * 2
    im = Image.new("RGBA", (s * 2, s * 2), color + (0,)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((s * .5, s * .6, s * 1.5, s * 1.3), s * .2, fill=color + (255,))
    d.polygon([(s * .68, s * 1.2), (s * 1.02, s * 1.2), (s * .66, s * 1.55)], fill=color + (255,))
    return im.rotate(angle, Image.BICUBIC).resize((size * 2, size * 2), Image.LANCZOS)
def put(im, color, x, y, size, angle):
    b = bubble(color, max(12, int(size / 6) * 6), int(angle / 5) * 5)
    im.paste(b, (int(x - b.width / 2), int(y - b.height / 2)), b)

def shapes(im, kind, t, cols):
    if kind == 0:
        ring = [(a := i * math.tau / 16 + t * .7, math.sin(a)) for i in range(16)]
        for back in (True, False):
            for i, (a, z) in enumerate(ring):
                if (z < 0) == back: put(im, cols[i % 3], 540 + 440 * math.cos(a), 1560 + 95 * z, 78 + 30 * z, 14 * math.sin(t * 2 + i))
            if back: put(im, cols[3], 540, 1540 + 18 * math.sin(t * 2), 470, 6 * math.sin(t * 1.3))
    elif kind == 1:
        for i in range(48):
            x, y = i % 8, i // 8
            put(im, cols[(x + y) % 4], 85 + x * 130, 1330 + y * 112 + 26 * math.sin(t * 3 + x * .8 + y * .5), 88 + 18 * math.sin(t * 3 + x + y), 0)
    else:
        for i in range(40):
            a = i * .33 + t * 1.6; z = math.cos(a) * (1 if i % 2 else -1)
            put(im, cols[(i % 2) * 2 + (z > 0)], i * 28 - 5, 1570 + 200 * math.sin(a) * (1 if i % 2 else -1), 84 + 26 * z, 10 * math.sin(a))

INK, CREAM = (30, 18, 14), (255, 246, 230)
LOOKS = [((255, 122, 74), INK, [(255, 212, 64), (255, 178, 214), (255, 236, 208), (255, 246, 230)]), ((8, 84, 66), CREAM, [(255, 112, 56), (58, 120, 255), (240, 190, 40), (120, 214, 160)]),
    ((66, 18, 160), CREAM, [(226, 40, 90), (64, 98, 255), (160, 84, 255), (255, 190, 60)]), ((255, 160, 210), INK, [(255, 112, 64), (255, 214, 64), (150, 90, 240), (255, 246, 230)]),
    ((255, 196, 46), INK, [(255, 112, 72), (255, 150, 205), (200, 240, 70), (255, 246, 230)]), ((14, 46, 112), CREAM, [(20, 150, 130), (230, 50, 110), (120, 80, 255), (70, 130, 255)]),
    ((46, 16, 24), CREAM, [(236, 84, 32), (100, 60, 230), (20, 140, 105), (190, 30, 100)])]

temas = [clean(x) for x in TEMAS if clean(x)][:5]
IA, PALABRA, PALABRA_MOTIVO, MOMENTO, PERFIL, PERFIL_FRASE, RETO = map(clean, (IA, PALABRA, PALABRA_MOTIVO, MOMENTO, PERFIL, PERFIL_FRASE, RETO))
scenes = [("Mi año con " + IA, "Así fue mi 2026", "", [], 0)]
if temas: scenes.append(("De qué hablamos", "Mis temas del año", "", [f"{i + 1}. {x}" for i, x in enumerate(temas)], 1))
if PALABRA: scenes.append(("Mi palabra del año", PALABRA[:1].upper() + PALABRA[1:], PALABRA_MOTIVO, [], 2))
if MOMENTO: scenes.append(("El momento del año", MOMENTO, "", [], 0))
if PERFIL: scenes.append(("Mi perfil de 2026", PERFIL, PERFIL_FRASE, [], 1))
if RETO: scenes.append(("Mi reto para 2027", RETO, "", [], 2))
if len(scenes) < 2: sys.exit("Faltan los DATOS")
scenes.append(("Mi año con " + IA + ", en corto", "Mi 2026", "", [x for x in (temas[:3] + [PALABRA[:1].upper() + PALABRA[1:], PERFIL]) if x], 0))

def layout(scene):
    small, big, note, rows, _ = scene
    items, y = [(small, 44, 280)], 350
    for text, size in fit(big, 100 if rows else 170, 48, 240 if rows else 620): items.append((text, size, y)); y += int(size * 1.16)
    y += 30
    for row in rows: text, size = fit(row, 60, 34, 70)[0]; items.append((text, size, y)); y += 98
    if note:
        for text, size in fit(note, 50, 36, 1240 - y): items.append((text, size, y)); y += int(size * 1.25)
    out = []
    for text, size, top in items:
        mask = Image.new("L", (W, int(size * 1.4)), 0); ImageDraw.Draw(mask).text((81, 0), text, font=font(size), fill=255); out.append((mask, top))
    return out

def render(n, path):
    (bg, ink, cols), texts = LOOKS[n if n < len(scenes) - 1 else 6], layout(scenes[n])
    prev = LOOKS[n - 1][0] if n else bg
    cmd = [FF, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-vf", "scale=out_color_matrix=bt709", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-f", "mp4", path + ".part"]
    pipe = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for f in range(DUR * FPS):
        t = f / FPS; im = Image.new("RGB", (W, H), prev if t < .4 else bg)
        if t < .4: r = 1500 * (t / .4) ** 1.5; ImageDraw.Draw(im).ellipse((540 - r, 1500 - r, 540 + r, 1500 + r), fill=bg)
        if t >= .15 or not n: shapes(im, scenes[n][4], t + n, cols)
        for i, (mask, top) in enumerate(texts):
            p = min(1, max(0, (t + (.3 if not n else 0) - .25 - i * .07) / .45)); off = int(mask.height * (1 - p) ** 3)
            if p > 0: m = mask.crop((0, 0, W, mask.height - off)); im.paste(ink, (0, top + off, W, top + mask.height), m)
        pipe.stdin.write(im.tobytes())
    pipe.stdin.close()
    if pipe.wait(): sys.exit("ffmpeg ha fallado")
    os.replace(path + ".part", path)

def music(path):
    sr, beat = 44100, .5; total = len(scenes) * DUR; mix = np.zeros(sr * total); rng = np.random.default_rng(7)
    def add(at, sound): i = int(at * sr); s = sound[:len(mix) - i]; mix[i:i + len(s)] += s
    def tone(freq, length, decay): t = np.arange(int(sr * length)) / sr; return sum(np.sin(math.tau * freq * k * t) / k ** 2 for k in (1, 2, 3)) * np.exp(-t * decay) * np.minimum(1, t * 200)
    k = np.arange(int(sr * .3)) / sr; kick = np.sin(math.tau * (45 * k + 7 * (1 - np.exp(-k * 28)))) * np.exp(-k * 13)
    h = np.arange(int(sr * .06)) / sr; hat = np.diff(rng.standard_normal(len(h) + 1)) * np.exp(-h * 70)
    chords = [(57, 60, 64, 67), (53, 57, 60, 64), (48, 55, 64, 67), (55, 59, 62, 69)]
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)
    for b in range(total * 2):
        notes, at = chords[b // 4 % 4], b * beat
        add(at, kick * .8); add(at + beat / 2, hat * .1); add(at + beat / 2, tone(hz(notes[0] - 12), .24, 7) * .32)
        if b % 2: add(at, hat * .16)
        if b % 4 in (0, 3): [add(at, tone(hz(m), .7, 5) * .12) for m in notes]
        for s in (0, 1): add(at + s * beat / 2, tone(hz(notes[(b * 2 + s) % 4] + 12), .3, 11) * .1)
    n = int(sr * 1.2); mix[-n:] *= np.linspace(1, 0, n); mix *= .8 / np.abs(mix).max()
    with wave.open(path, "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((mix * 32767).astype("<i2").tobytes())

parts = []
for n, scene in enumerate(scenes):
    path = os.path.join(TMP, hashlib.md5(repr((n, len(scenes), scene)).encode()).hexdigest()[:12] + ".mp4")
    parts.append(path)
    if os.path.exists(path): continue
    if time.time() - T0 > 30: print(f"SIGUE: {n} de {len(scenes)} escenas hechas. Ejecuta lo mismo otra vez."); break
    render(n, path)
else:
    music(os.path.join(TMP, "musica.wav"))
    with open(os.path.join(TMP, "lista.txt"), "w") as f: f.writelines(f"file '{os.path.basename(p)}'\n" for p in parts)
    final = os.path.join(OUT, "mi-2026.mp4")
    subprocess.run([FF, "-y", "-loglevel", "error", "-f", "concat", "-i", os.path.join(TMP, "lista.txt"), "-i", os.path.join(TMP, "musica.wav"), "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-ac", "2", "-shortest", "-movflags", "+faststart", final], check=True)
    print("LISTO:", final, f"{os.path.getsize(final) / 1e6:.1f} MB, {len(scenes) * DUR} s")
```
~~~
