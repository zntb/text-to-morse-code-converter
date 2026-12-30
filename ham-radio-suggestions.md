# Amateur Radio Suggestions for Morse Converter

This document lists ideas to make the app more useful for amateur radio operators. It also lists safety and reliability fixes. Each item is based on the current code, for example `components/morse-converter.tsx`, `lib/morse-conversion.ts`, `components/PracticeQuiz.tsx`, and `components/MorseToTextConverter.tsx`.

**Status:** Phase 1 (safety and fixes), prosigns, station profile, QSO presets (with custom preset management), the Q-code reference table, the CW decoder with speed handling, audio file decoding, and the band-plan and frequency helper are implemented. Morse decoding now prefers Latin letters, digits, and punctuation. Text and profile inputs have clear buttons. Remaining items are listed below for later phases.

---

## 1. High-Priority Features for Amateur Radio Operators

### 1.1 Prosigns (CW procedural signals) — Done
Prosigns are now sent as **one Morse group** with no letter gaps. Users type them as tags in the text input:

- `<AR>` (end of message) `.-.-.`
- `<AS>` (wait) `.-...`
- `<BT>` (new paragraph / separator) `-...-`
- `<KN>` (go only) `-.--.`
- `<SK>` (end of contact) `...-.-`
- `<HH>` (error) `........`
- `<VE>` (understood) `...-.`
- `<SOS>` (distress) `...---...`

The prosigns are in `morse-code-data.ts` (`PROSIGNS`, `PROSIGN_MAP`). The conversion logic is in `lib/morse-conversion.ts` (`buildMorse`, `tokenizeWord`).

### 1.2 Station profile (callsign and QSO details) — Done
The station profile saves **callsign, name, QTH, rig, antenna, and power** in local storage. Open the collapsible **Station profile** form in the Input card to edit it (`components/StationProfileForm.tsx`).

- Presets fill the placeholders `{CALL}`, `{NAME}`, `{QTH}`, `{RIG}`, `{ANT}`, and `{PWR}` from the profile.
- Empty fields use clear fallback words, for example `N0CALL` for the callsign and `NAME` / `QTH` for the others.
- Speed, tone (frequency), and volume are also saved on this device and restored on reload. Stored values are checked and clamped to the allowed range.

### 1.3 QSO phrase presets — Done
Built-in presets include QSO and contest messages:

- `CQ`: `CQ CQ DE {CALL} {CALL} K`
- `CQ TEST`: `CQ TEST {CALL} {CALL} C`
- `QRZ?`: `QRZ? DE {CALL} K`
- `RST 599`: `UR RST 599 599`
- `QSO`: `UR RST 599 599 NAME {NAME} QTH {QTH} K`
- `NAME/QTH`: `NAME {NAME} QTH {QTH}`
- `RIG/ANT/PWR`: `RIG {RIG} ANT {ANT} PWR {PWR}`
- `TU 73`: `TU 73 DE {CALL} <SK>`
- `QSL 73`: `QSL 73 DE {CALL} <SK>`
- `SOS`, `MAYDAY`, `73`, `88`

Custom presets can be added, renamed, deleted, and moved left or right. Duplicate names are rejected without regard to case, including names that match a built-in preset. Stored custom presets are checked on load and invalid entries are dropped. The preset helpers are in `lib/presets.ts` and the controls are in `components/PresetButtons.tsx`.

### 1.4 CW decode with real speed handling — Done
The microphone decoder now scales timing with the receive speed and rejects noise:

- **Receive speed:** the **Receive speed** slider in the Morse-to-text microphone section selects 5–40 WPM. Dot, dash, and gap thresholds scale with the speed (`getDecoderThresholds` in `lib/morse-decoder.ts`). The value is saved on this device (`morse-receive-wpm`).
- **Band-pass filter:** the microphone signal passes through a band-pass filter at the selected tone frequency (the **Frequency** setting, for example 300–1000 Hz) before the analyser. This rejects hum and speech outside the tone.
- **Adaptive threshold:** the noise floor is measured at start and follows the room while no signal is present. The signal threshold is three times the noise floor, with a minimum of 0.02.
- **Signal quality:** while listening, a small bar and label show signal quality: No signal, Weak, Fair, or Good. The value comes from the signal level above the threshold and is smoothed between frames.

The decoder helpers are in `lib/morse-decoder.ts`, with tests in `__tests__/lib/morse-decoder.test.ts`. The microphone loop is in `components/morse-converter.tsx` (`startAudioRecognition`).

### 1.5 Decode audio files — Done
The "Load Audio File" option in `components/MorseToTextConverter.tsx` now decodes audio files:

