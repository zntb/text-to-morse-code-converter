# Amateur Radio Suggestions for Morse Converter

This document lists ideas to make the app more useful for amateur radio operators. It also lists safety and reliability fixes. Each item is based on the current code, for example `components/morse-converter.tsx`, `lib/morse-conversion.ts`, `components/PracticeQuiz.tsx`, and `components/MorseToTextConverter.tsx`.

---

## 1. High-Priority Features for Amateur Radio Operators

### 1.1 Prosigns (CW procedural signals)
Today the character map has no named prosigns. Add them as single tokens that play with **no letter gaps**:

- `AA` / `AR` (end of message) `.-.-.`
- `AS` (wait) `.-...`
- `BT` (new paragraph / separator) `-...-`
- `KN` (go only) `-.--.`
- `SK` (end of contact) `...-.-`
- `HH` (error) `........`
- `SOS` `...---...`
- `AR` and `AS` exist only as punctuation (`+`, `&`). Add clear names so users do not need to remember which punctuation key sends them.

**Where:** `morse-code-data.ts`, `lib/morse-conversion.ts`, and the playback/export timing logic in `components/morse-converter.tsx`.

### 1.2 Station profile (callsign and QSO details)
Let each user save a small profile in local storage:

- Callsign
- Name
- QTH (location)
- Rig, antenna, power
- Preferred tone (Hz), speed (WPM), and volume

Use this profile to fill preset messages. For example, generate: `CQ CQ DE <CALL> <CALL> K`. Keep callsign validation loose, because callsign formats differ by country. Show a warning for empty or very unusual callsigns, and never block the user.

### 1.3 QSO phrase presets
Replace or extend the current four presets (`SOS`, `MAYDAY`, `CQ`, `73`) with grouped, editable presets:

- **Calling:** `CQ CQ DE <CALL> K`, `CQ TEST <CALL> <CALL> C`, `QRZ? DE <CALL> K`
- **Exchange:** `UR RST 599 599`, `QTH <QTH>`, `NAME <NAME>`, `73`, `88`
- **Closing:** `QSL 73 DE <CALL> SK`
- **Emergency:** `SOS`, `MAYDAY MAYDAY MAYDAY`
- **Contest:** `CQ TEST <CALL>`, `599 14`, `TU <CALL>`

Allow rename, reorder, and duplicate-name checks. Today custom presets can only be added or deleted (`components/PresetButtons.tsx`).

### 1.4 CW decode with real speed handling
The microphone decoder in `components/morse-converter.tsx` uses fixed timing thresholds tuned for about 20 WPM. It will misread slower or faster signals.

Improve it with:

- A user-selected or auto-detected receive WPM (dot and dash thresholds scale with speed).
- A band-pass filter around the selected tone (for example 500–1000 Hz) instead of broadband RMS detection, to reject hum and speech.
- Adaptive threshold from the noise floor, re-checked during listening.
- A small confidence or signal-quality display so users know when the decode is reliable.
- A visible error message when the microphone fails to start. Today `startAudioRecognition` only logs the error to the console.

### 1.5 Decode audio files
The "Load Audio File" option in `components/MorseToTextConverter.tsx` is a placeholder that shows an alert. Make it work:

- Decode the file with the Web Audio API (`decodeAudioData`).
- Run the same tone detector over the audio buffer (faster than real time).
- Show detected WPM and let the user adjust it, then re-decode.
- Support common formats (`.wav`, `.mp3`, `.ogg`, `.m4a`).

### 1.6 Band-plan and frequency helper
Add a reference card with common CW calling frequencies and links to the current IARU band plans. For example, well-known QRP/CW calling spots include 3.560, 7.030, 10.120, 14.060, 18.080, 21.060, and 28.060 MHz. Add a clear note that band plans differ by region and can change, and link to the official IARU source.

Also show the exact transmit timing: dot length in milliseconds, letter and word gaps, and effective WPM with Farnsworth on.

---

## 2. CW Learning and On-Air Practice

