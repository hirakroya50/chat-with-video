import { v4 as uuidv4 } from "uuid";
import path from "path";
import fs from "fs/promises";
import sharp from "sharp";
import ffmpeg from "fluent-ffmpeg";
import { VideoConfig } from "@/types";

const OUTPUT_DIR = path.join(process.cwd(), "public", "generated");
const TARGET_WIDTH = 1080;
const TARGET_HEIGHT = 1920;
const TARGET_DURATION = 8;

function ensureDir(dir: string): Promise<void> {
  return fs.mkdir(dir, { recursive: true }).then(() => {});
}

function downloadFile(url: string, dest: string): Promise<void> {
  return fetch(url)
    .then(res => {
      if (!res.ok) throw new Error(`Failed to download: ${url}`)
      return res.arrayBuffer()
    })
    .then(buffer => fs.writeFile(dest, Buffer.from(buffer)))
}

async function acquireAudio(sourceUrl: string, destPath: string): Promise<void> {
  if (sourceUrl.startsWith('/')) {
    await fs.copyFile(sourceUrl, destPath)
  } else {
    await downloadFile(sourceUrl, destPath)
  }
}

function mixAudio(narrationPath: string, bgMusicPath: string, outputPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(narrationPath)
      .input(bgMusicPath)
      .complexFilter([
        `[1:a]volume=0.35[bg]`,
        `[0:a][bg]amix=inputs=2:duration=longest:weights=1.8 0.3[a]`,
      ])
      .outputOptions(['-map', '[a]'])
      .audioCodec('libmp3lame')
      .audioBitrate(128)
      .on('end', () => resolve())
      .on('error', reject)
      .save(outputPath)
  })
}

function createTextSvg(tagline: string, productName: string): string {
  const escapedTagline = tagline
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
  const escapedProduct = productName
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
  return `<svg width="${TARGET_WIDTH}" height="${TARGET_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="shadow" x="-10%" y="-10%" width="130%" height="130%">
      <feDropShadow dx="3" dy="3" stdDeviation="3" flood-color="black" flood-opacity="0.9"/>
    </filter>
  </defs>
  <rect x="0" y="80" width="${TARGET_WIDTH}" height="220" fill="rgba(0,0,0,0.55)" rx="12"/>
  <text x="${TARGET_WIDTH / 2}" y="175" font-family="Arial,Helvetica,sans-serif" font-size="52" fill="white" filter="url(#shadow)" text-anchor="middle" font-weight="bold">${escapedTagline}</text>
  <text x="${TARGET_WIDTH / 2}" y="245" font-family="Arial,Helvetica,sans-serif" font-size="38" fill="#FFD700" filter="url(#shadow)" text-anchor="middle" font-weight="600">${escapedProduct}</text>
</svg>`;
}

interface VibeConfig {
  bpm: number;
  notes: number[];
  bass: number;
  waveform: "sine" | "triangle" | "sawtooth" | "square";
  pattern: "arp-up" | "arp-down" | "arp-pingpong" | "chord";
  tremoloRate: number;
}

const VIBE_CONFIGS: Record<string, VibeConfig> = {
  energetic: {
    bpm: 130,
    notes: [261.63, 329.63, 392.0, 523.25],
    bass: 130.81,
    waveform: "sawtooth",
    pattern: "arp-up",
    tremoloRate: 5,
  },
  chill: {
    bpm: 80,
    notes: [220.0, 261.63, 329.63, 440.0],
    bass: 110.0,
    waveform: "triangle",
    pattern: "arp-pingpong",
    tremoloRate: 3,
  },
  inspirational: {
    bpm: 100,
    notes: [349.23, 440.0, 523.25, 659.25],
    bass: 174.61,
    waveform: "triangle",
    pattern: "arp-up",
    tremoloRate: 4,
  },
  funny: {
    bpm: 120,
    notes: [293.66, 369.99, 466.16, 587.33],
    bass: 146.83,
    waveform: "square",
    pattern: "arp-pingpong",
    tremoloRate: 6,
  },
  trendy: {
    bpm: 110,
    notes: [246.94, 311.13, 392.0, 493.88],
    bass: 123.47,
    waveform: "sawtooth",
    pattern: "arp-down",
    tremoloRate: 4,
  },
};

function waveform(phase: number, type: VibeConfig["waveform"]): number {
  switch (type) {
    case "triangle":
      return 4 * Math.abs(phase - 0.5) - 1;
    case "sawtooth":
      return 2 * (phase - Math.floor(phase + 0.5));
    case "square":
      return phase < 0.5 ? 1 : -1;
    default:
      return Math.sin(2 * Math.PI * phase);
  }
}

