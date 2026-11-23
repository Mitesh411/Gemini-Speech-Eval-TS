import { describe, expect, it } from 'vitest';
import { runSpeechTurn } from '../src/gemini-live.js';

const live = process.env.RUN_LIVE_TESTS === 'true' ? describe : describe.skip;
live('Gemini speech-to-speech', () => {
  it('answers a spoken factual question with healthy audio', async () => {
    const result = await runSpeechTurn({ inputWav: 'audio/capital_france.wav' });
    expect(result.outputTranscript.toLowerCase()).toContain('paris');
    expect(result.timeToFirstAudioMs).not.toBeNull();
    expect(result.timeToFirstAudioMs!).toBeLessThan(3000);
    expect(result.totalLatencyMs).toBeLessThan(15000);
    expect(result.stats.durationMs).toBeGreaterThanOrEqual(250);
    expect(result.stats.rmsDbfs).toBeGreaterThan(-40);
    expect(result.stats.clippingFraction).toBeLessThan(0.01);
    expect(result.stats.silenceFraction).toBeLessThan(0.8);
  }, 60000);
});