### 2.1 Listening practice (head copy)
The current quiz shows the Morse code as dots and dashes on screen (`PracticeQuiz.tsx`). Radio operators must copy by ear. Add a **Listening Mode**:

- Play the character or word **without** showing dots and dashes.
- Reveal the pattern only after the answer.
- "Play again" and slow-repeat buttons.
- Track per-character accuracy and show the weakest characters first.

### 2.2 Koch-style character order and drill sets
Let users pick a small set of characters and add new ones only after a good score. Use the standard Koch order (K, M, R, S, U, A, P, T, L, O, W, I, N, J, E, F, G, H, Z, D, B, X, C, V, Y, Q, plus numbers and punctuation). Keep the existing difficulty presets as a simple option.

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

### 3.1 Q-codes and CW abbreviations table
Add a searchable table with audio playback, like the current character reference (`components/CharacterReferenceTable.tsx`). Include:

- **Q-codes:** QRL, QRM, QRN, QRO, QRP, QRS, QRT, QRV, QRX, QRZ, QSB, QSL, QSO, QSY, QTH.
- **Abbreviations:** 73, 88, DE, K, KN, R, BK, TU, GE, GM, GA, RST, OM, YL, XYL.
- **Prosigns:** from section 1.1.
- **RST system:** short explanation of Readability, Strength, and Tone.

### 3.2 Prosign playback in the reference table
Prosigns must play as one continuous character. Do not reuse the normal letter-spacing playback path.

### 3.3 Copy as CW text formats
Add a copy option for plain `.-` form and for Unicode `·–` form. Today the copy button copies only the plain output. Also let users paste Unicode dots and dashes into the decoder.

### 3.4 Shareable presets and settings
Let users export and import their presets, station profile, and settings as a JSON file. This helps when moving between phone and computer.

---

## 4. User Experience Improvements

- **Remember settings:** speed, tone, volume, waveform, Farnsworth, and callsign currently reset on reload. Save them in local storage like custom presets.
- **Quick speed buttons:** add 5, 12, 15, 20, 25, and 30 WPM shortcuts next to the slider.
- **Standard sidetone default:** the common CW sidetone is around 700 Hz. Use it as the default instead of 600 Hz.
- **Show decoded text while typing Morse:** normalize input as the user types (collapse extra spaces, accept `/` as a word gap, accept `·` and `–`).
- **WAV export options:** include the selected waveform (it is currently always sine), the selected repeat count, and a short lead-in tone or delay for VOX. Let users choose a sample rate (for example 44.1 kHz or 8 kHz).
- **Progress and seek:** make the progress slider seek during playback. Today `PlaybackProgress` supports `onSeek`, but check that it is connected and tested.
- **Mobile:** make touch targets larger, avoid hover-only playback in the character table (hover plays many characters as the pointer moves), and add a clear "play" button per cell.

---

## 5. Safe and Error-Free Operation

### 5.1 Flashing light safety (important)
Every dot and dash flashes the screen with a colored ring. At 40 WPM this is over 10 flashes per second, which can trigger seizures in people with photosensitivity. Recommended fixes:

- Limit visual flashing to at most 3 flashes per second, or replace the full-screen flash with a steady highlight.
- Respect `prefers-reduced-motion`: turn off flashing and scale animations when it is set.
- Keep the LED indicator and character highlight as non-flashing cues.
- Let users disable flashing in settings.

### 5.2 Hearing safety
- Cap maximum gain and add a limiter so square and sawtooth waves cannot produce sudden loud output.
- Soft-start volume when playback begins and remember the last safe volume.
- Add a short note in settings: loud tones can damage hearing, especially with headphones.

### 5.3 Do not ask for the microphone on page load
`enumerateAudioDevices` calls `getUserMedia` when the app mounts. This shows a permission prompt before the user chooses microphone mode and may fail without a user action.

- Ask for microphone access only after the user clicks "Start Listening" or "Test Microphone".
- Show a device list with generic names until permission is granted.
- Explain why access is needed.
- Release the microphone in all cases (stop, mode switch, error, unmount).

