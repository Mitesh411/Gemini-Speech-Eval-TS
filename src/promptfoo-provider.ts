import type { ApiProvider, ProviderOptions, ProviderResponse, CallApiContextParams } from 'promptfoo';
import { runSpeechTurn } from './gemini-live.js';

type Config = { voiceName?: string; timeoutMs?: number; realtimePacing?: boolean };

export default class GeminiSpeechProvider implements ApiProvider {
  private config: Config;
  constructor(options: ProviderOptions) { this.config = (options.config ?? {}) as Config; }
  id() { return 'gemini:3.8-live:speech-to-speech'; }
  async callApi(prompt: string, context?: CallApiContextParams): Promise<ProviderResponse> {
    const audioFile = String(context?.vars?.audioFile ?? '');
    if (!audioFile) return { error: 'Test variable audioFile is required' };
    try {
      const result = await runSpeechTurn({
        inputWav: audioFile,
        systemInstruction: prompt,
        voiceName: this.config.voiceName,
        timeoutMs: this.config.timeoutMs,
        realtimePacing: this.config.realtimePacing,
      });
      return { output: result.outputTranscript, metadata: result };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }
}