- The file is read with the Web Audio API (`decodeAudioData`). Supported formats are `.wav`, `.mp3`, `.ogg`, and `.m4a`, up to 10 MB.
- A fast offline detector uses a Goertzel filter at the selected tone frequency over 10 ms frames, then applies the same timing and gap rules as the microphone decoder (`lib/audio-file-decoder.ts`).
- The decoder estimates the sending speed from the signal durations. The detected WPM is shown and fills the **Receive speed** control.
- The user can change the **Receive speed** or **Tone frequency** and click **Decode again** to decode the loaded file with the new settings. The audio is kept in memory for the new pass.
- Errors are shown for an unsupported file type, a file larger than 10 MB, a failed decode, and a file with no Morse code at the selected tone.
- The shared timing and gap thresholds now classify letter and word gaps by standard Morse timing (letter gap threshold is 2 dots, word gap threshold is 5 dots). This also fixes letter spacing in the microphone decoder.

### 1.6 Band-plan and frequency helper — Done
The collapsible **Band Plan & CW Timing** card (`components/BandPlanCard.tsx`) is shown above the Q-code table:

- **Calling frequencies:** 3.560 (80 m), 7.030 (40 m), 10.120 (30 m), 14.060 (20 m), 18.080 (17 m), 21.060 (15 m), and 28.060 (10 m) MHz, with the band and use.
- **Region note:** a clear note says that band plans differ by region and can change, and to check the IARU band plan for your region before you transmit.
- **IARU links:** links to the official IARU band plan reference and the Region 1, 2, and 3 sites.
- **Transmit timing:** shows dot, dash, element gap, letter gap, and word gap in milliseconds for the current speed, plus the effective speed. With Farnsworth on below 18 WPM, it shows the character speed (18 WPM), the effective speed, and a short note that the gaps are stretched.

The data and timing helper are in `lib/band-plan.ts`, with tests in `__tests__/lib/band-plan.test.ts` and `__tests__/components/BandPlanCard.test.tsx`.

---

## 2. CW Learning and On-Air Practice

### 2.1 Listening practice (head copy) — Done
The practice quiz (`components/PracticeQuiz.tsx`) now has a **Listen (head copy)** mode:

- **Hidden pattern:** in listening mode the dots and dashes are hidden until the user answers. The pattern is shown after the answer with the result.
- **Characters or words:** a **Practice Items** switch selects **Characters** (the difficulty sets) or **Words** (common CW words such as CQ, DE, 73, SOS, TEST, NAME, QTH, and RST).
- **Playback:** the question plays automatically. **Play Again** replays at the selected speed, and **Slow Repeat** plays at about 60% of the selected speed (minimum 5 WPM) with the word shown on the button.
- **Tracked accuracy:** each answer updates accuracy for that character or word. The **Weakest characters** (or **Weakest words**) list is sorted lowest accuracy first, then by most attempts, and shows accuracy and correct/attempt counts.
- The **Read Morse** mode keeps the original visual quiz behavior.

The tests are in `__tests__/components/PracticeQuiz.test.tsx`.

### 2.2 Koch-style character order and drill sets — Done
The practice quiz has a **Koch** option next to the existing difficulty presets (`lib/koch.ts`, `components/PracticeQuiz.tsx`):

- **Standard Koch order:** K, M, R, S, U, A, P, T, L, O, W, I, N, J, E, F, G, H, Z, D, B, X, C, V, Y, Q, then numbers 0–9 and punctuation `. , ? / = + -`.
- **Small starting set:** a new drill set starts with K and M. The current set is shown in order with the unlocked count.
- **Unlock rule:** the **Add next character** button stays locked until the user answers at least 10 questions on the current set with at least 80% accuracy. When unlocked, the button names the next character (for example **Add next character: R**). Adding a character starts a fresh score for the new set.
- **Reset:** **Reset Koch progress** returns to K and M.
- **Saved progress:** the unlocked character count is saved on this device (`morse-koch-unlocked`).
- The existing Beginner, Intermediate, Advanced, and Expert presets remain available as simple options.
- In Koch character mode the answer options come from the unlocked set (up to 4 options).

The helpers are tested in `__tests__/lib/koch.test.ts` and the quiz flow in `__tests__/components/PracticeQuiz.test.tsx`.

### 2.3 Realistic noise and fading
Operators copy through QRM, QRN, and QSB. Add optional background audio:

- White noise at a chosen signal-to-noise level.
- Fading (slow volume changes).
- A second station sending at the same time for pileup practice.
- Different tone pitches for the wanted and interfering signals.

### 2.4 On-air QSO simulator
Add a guided practice session that plays a short exchange:

1. CQ call with a random callsign.
2. The user answers; the app plays the reply with signal report.
3. Name, QTH, rig exchange.
4. Sign-off with 73 and SK.

