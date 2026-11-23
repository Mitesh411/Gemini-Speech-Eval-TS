import 'dotenv/config';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { GoogleGenAI, Modality } from '@google/genai';
import { audioStats, readPcm16Wav, writePcm16Wav } from './wav.js';

export type SpeechResult = {
  inputAudio: string;
  outputAudio: string;
  inputTranscript: string;
  outputTranscript: string;
  timeToFirstAudioMs: number | null;
  totalLatencyMs: number;
  stats: ReturnType<typeof audioStats>;
  model: string;
};

export async function runSpeechTurn(args: {
  inputWav: string;
  systemInstruction?: string;
  voiceName?: string;
  timeoutMs?: number;
  realtimePacing?: boolean;
}): Promise<SpeechResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is missing');
  const model = process.env.GEMINI_LIVE_MODEL ?? 'gemini-3.8-live';
  const { pcm } = await readPcm16Wav(args.inputWav);
  await mkdir('artifacts', { recursive: true });

  const outputChunks: Buffer[] = [];
  const inputTranscript: string[] = [];
  const outputTranscript: string[] = [];
  let firstAudioAt: number | null = null;
  const startedAt = performance.now();
  let resolveTurn!: () => void;
  let rejectTurn!: (error: Error) => void;
  const turnDone = new Promise<void>((resolve, reject) => { resolveTurn = resolve; rejectTurn = reject; });

  const ai = new GoogleGenAI({ apiKey });
  const session = await ai.live.connect({
    model,
    config: {
      responseModalities: [Modality.AUDIO],
      systemInstruction: args.systemInstruction ?? 'Answer accurately and concisely in at most three sentences.',
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: args.voiceName ?? 'Zephyr' } } },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
    },
    callbacks: {
      onopen: () => {},
      onerror: (event: { message?: string }) => rejectTurn(new Error(event.message ?? 'Gemini Live error')),
      onclose: (event: { reason?: string }) => {
        if (event.reason) console.debug(`Gemini Live closed: ${event.reason}`);
      },
      onmessage: (message: any) => {
        const sc = message.serverContent;
        if (!sc) return;
        if (sc.inputTranscription?.text) inputTranscript.push(sc.inputTranscription.text);
        if (sc.outputTranscription?.text) outputTranscript.push(sc.outputTranscription.text);
        for (const part of sc.modelTurn?.parts ?? []) {
          const base64 = part.inlineData?.data;
          if (base64) {
            if (firstAudioAt === null) firstAudioAt = performance.now();
            outputChunks.push(Buffer.from(base64, 'base64'));
          }
        }
        if (sc.turnComplete) resolveTurn();
      },
    },
  });

  try {
    const bytesPer100ms = 3200;
    for (let offset = 0; offset < pcm.length; offset += bytesPer100ms) {
      const chunk = pcm.subarray(offset, offset + bytesPer100ms);
      session.sendRealtimeInput({ audio: { data: chunk.toString('base64'), mimeType: 'audio/pcm;rate=16000' } });
      if (args.realtimePacing) await new Promise(r => setTimeout(r, 100));
    }
    session.sendRealtimeInput({ audioStreamEnd: true });
    const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Gemini Live turn timed out')), args.timeoutMs ?? 45000));
    await Promise.race([turnDone, timeout]);
  } finally {
    session.close();
  }

  const outputPcm = Buffer.concat(outputChunks);
  if (!outputPcm.length) throw new Error('Gemini returned no audio');
  const id = randomUUID().slice(0, 12);
  const outputAudio = `artifacts/${id}.wav`;
  await writePcm16Wav(outputAudio, outputPcm, 24000);
  const result: SpeechResult = {
    inputAudio: args.inputWav,
    outputAudio,
    inputTranscript: inputTranscript.join('').trim(),
    outputTranscript: outputTranscript.join('').trim(),
    timeToFirstAudioMs: firstAudioAt === null ? null : Math.round(firstAudioAt - startedAt),
    totalLatencyMs: Math.round(performance.now() - startedAt),
    stats: audioStats(outputPcm),
    model,
  };
  await writeFile(`artifacts/${id}.json`, JSON.stringify(result, null, 2));
  return result;
}
