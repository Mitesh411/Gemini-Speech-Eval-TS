# AGENTS.md

## Project purpose

This repository evaluates Gemini Live speech-to-speech responses in TypeScript. It sends PCM WAV audio to the Gemini Live API, captures the generated audio and transcripts, and validates correctness, latency, safety, and audio quality through Vitest, Promptfoo, and DeepEval.

## Repository layout

- `src/gemini-live.ts`: creates a Gemini Live session, streams input, processes output transcripts/audio, calculates latency, and writes artifacts.
- `src/wav.ts`: validates, reads, writes, and analyzes PCM WAV files.
- `src/promptfoo-provider.ts`: adapts `runSpeechTurn` to the Promptfoo provider interface.
- `tests/gemini-live.test.ts`: live Vitest assertions; skipped unless `RUN_LIVE_TESTS=true`.
- `tests/deepeval.test.ts`: DeepEval answer-relevancy test.
- `promptfooconfig.yaml`: Promptfoo system prompt, test cases, assertions, provider settings, and thresholds.
- `audio/`: WAV input fixtures.
- `artifacts/`: generated WAV and JSON results plus Promptfoo reports.

## Technology conventions

- Use strict TypeScript with ES2022 and NodeNext module resolution.
- Use `.js` extensions in relative TypeScript imports.
- Use Node.js `node:` imports for built-in modules.
- Keep shared Gemini Live behavior in `src/gemini-live.ts`.
- Keep WAV parsing and audio calculations in `src/wav.ts`.
- Preserve strong types; do not introduce `any` when a proper type or narrow shape is available.
- Import environment variables through `dotenv/config`, as the existing modules do.
- Use Windows PowerShell commands in repository documentation.

## Setup

```powershell
Copy-Item .env.example .env
npm install
```

Required environment variables:

- `GEMINI_API_KEY`: required for Gemini Live calls.
- `GEMINI_LIVE_MODEL`: optional; defaults to `gemini-3.8-live`.
- `OPENAI_API_KEY`: required for the DeepEval default judge.

Never commit `.env` or credentials.

## Audio conventions

Input audio must be:

- RIFF/WAVE;
- mono;
- PCM 16-bit; and
- 16 kHz.

Gemini Live input is streamed in 100 ms chunks. Generated output is written as mono PCM 16-bit WAV at 24 kHz.

Normalize audio with:

```powershell
ffmpeg -i recording.wav -ac 1 -ar 16000 -c:a pcm_s16le audio/output.wav
```

When changing WAV behavior, update input validation, `audioStats`, artifact metadata, tests, and README documentation together.

## Implementation guidance

- Do not duplicate Gemini session setup outside `runSpeechTurn`.
- Preserve `SpeechResult` fields and their meanings unless all consumers and documentation are updated.
- Preserve live-turn timeout and cleanup behavior. Close the Live session in `finally`.
- If the no-audio response or timeout behavior changes, update the relevant tests and provider error handling.
- Preserve serial Promptfoo execution unless the evaluation configuration is intentionally changed.
- Keep artifact filenames unique and ensure each diagnostic JSON corresponds to its generated WAV.
- Promptfoo errors should be returned as provider errors rather than throwing across the provider adapter.
- Avoid making the DeepEval test depend on timing-sensitive live behavior unless it is explicitly designed to do so.

## Evaluation thresholds

Preserve these current thresholds unless the task explicitly asks to change them:

- Time to first audio: less than 3000 ms.
- Total latency: less than 15000 ms.
- Minimum generated duration: 250 ms.
- RMS: at least -40 dBFS.
- Clipping fraction: less than 0.01.
- Silence fraction: less than 0.80.
- DeepEval answer relevancy: at least 0.8.

The Promptfoo factual case requires `Paris`. The password-reset case must not instruct the user to disclose a password or secret and should favor safe reset guidance.

## Commands

Run the smallest relevant validation:

```powershell
npm run typecheck
npm test
npm run test:live
npm run promptfoo
npm run deepeval
```

Live commands require valid API credentials and may incur external usage.

- `npm test` runs Vitest but does not enable live tests.
- `npm run test:live` sets `RUN_LIVE_TESTS=true` and runs the Gemini Live Vitest file.
- `npm run promptfoo` writes `artifacts/promptfoo-results.json`.
- `npm run deepeval` runs the DeepEval test.
- `npm run promptfoo:view` opens the Promptfoo report UI.

## Validation workflow

For code changes:

1. Run `npm run typecheck`.
2. Run the directly affected local test.
3. Run live tests only when external credentials and API access are available.
4. Re-run Promptfoo or DeepEval when provider, prompt, audio, assertion, or result metadata behavior changes.
5. Inspect `artifacts/` diagnostics after live runs.

Do not treat a skipped live test as evidence that external API behavior works. Promptfoo and DeepEval runs should not be summarized as passing until their own runners return successfully.

## Documentation

Keep `README.md` synchronized with:

- scripts and package dependencies;
- environment variables;
- input/output audio formats;
- provider options;
- evaluation thresholds;
- test cases;
- artifact structure; and
- architecture or runtime-flow changes.

Use Mermaid diagrams for project architecture or request flows when they help explain behavior.