Use random callsigns, reports, and names. Give hints when the user misses a part. This teaches the real structure of a CW contact, not only single characters.

### 2.5 Paddle (iambic keyer) and straight-key practice
Use the keyboard as a keyer:

- Two keys (for example `Z` and `X`, or the arrow keys) act as dit and dah paddles.
- Spacebar acts as a straight key.
- Measure element timing and gap accuracy, and score the sending.
- Show the decoded characters and highlight timing errors.
- Include an iambic mode A/B option and a dit/dah memory toggle.

### 2.6 Callsign and contest drills
Add drill sets for callsigns (common prefixes, DX calls, similar-sounding calls), RST reports, and contest exchanges. Callsign copy is the hardest part of real contacts, so it deserves its own mode.

---

## 3. Reference and Operating Aids

### 3.1 Q-codes and CW abbreviations table — Done
`components/QCodeTable.tsx` shows a searchable, grouped table with audio playback (click an entry to hear it):

- **Q-codes:** QRL, QRM, QRN, QRO, QRP, QRS, QRT, QRV, QRX, QRZ, QSB, QSL, QSO, QSY, QTH.
- **Abbreviations:** 73, 88, DE, K, KN, R, BK, TU, GE, GM, GA, RST, OM, YL, XYL, ES, PSE, FB, HI, CUL.
- **Prosigns:** from section 1.1.
- **RST system:** short explanation of Readability, Strength, and Tone (shown in the RST entry).

Data lives in `lib/ham-reference.ts`.

### 3.2 Prosign playback in the reference table — Done
Prosigns play as one continuous character. They do not use normal letter spacing.

### 3.3 Copy as CW text formats — Partial
Copy as `.-` and `· —` is available in `components/MorseOutputDisplay.tsx`. Still open: let users paste Unicode dots and dashes into the decoder.

### 3.4 Shareable presets and settings — Open
Let users export and import their presets, station profile, and settings as a JSON file. This helps when moving between phone and computer.

---

## 4. User Experience Improvements

- **Remember settings:** speed, tone, and volume are now saved on this device. Still open: waveform, Farnsworth, and repeat. (Partial)
- **Quick speed buttons:** add 5, 12, 15, 20, 25, and 30 WPM shortcuts next to the slider. (Open)
- **Standard sidetone default:** the common CW sidetone is around 700 Hz. Use it as the default instead of 600 Hz. (Open)
- **Decoded text while typing Morse:** normalize input as the user types (collapse extra spaces, accept `/` as a word gap, accept `·` and `–`). (Open)
- **WAV export options:** export now uses the selected waveform. Still open: repeat count, a short lead-in tone or delay for VOX, and sample rate choice (for example 44.1 kHz or 8 kHz).
- **Progress and seek:** make the progress slider seek during playback. (Open)
- **Mobile:** make touch targets larger, avoid hover-only playback in the character table (hover plays many characters as the pointer moves), and add a clear "play" button per cell. (Open)

---

## 5. Safe and Error-Free Operation

### 5.1 Flashing light safety — Done
- The full-screen card flash is limited to at most 3 per second (`SAFETY_CONFIG.MAX_FLASHES_PER_SECOND`). At normal speeds the ring flash is off; the moving character highlight and the LED remain.
- `prefers-reduced-motion` turns off flashing and CSS animations (`app/globals.css`).
- Users can turn screen flash off in settings; the choice is saved in local storage.

### 5.2 Hearing safety — Done
- Output gain is capped at `AUDIO_CONFIG.MAX_GAIN` (0.6) for playback and WAV export (`getGain` in `lib/constants.ts`).
- Playback has a short soft-start ramp (`AUDIO_CONFIG.SOFT_START_TIME`).
- Settings show a short note about hearing safety.

### 5.3 Do not ask for the microphone on page load — Done
- Device listing on mount and on `devicechange` does not call `getUserMedia`.
- Permission is requested only after a user action: **Start Listening**, **Test Microphone**, or **Refresh**.
- Device labels are loaded after permission is granted.
- The microphone is released on stop, on error, on mode change, and on unmount.

### 5.4 Fix the destructive Escape key — Done
- `Escape` now stops playback only. Text and settings stay unchanged.
- A full reset still uses the `ResetDialog` confirmation.
- After a reset, a message offers **Undo** to restore the text and settings.

### 5.5 Report errors to the user — Done
- A bottom status notice (`components/StatusNotice.tsx`) shows errors for: microphone start or permission problems, device listing, upload file too large, file read/decode failure, WAV export failure, download failure, missing audio support, and playback failure.
- `app/error.tsx` shows a recovery screen with a **Try again** button.
- Still open: show an error when copying to the clipboard fails.