### 5.4 Fix the destructive Escape key
Pressing `Escape` currently aborts playback **and clears the input text and resets the speed** without confirmation. A user can lose a long text by mistake.

- Make `Escape` stop playback only.
- For a full reset, use the existing `ResetDialog` confirmation.
- Add an undo option for cleared text.

### 5.5 Report errors to the user
Several failures only go to `console.error` or are silently ignored:

- Microphone start failures during recognition.
- Upload files larger than 1 MB (currently ignored with a console warning).
- File decode failures.
- WAV export failures.
- AudioContext initialization failures.

Add a visible toast or status message for each failure, with a short cause and the next step. Add an error boundary around the app (`app/error.tsx`), since the README mentions error boundaries but no error page exists.

### 5.6 Handle unknown characters clearly
`convertToMorse` maps unsupported characters to `?`, and `?` is also a valid Morse character (`..--..`). Users cannot tell "unknown character" from a real question mark.

- Show a warning that lists unsupported characters.
- Render unsupported characters as a distinct marker, for example `[?]` or a highlighted gap.
- Strip or replace unsupported characters during WAV export and playback so the output stays correct.

### 5.7 Make the decoder input forgiving
In `convertToText`, unknown code returns `?` and word gaps must be exactly ` / `. Improve it:

- Accept ` / `, `/`, `|`, and multiple spaces as word gaps.
- Accept Unicode dots and dashes (`·`, `•`, `–`, `—`).
- Accept letter gaps of two or more spaces.
- Show the invalid tokens so the user can fix them.
- Add a "reversed" or invalid-code indicator instead of a bare `?`.

### 5.8 Protect against long input and crashes
`playAllTonesScheduled` creates one oscillator and gain node for every element up front. A long text at low WPM creates thousands of nodes and can freeze the tab.

- Limit input length with a clear message, or schedule audio in chunks (a few seconds ahead).
- Show a time estimate before playback of long text.
- Add a cancel button for long WAV exports and show render progress.

### 5.9 Safe local storage
`useLocalStorage` reads JSON without checking the shape or version. A changed or corrupted entry can break the app (for example, a preset entry that is not an array).

- Validate stored data and fall back to defaults on mismatch.
- Add a schema version key.
- Limit history entries, preset count, and preset length.
- Handle quota errors and offer a "Clear saved data" button.

### 5.10 Audio context cleanup
Several components create their own `AudioContext` (`MorseToTextConverter` paths, test microphone, decoder). Browsers limit the number of contexts per page. Reuse one shared context where possible, and close temporary ones on stop and unmount.

### 5.11 Accessibility and clarity
- Announce playback status and decode results with `aria-live`.
- Label every slider, select, and icon button for screen readers.
- Do not use color alone to mean dot or dash; add a shape or text cue.
- Check keyboard focus order on mobile sheets.
- Make sure the contrast of muted text and flash colors meets WCAG AA.

### 5.12 Tests for the new logic
Add unit tests for:

- Prosign timing (no letter gaps inside a prosign).
- Unicode and flexible separator decoding.
- Unknown-character handling.
- WAV export with each waveform.
- Decoder speed handling.

Add end-to-end checks for microphone permission denied, upload too large, and file format errors.

---

## 6. Suggested Order

| Phase | Items | Why first |
| --- | --- | --- |
| 1. Safety and fixes | Flashing limit, hearing cap, no mic prompt on load, Escape fix, visible errors, unknown-character warning, WAV waveform fix | Prevents harm and data loss, and removes misleading behavior |
| 2. Core ham features | Prosigns, station profile, QSO presets, Q-code table, better decoder | Direct value on the air |
| 3. Practice | Listening mode, Koch order, noise/fading, QSO simulator, keyboard keyer | Helps operators train real skills |
| 4. Polish | Audio file decode, settings persistence, preset import/export, band-plan helper | Completes the experience |

Each phase is small enough to ship and test on its own. Start with Phase 1, because several items there are safety issues.