function getNoteIndex(
  t: number,
  bpm: number,
  numNotes: number,
  pattern: VibeConfig["pattern"],
): number {
  const beat = (t * bpm) / 60;
  const noteLen = 0.5;
  const raw = Math.floor(beat / noteLen) % numNotes;
  switch (pattern) {
    case "arp-down":
      return numNotes - 1 - raw;
    case "arp-pingpong": {
      const cycle = 2 * numNotes - 2;
      const pos = raw % cycle;
      return pos < numNotes ? pos : cycle - pos;
    }
    default:
      return raw;
  }
}

function generateSynthAudioWav(duration: number, vibe: string): Buffer {
  const cfg = VIBE_CONFIGS[vibe] || VIBE_CONFIGS.chill;
  const sampleRate = 44100;
  const numChannels = 2;
  const bitsPerSample = 16;
  const numSamples = Math.floor(sampleRate * duration);
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numSamples * blockAlign;

  const buf = Buffer.alloc(44 + dataSize);
  let off = 0;

  buf.write("RIFF", off);
  off += 4;
  buf.writeUInt32LE(36 + dataSize, off);
  off += 4;
  buf.write("WAVE", off);
  off += 4;
  buf.write("fmt ", off);
  off += 4;
  buf.writeUInt32LE(16, off);
  off += 4;
  buf.writeUInt16LE(1, off);
  off += 2;
  buf.writeUInt16LE(numChannels, off);
  off += 2;
  buf.writeUInt32LE(sampleRate, off);
  off += 4;
  buf.writeUInt32LE(byteRate, off);
  off += 4;
  buf.writeUInt16LE(blockAlign, off);
  off += 2;
  buf.writeUInt16LE(bitsPerSample, off);
  off += 2;
  buf.write("data", off);
  off += 4;
  buf.writeUInt32LE(dataSize, off);
  off += 4;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const env = Math.min(1, t * 0.8) * Math.min(1, (duration - t) * 0.8);

    const arpIdx = getNoteIndex(t, cfg.bpm, cfg.notes.length, cfg.pattern);
    const phase = (cfg.notes[arpIdx] * t) % 1;
    const bassPhase = (cfg.bass * t) % 1;

    const lead = waveform(phase, cfg.waveform);
    const bass = Math.sin(2 * Math.PI * bassPhase) * 0.5;
    const tremolo = 0.85 + 0.15 * Math.sin(2 * Math.PI * cfg.tremoloRate * t);

    const s = (lead * 0.3 + bass * 0.15) * env * tremolo;

    const val = Math.max(-1, Math.min(1, s));
    const intVal = Math.floor(val * 32767);
    for (let ch = 0; ch < numChannels; ch++)
      buf.writeInt16LE(intVal, off + ch * 2);
    off += blockAlign;
  }

  return buf;
}

async function generateSynthAudio(
  outputPath: string,
  duration: number,
  vibe: string,
): Promise<void> {
  const wavBuffer = generateSynthAudioWav(duration, vibe);
  await fs.writeFile(outputPath, wavBuffer);
}