### 5.6 Handle unknown characters clearly — Done
- A visible warning lists the characters that have no Morse code and are not sent.
- In the Morse output, `?` marks an unsupported character with a red wavy underline and a tooltip. A real question mark is sent as `..--..`, so `?` is never valid Morse output.
- Whitespace (including newlines and tabs) is treated as a word gap.
- Unsupported characters do not play as tones in playback or WAV export.

### 5.7 Make the decoder input forgiving — Open
In `convertToText`, unknown code returns `?` and word gaps must be exactly ` / `. Improve it:

- Accept ` / `, `/`, `|`, and multiple spaces as word gaps.
- Accept Unicode dots and dashes (`·`, `•`, `–`, `—`).
- Accept letter gaps of two or more spaces.
- Show the invalid tokens so the user can fix them.
- Add a "reversed" or invalid-code indicator instead of a bare `?`.

### 5.8 Protect against long input and crashes — Open
`playAllTonesScheduled` creates one oscillator and gain node for every element up front. A long text at low WPM creates thousands of nodes and can freeze the tab.

- Limit input length with a clear message, or schedule audio in chunks (a few seconds ahead).
- Show a time estimate before playback of long text.
- Add a cancel button for long WAV exports and show render progress.

### 5.9 Safe local storage — Open
`useLocalStorage` reads JSON without checking the shape or version. A changed or corrupted entry can break the app (for example, a preset entry that is not an array).

- Validate stored data and fall back to defaults on mismatch.
- Add a schema version key.
- Limit history entries, preset count, and preset length.
- Handle quota errors and offer a "Clear saved data" button.

### 5.10 Audio context cleanup — Open
Several components create their own `AudioContext` (decoder, test microphone, reference playback). Browsers limit the number of contexts per page. Reuse one shared context where possible, and close temporary ones on stop and unmount.

### 5.11 Accessibility and clarity — Partial
- Status notices use `role="alert"` / `role="status"` and `aria-live`.
- Still open: label every slider, select, and icon button for screen readers; do not use color alone to mean dot or dash; check keyboard focus order on mobile sheets; check contrast of muted text and flash colors.

### 5.12 Tests for the new logic — Partial
Added tests for:

- Gain cap and flash-rate safety (`__tests__/lib/constants.test.ts`).
- Prosign conversion, tokenizing, mapping, and unsupported characters (`__tests__/lib/morse-conversion.test.ts`).
- Prosign and Q-code reference data (`__tests__/lib/ham-reference.test.ts`).
- Q-code table render, search, filtering, and playback (`__tests__/components/QCodeTable.test.tsx`).
- Microphone permission on user action and visible recognition errors (`__tests__/components/MorseToTextConverter.test.tsx`).
- Station profile form and placeholder filling (`__tests__/components/StationProfileForm.test.tsx`, `__tests__/lib/station-profile.test.ts`).
- QSO presets and custom preset management (`__tests__/components/PresetButtons.test.tsx`, `__tests__/lib/presets.test.ts`).
- Morse decoding prefers Latin letters, digits, and punctuation over other scripts (`__tests__/lib/morse-conversion.test.ts`).
- Decoder speed thresholds, adaptive noise floor, gap classification, and signal quality (`__tests__/lib/morse-decoder.test.ts`).
- Receive speed control, signal quality display, and clear buttons for text inputs (`__tests__/components/MorseToTextConverter.test.tsx`, `__tests__/components/MorseTextDisplay.test.tsx`, `__tests__/components/StationProfileForm.test.tsx`, `__tests__/components/PresetButtons.test.tsx`).
- Audio file decoding, speed estimation, format checks, and error messages (`__tests__/lib/audio-file-decoder.test.ts`, `__tests__/components/MorseToTextConverter.test.tsx`).
- Band-plan data, IARU links, transmit timing, and Farnsworth display (`__tests__/lib/band-plan.test.ts`, `__tests__/components/BandPlanCard.test.tsx`).

Still open: end-to-end checks for microphone permission denied, upload too large, file format errors, and the Escape/Undo flow.

---

## 6. Suggested Order

| Phase | Items | Status |
| --- | --- | --- |
| 1. Safety and fixes | Flashing limit, hearing cap, no mic prompt on load, Escape fix, visible errors, unknown-character warning, WAV waveform fix | Done |
| 2. Core ham features | Prosigns, station profile, QSO presets, Q-code table, better decoder | Mostly done (forgiving decoder input remains) |
| 3. Practice | Listening mode (done), Koch order (done), noise/fading, QSO simulator, keyboard keyer | Partly done |
| 4. Polish | Audio file decode, settings persistence, preset import/export, band-plan helper | Mostly done (settings persistence and preset import/export remain) |

Start with the forgiving decoder input work in Phase 2, then the remaining practice features in Phase 3.
