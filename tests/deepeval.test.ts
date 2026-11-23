import { expect, it } from 'vitest';
import 'deepeval/vitest';
import { AnswerRelevancyMetric } from 'deepeval/metrics';
import { LLMTestCase } from 'deepeval/test-case';
import { runSpeechTurn } from '../src/gemini-live.js';

it('DeepEval: spoken answer is relevant', async () => {
  const result = await runSpeechTurn({ inputWav: 'audio/capital_france.wav' });
  const testCase = new LLMTestCase({
    input: result.inputTranscript || 'What is the capital of France?',
    actualOutput: result.outputTranscript,
    expectedOutput: 'Paris is the capital of France.',
  });
  await expect(testCase).toPass([new AnswerRelevancyMetric({ threshold: 0.8 })]);
}, 90000);