export async function buildVideo(config: VideoConfig): Promise<string> {
  await ensureDir(OUTPUT_DIR);

  const jobId = uuidv4();
  const outputPath = path.join(OUTPUT_DIR, `${jobId}.mp4`);
  const bgExt = path.extname(config.background.url) || ".jpg";
  const bgPath = path.join(OUTPUT_DIR, `${jobId}_bg${bgExt}`);
  const textPath = path.join(OUTPUT_DIR, `${jobId}_text.png`);
  let audioPath = path.join(OUTPUT_DIR, `${jobId}_audio.wav`);
  const tempFiles: string[] = [bgPath];

  const gifPath = config.gifs[0]
    ? await (async () => {
        const dest = path.join(OUTPUT_DIR, `${jobId}_gif0.gif`);
        tempFiles.push(dest);
        try {
          await downloadFile(config.gifs[0].url, dest);
          return dest;
        } catch {
          console.warn(`GIF download failed: ${config.gifs[0].url}`);
          return null;
        }
      })()
    : null;

  try {
    await downloadFile(config.background.url, bgPath);
  } catch {
    console.warn("Background download failed, generating fallback");
    const ff = ffmpeg()
      .input(
        `color=c=0x1a1a2e:s=${TARGET_WIDTH}x${TARGET_HEIGHT}:d=${TARGET_DURATION}`,
      )
      .inputFormat("lavfi")
      .duration(TARGET_DURATION)
      .videoCodec("libx264")
      .outputOptions("-pix_fmt yuv420p");
    return new Promise((resolve, reject) => {
      ff.on("end", () => {
        tempFiles.forEach((f) => fs.unlink(f).catch(() => {}));
        resolve(`/generated/${jobId}.mp4`);
      })
        .on("error", reject)
        .save(outputPath);
    });
  }

  let hasAudio = false;
  if (config.audio) {
    try {
      await acquireAudio(config.audio.url, audioPath);
      tempFiles.push(audioPath);
      hasAudio = true;
      console.log('[video-builder] Using narration audio');

      // Mix narration with vibe-based background music for full duration
      if (config.vibe) {
        const bgMusicPath = path.join(OUTPUT_DIR, `${jobId}_bgmusic.wav`);
        try {
          const bgBuffer = generateSynthAudioWav(TARGET_DURATION, config.vibe);
          await fs.writeFile(bgMusicPath, bgBuffer);
          tempFiles.push(bgMusicPath);

          const mixedPath = path.join(OUTPUT_DIR, `${jobId}_audio_mixed.mp3`);
          await mixAudio(audioPath, bgMusicPath, mixedPath);
          tempFiles.push(mixedPath);

          audioPath = mixedPath;
          console.log('[video-builder] Mixed narration with background music');
        } catch (err) {
          console.warn('Audio mixing failed, using narration only:', err);
        }
      }
    } catch {
      console.warn("Audio acquisition failed, will generate synthetic audio");
    }
  }

  if (!hasAudio) {
    try {
      await generateSynthAudio(
        audioPath,
        TARGET_DURATION,
        config.vibe || "chill",
      );
      tempFiles.push(audioPath);
      hasAudio = true;
      console.log("[video-builder] Generated synthetic audio");
    } catch (err) {
      console.warn("Synthetic audio generation failed:", err);
    }
  }

  // Generate text overlay PNG from SVG using sharp
  let hasText = false;
  if (config.text.tagline || config.text.productName) {
    try {
      const svg = createTextSvg(config.text.tagline, config.text.productName);
      const pngBuffer = await sharp(Buffer.from(svg)).png().toBuffer();
      await fs.writeFile(textPath, pngBuffer);
      tempFiles.push(textPath);
      hasText = true;
    } catch (err) {
      console.warn("Text overlay generation failed:", err);
    }
  }

  console.log(
    `[video-builder] assets: bg=${!!bgPath}, text=${hasText}, gif=${!!gifPath}, audio=${hasAudio}`,
  );

  // Count how many overlay inputs we have (text + GIF = overlay inputs)
  const overlayInputs: string[] = [];
  if (hasText) overlayInputs.push(textPath);
  if (gifPath) overlayInputs.push(gifPath);

  const filterParts: string[] = [];
  filterParts.push(
    `[0:v]fps=30,scale=${TARGET_WIDTH}:${TARGET_HEIGHT}:force_original_aspect_ratio=increase,crop=${TARGET_WIDTH}:${TARGET_HEIGHT}[bg]`,
  );

  let currentLabel = "bg";
  let overlayIdx = 1;

  // Overlay text first (if available)
  if (hasText) {
    filterParts.push(
      `[${currentLabel}][${overlayIdx}:v]overlay=0:0[t${overlayIdx}]`,
    );
    currentLabel = `t${overlayIdx}`;
    overlayIdx++;
  }

  // Overlay GIF (if available) - scaled to fit
  if (gifPath) {
    filterParts.push(
      `[${overlayIdx}:v]scale=w=300:h=-1[gif_scaled]`,
      `[${currentLabel}][gif_scaled]overlay=${TARGET_WIDTH - 320}:${TARGET_HEIGHT - 360}[final]`,
    );
    currentLabel = "final";
    overlayIdx++;
  }

  const audioInputIdx = overlayIdx; // audio is always the last input

  return new Promise((resolve, reject) => {
    let command = ffmpeg()
      .input(bgPath)
      .inputOptions(["-loop", "1"])
      .duration(TARGET_DURATION)
      .videoCodec("libx264")
      .outputOptions("-pix_fmt yuv420p")
      .fps(30);

    overlayInputs.forEach((p) => {
      command = command.input(p);
    });

    command = command.complexFilter(filterParts);

    const outputMaps: string[] = ["-map", `[${currentLabel}]`];

    if (hasAudio) {
      command = command.input(audioPath).audioCodec("aac");
      outputMaps.push("-map", `${audioInputIdx}:a`, "-shortest");
    }

    command = command.outputOptions(outputMaps);

    command
      .on("end", () => {
        tempFiles.forEach((f) => fs.unlink(f).catch(() => {}));
        resolve(`/generated/${jobId}.mp4`);
      })
      .on("error", (err) => {
        tempFiles.forEach((f) => fs.unlink(f).catch(() => {}));
        console.error("FFmpeg error:", err);
        reject(err);
      })
      .save(outputPath);
  });
}
