import { readFile, writeFile } from 'node:fs/promises';

export type WavData = { sampleRate: number; channels: number; bitsPerSample: number; pcm: Buffer };

export async function readPcm16Wav(path: string): Promise<WavData> {
  const b = await readFile(path);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error(`${path} is not a WAV file`);
  }
  let offset = 12;
  let format: { audioFormat: number; channels: number; sampleRate: number; bitsPerSample: number } | undefined;
  let pcm: Buffer | undefined;
  while (offset + 8 <= b.length) {
    const id = b.toString('ascii', offset, offset + 4);
    const size = b.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (id === 'fmt ') {
      format = {
        audioFormat: b.readUInt16LE(start),
        channels: b.readUInt16LE(start + 2),
        sampleRate: b.readUInt32LE(start + 4),
        bitsPerSample: b.readUInt16LE(start + 14),
      };
    } else if (id === 'data') {
      pcm = b.subarray(start, start + size);
    }
    offset = start + size + (size % 2);
  }
  if (!format || !pcm) throw new Error('Missing fmt or data WAV chunk');
  if (format.audioFormat !== 1 || format.channels !== 1 || format.sampleRate !== 16000 || format.bitsPerSample !== 16) {
    throw new Error('Input must be mono, PCM 16-bit, 16 kHz WAV');
  }
  return { sampleRate: format.sampleRate, channels: format.channels, bitsPerSample: format.bitsPerSample, pcm };
}

export async function writePcm16Wav(path: string, pcm: Buffer, sampleRate = 24000): Promise<void> {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22); h.writeUInt32LE(sampleRate, 24); h.writeUInt32LE(sampleRate * 2, 28);
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  await writeFile(path, Buffer.concat([h, pcm]));
}

export function audioStats(pcm: Buffer, sampleRate = 24000) {
  const count = Math.floor(pcm.length / 2);
  let sumSquares = 0, clipped = 0, silent = 0;
  for (let i = 0; i < count; i++) {
    const x = pcm.readInt16LE(i * 2) / 32768;
    sumSquares += x * x;
    if (Math.abs(x) >= 0.999) clipped++;
    if (Math.abs(x) < 0.003) silent++;
  }
  const rms = count ? Math.sqrt(sumSquares / count) : 0;
  return {
    durationMs: count / sampleRate * 1000,
    rmsDbfs: 20 * Math.log10(Math.max(rms, 1e-12)),
    clippingFraction: count ? clipped / count : 1,
    silenceFraction: count ? silent / count : 1,
  };
}
