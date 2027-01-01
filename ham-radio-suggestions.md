# Amateur Radio Suggestions for Morse Converter

This document lists ideas to make the app more useful for amateur radio operators. It also lists safety and reliability fixes. Each item is based on the current code, for example `components/morse-converter.tsx`, `lib/morse-conversion.ts`, `components/PracticeQuiz.tsx`, and `components/MorseToTextConverter.tsx`.

**Status:** Phase 1 (safety and fixes), prosigns, station profile, QSO presets (with custom preset management), the Q-code reference table, the CW decoder with speed handling, audio file decoding, and the band-plan and frequency helper are implemented. Practice includes listening practice, Koch drill sets, realistic noise and fading, the QSO simulator, keyer practice, and callsign and contest drills. Morse decoding now prefers Latin letters, digits, and punctuation, and accepts pasted Unicode dots/dashes and copied audio-symbol text. Text and profile inputs have clear buttons. Presets, station profile, and settings can be exported to and imported from a JSON file. Saved data is validated with a schema version and can be cleared in one click. Playback components share one AudioContext. The first client render matches the server render, so saved settings restore after hydration without a hydration error. Screen-reader labels, keyboard focus, mobile sheet focus order, and contrast fixes are complete. All planned phases are complete; one small clipboard error item remains in section 5.5.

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
- Speed, tone (frequency), volume, waveform, repeat, Farnsworth timing, receive speed, and screen flash are saved on this device and restored on reload. Stored values are checked and clamped to the allowed range.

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

The tests are in `__tests__/components/PracticeQuiz.test.tsx`. Optional noise, fading (QSB), and pileup (QRM) practice are in section 2.3.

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

### 2.3 Realistic noise and fading — Done
Operators copy through QRM, QRN, and QSB. Listening practice now has an optional **Band Conditions** section (`components/PracticeQuiz.tsx`, `lib/band-conditions.ts`):

- **White noise (QRN):** a switch turns on noise and shows a **Signal-to-noise (dB)** slider from 0 to 30 dB (default 10 dB). Lower values make the noise louder. The wanted signal and noise split the output volume so the total stays inside the hearing-safety gain cap.
- **Fading (QSB):** a switch adds a slow volume fade (about 0.18 Hz, between 35% and 100% gain) for the length of the pass.
- **Second station / pileup (QRM):** a switch adds a second station sending `CQ CQ DE K1ABC K` at 15 WPM, at a different pitch (about 220 Hz away, kept inside the 300–1000 Hz range). The panel shows the second-station pitch and the wanted pitch, and the pitch updates when the wanted frequency changes.
- All three effects are off by default, so normal listening practice is unchanged. The wanted tone goes through the band output node so fading and volume sharing apply to all audio.
- Tests are in `__tests__/lib/band-conditions.test.ts`, `__tests__/components/PracticeQuiz.test.tsx`, and `e2e/band-conditions.spec.ts`.

### 2.4 On-air QSO simulator — Done
Practice mode now has an **On-Air QSO Simulator** tab (`components/QsoSimulator.tsx`) next to the practice quiz:

1. **CQ call:** the app plays a CQ call with a random callsign (for example `CQ CQ DE K1ABC K1ABC K`). The user replies with the station callsign, their own callsign, and `K`.
2. **Report and station details:** the app plays the reply with a random RST report (599, 579, 589, 569, or 559) and random name, QTH, and rig. The user sends their own RST report, name, QTH, and rig.
3. **Sign-off:** the app plays `TU 73 QSL ... <SK>`. The user sends 73, their callsign, and `<SK>`.

- **Hints when a part is missed:** the reply is checked part by part (station callsign, your callsign, RST report, name, QTH, rig, K, 73, SK). Each missing part gets a specific hint so the user can fix it.
- **Show Hint:** shows an example reply built from the random station and the user's station profile.
- **Station profile:** the user's callsign, name, QTH, and rig come from the saved station profile. Empty fields use clear fallback words: `N0CALL`, `NAME`, `QTH`, and `RIG`.
- **Audio:** each station message plays automatically at 15 WPM, with **Play Again** and **Slow Repeat** (9 WPM) buttons. Messages include prosigns such as `<SK>`.
- **Completion:** after the sign-off, the simulator shows a short summary and a **Start a new QSO** button for a new random contact.

The data, messages, and answer checks are in `lib/qso-simulator.ts`, with tests in `__tests__/lib/qso-simulator.test.ts` and `__tests__/components/QsoSimulator.test.tsx`.

### 2.5 Paddle (iambic keyer) and straight-key practice — Done
Practice mode now has a **Keyer Practice** tab (`components/KeyerPractice.tsx`) next to the quiz and QSO simulator:

- **Paddles:** hold `Z` or `←` for dit and `X` or `→` for dah. Hold both paddles for iambic sending (alternating dits and dahs).
- **Straight key:** select **Straight key (Space)** and hold the spacebar. A short press is a dit; a longer press is a dah. Pauses separate letters and words.
- **Timing measure and score:** every element and gap is compared with the ideal timing for the chosen speed (5–30 WPM). The timing score, element accuracy, and gap accuracy show the share of checks within 35% of the ideal duration (plus a 15 ms allowance for browser timer jitter).
- **Decoded characters:** sent elements decode to characters as letter gaps pass. Characters with a timing error get a red border, an `!` mark, and a screen-reader label that says "timing error". The current character shows its dots and dashes while it builds. A timing error list shows the measured time and the ideal time for the last errors.
- **Iambic mode A/B:** Mode A stops after the current element when both paddles are released during an element. Mode B sends one extra element (the opposite of the last one) before it stops.
- **Dit/dah memory:** when memory is on, a quick paddle tap made while the keyer is busy is remembered and sent next. When memory is off, hold the paddle to send it.
- **Reset:** the Reset button clears the decoded characters, timing score, and error list.

The timing and paddle helpers are in `lib/keyer.ts`, with tests in `__tests__/lib/keyer.test.ts` and `__tests__/components/KeyerPractice.test.tsx`.

### 2.6 Callsign and contest drills — Done
Practice mode now has a **Callsign Drills** tab (`components/ContestDrills.tsx`) next to the quiz, QSO simulator, and keyer practice:

- **Common callsigns:** random US-style calls with common prefixes (K, W, N, and two-letter KB–KZ prefixes), with a district digit and 2–3 letter suffix, such as `K1ABC` or `W2XY`.
- **DX callsigns:** random international calls with common DX prefixes: DL, G, M, F, I, EA, CT, PA, ON, SM, LA, OH, OZ, HB9, OE, SP, OK, OM, YO, LZ, UR, UA, JA, HL, BY, VK, ZL, PY, LU, VE, XE, ZS, 4X, 5B, VU, HS, 9M, and YB. Prefixes that end in a digit (like HB9) do not get an extra district digit.
- **Similar calls:** callsigns that differ by one dot or dash in the last letter, such as `K1ABE` / `K1ABI` (E/I), `K1ABT` / `K1ABM` (T/M), or `K7AEC` / `K7AEK` (C/K).
- **RST reports:** random reports such as `599`, `579`, `589`, `569`, `559`, `549`, `539`, `449`, `339`, `229`, and contest shorthand `5NN`.
- **Contest exchanges:** a random callsign, a report, and a CQ zone (`01`–`40`) or ARRL section, for example `K1ABC 5NN 05` or `W1AW 599 EMA`.

The drill works as a copy exercise:

- The item is sent as Morse audio when it appears. **Play Again** and **Slow Repeat** (about 60% of the chosen speed, minimum 5 WPM) are available. The answer stays hidden until the user checks it.
- The user types what they copied and presses **Check Answer** (or Enter). Case and extra spaces do not matter.
- A wrong copy shows the correct copy, a hint, and the Morse pattern. Callsign and similar-call hints ask the user to check each character or the last letter. RST hints ask for all three characters. Contest exchange hints name the missing part (callsign, report, zone/section) or the order.
- The drill tracks attempts, correct answers, accuracy, and a weakest-items list for the current drill set. Changing the drill set resets the session.
- Audio sliders set speed (5–30 WPM), volume, and tone frequency.

The drill data, generators, and answer checks are in `lib/contest-drills.ts`, with tests in `__tests__/lib/contest-drills.test.ts` and `__tests__/components/ContestDrills.test.tsx`.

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

### 3.3 Copy as CW text formats — Done
- **Copy formats:** `components/MorseOutputDisplay.tsx` has **Copy as dots/dashes (.-)** for the standard Morse text and **Copy as audio (· —)** for the Unicode symbol text with `|` letter gaps.
- **Unicode dots and dashes in the decoder:** `convertToText` (through `normalizeMorseText` in `lib/morse-conversion.ts`) now accepts pasted Unicode dots (`·`, `•`, `∙`, `⋅`, `．`) and dashes (`–`, `—`, `−`, `‐`, `‑`, `‒`, `―`, `－`) as well as ASCII `.` and `-`.
- **Copied audio format:** `|` letter gaps from the copied audio format are treated as spaces, so `··· | ——— | ···` decodes to `SOS` and `··· | ——— | ··· | / | -...` decodes to `SOS B`.
- **Word gaps:** `/` works with or without spaces around it. Two or more spaces or a newline also make a word gap, so `...   ---` decodes to `S O`.
- **Input help:** the Morse Input placeholder and hint in `components/MorseToTextConverter.tsx` show the Unicode example (`··· ——— ···`) and mention the copied audio symbols with `|` gaps.
- **Live input normalization:** while the user types in the Morse Input box, Unicode dots and dashes become ASCII `.` and `-`, `|` gaps become spaces, two or more spaces become `/` word gaps, `/` gets spaces around it, and one trailing space is kept so the next group can be typed (`normalizeMorseInput` in `lib/morse-conversion.ts`).
- **Invalid codes:** a code with no character shows `[?]` instead of a bare `?`, and the Decoded Text card lists the invalid tokens so the user can fix them. If the reversed code is valid, the list shows that hint too (`getInvalidMorseTokens`, `parseMorseTokens` in `lib/morse-conversion.ts`).

Tests are in `__tests__/lib/morse-conversion.test.ts` and `__tests__/components/MorseToTextConverter.test.tsx`.

### 3.4 Shareable presets and settings — Done
The **Share Presets & Settings** section in Playback Settings (`components/ShareSettingsSection.tsx`) has **Export JSON** and **Import JSON** buttons for moving data between devices:

- **Export JSON:** downloads a JSON file named like `morse_settings_YYYY-MM-DDTHH-MM-SS.json`. The file includes:
  - `version`: `1` (file format version) and `exportedAt` (ISO date and time).
  - `stationProfile`: callsign, name, QTH, rig, antenna, and power.
  - `customPresets`: the ordered list of custom presets (id, name, text). Built-in presets are not included because they are always available.
  - `settings`: speed, frequency, volume, receive speed, waveform, repeat, Farnsworth timing, and screen flash.
- **Import JSON:** reads a settings JSON file and applies its saved data:
  - Custom presets replace the current custom preset list.
  - The station profile replaces the current station profile.
  - Settings update the sliders, toggles, waveform, and receive speed. Speed, frequency, volume, receive speed, waveform, repeat, Farnsworth timing, and screen flash are saved on the device and restored on reload.
- **Checks and safety:** the import rejects invalid JSON, non-object files, a missing or unsupported version, and files with no valid sections. Each setting is type-checked and clamped to the allowed range; invalid entries are ignored. Files larger than 1 MB are rejected.
- **Messages:** a success notice says what was imported (for example, `Imported 1 custom preset, station profile and 8 settings.`). Errors appear in the bottom status notice with a clear reason and fix.

The pure helpers are in `lib/share-settings.ts`, with tests in `__tests__/lib/share-settings.test.ts`, `__tests__/components/ShareSettingsSection.test.tsx`, `__tests__/components/ControlPanel.test.tsx`, and `e2e/share-settings.spec.ts`.

---

## 4. User Experience Improvements

- **Remember settings:** speed, tone, volume, waveform, repeat, Farnsworth timing, receive speed, and screen flash are saved on this device and restored on reload. Stored values are validated and clamped, and invalid entries fall back to the defaults. (Done)
- **Quick speed buttons:** 5, 12, 15, 20, 25, and 30 WPM buttons sit next to the speed slider. The current speed button is highlighted, and the chosen speed is saved on this device. (Done)
- **Standard sidetone default:** the app now uses 700 Hz as the default tone frequency in playback, practice, reference playback, and the decoder. Reset returns to 700 Hz. (Done)
- **Decoded text while typing Morse:** the Morse Input box normalizes text as the user types: two or more spaces become `/` word gaps, `/` is spaced as a word gap, Unicode dots and dashes (`·`, `–`) become ASCII, and the decoded text updates on each change. (Done)
- **WAV export options:** export uses the selected waveform and has a **WAV Export Options** section in Playback Settings: repeat count (1–10), a VOX lead-in (none, 0.3 s silence, or 0.3 s tone), and a sample rate (44.1 kHz or 8 kHz). (Done)
- **Progress and seek:** the progress slider now seeks. During playback, dragging or using the keyboard on the slider jumps to the chosen Morse position and continues playing from there. When stopped, the slider shows the chosen position in the output. (Done)
- **Mobile:** Character Reference cells now have a clear **Play**/**Stop** button, and hovering no longer starts playback. Touch targets are larger: the character play buttons are 44 px high, and the search field and category toggles are taller on small screens. (Done)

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

### 5.7 Make the decoder input forgiving — Done
`convertToText` accepts Unicode dots and dashes (`·`, `•`, `–`, `—`, and other forms), `|` letter gaps from the copied audio-symbol format, `/` word gaps with or without spaces, and two or more spaces or newlines as word gaps (see 3.3).

- Multiple spaces as word gaps: `...   ---` decodes to `S O`; a single space stays a letter gap, so `... ---` decodes to `SO`.
- Invalid tokens: codes with no character show `[?]` instead of a bare `?` (a real question mark is still `..--..`).
- Fix-it list: the Decoded Text card shows a warning with the invalid tokens. If the reversed code is a valid code, the warning includes that hint.
- Live typing: the Morse Input box converts two or more spaces to `/` word gaps as the user types.

### 5.8 Protect against long input and crashes — Done
- **Input limits:** text input is limited to 500 characters and Morse input to 2000 characters. The app cuts extra characters and shows a clear limit message (`lib/input-limits.ts`).
- **Chunked playback:** `playAllTonesScheduled` builds a tone schedule and creates oscillators only for the next 2 seconds of audio (`PLAYBACK_SCHEDULE_CONFIG` in `lib/playback.ts`). Long text no longer creates thousands of nodes up front.
- **Time estimate:** Playback Settings shows the estimated playback time before playback. Messages of 60 seconds or more get a long-message warning (`estimatePlaybackSeconds`, `formatPlaybackDuration`, `isLongPlayback`).
- **WAV export:** WAV exports render in chunks with a progress bar and a **Cancel export** button. Cancelling stops the render and shows a message. Exports over 5 minutes are rejected with a clear message (`lib/wav-render.ts`, `WAV_MAX_DURATION_SECONDS`).

### 5.9 Safe local storage — Done
Saved data is checked before the app uses it. Damaged or changed entries fall back to defaults instead of breaking the page.

- **Validation:** `useLocalStorage` takes a validate function. Each saved item has a validator: slider values are clamped to the allowed range, true/false values default, the station profile is normalized, custom presets are cleaned, history entries are checked, and the Koch count is clamped. Bad JSON or a wrong shape returns the default value (`lib/useLocalStorage.ts`, `lib/safe-storage.ts`).
- **Schema version:** the `morse-storage-version` key stores the current schema version (`STORAGE_SCHEMA_VERSION = 1`). Data saved without a version key is still read. Data with an unsupported version is ignored and replaced with defaults.
- **Limits:** history is limited to 20 entries and long entries are cut to 2000 characters (`HISTORY_MAX_ITEMS`, `sanitizeHistory`). Custom presets are limited to 50 entries, with names up to 24 characters and messages up to 200 characters (`PRESET_MAX_COUNT` in `lib/presets.ts`). The preset form shows a clear message at the limit.
- **Quota errors:** a failed save sends a window event. The app shows a clear message that storage is full and points to the Clear saved data button. Other blocked-storage errors show a different message (`isQuotaExceededError`, `notifyStorageError`).
- **Clear saved data:** Playback Settings has a **Saved Data** section with a **Clear saved data** button. It removes all `morse-` keys, resets playback settings, station profile, custom presets, history, and Koch progress to defaults, and shows a confirmation message (`clearSavedData`, `handleClearSavedData`).

### 5.10 Audio context cleanup — Done
Playback components now share one `AudioContext` instead of opening one per component.

- **Shared manager:** `lib/audio-context.ts` creates one shared context on first use (`acquireSharedAudioContext`). `useAudioContext` keeps a user count and closes the shared context when the last component unmounts (`retainSharedAudioContext`, `releaseSharedAudioContext`).
- **Shared playback:** the converter, practice quiz, QSO simulator, keyer practice, contest drills, character reference table, and Q-code table all use the shared hook.
- **Temporary contexts:** microphone decoding, the microphone test, and audio file decoding create a temporary context with `createTemporaryAudioContext` and close it on stop, error, and unmount with `closeAudioContext`.
- **Safe close:** `closeAudioContext` ignores already closed contexts and close errors, so cleanup cannot throw.

### 5.11 Accessibility and clarity — Done
- Status notices use `role="alert"` / `role="status"` and `aria-live`.
- **Slider, select, and input labels:** each slider has a screen-reader name and a spoken value (`15 WPM`, `700 Hz`, `50%`, and so on) in `components/AudioSlider.tsx`, `components/PlaybackProgress.tsx`, and the receive speed, tone, and keyer sliders. The microphone select has a real label, and the text and Morse input boxes have accessible names.
- **Icon and toggle buttons:** Play/Stop, copy, history delete, and sheet close icon buttons have clear accessible names, not only tooltips. Mode, audio input, waveform, repeat, category, group, exercise, and keyer buttons use `aria-pressed`. The Character Reference and Q-code card headers are real buttons with `aria-expanded`.
- **Dot/dash clarity:** dots and dashes keep their glyph shape and get spoken labels (`dot`, `dash`, `dot, current`, `dash, current`). The LED has the visible DOT/DASH text plus `role="img"` and a spoken dot, dash, or idle label. Dot and dash text, flash rings, and result colors use stronger light and dark values. The muted text color now has at least 6.3:1 contrast on background, card, and muted surfaces in both themes, and the low-opacity muted text is removed.
- **Mobile sheet focus order:** the bottom sheet is a modal dialog (`role="dialog"`, `aria-modal`, `aria-labelledby`, `aria-describedby`). Closed content is hidden from screen readers and tab order (`aria-hidden`, `inert`). On open, focus moves to the Close button; Tab and Shift+Tab stay inside the sheet; Escape closes it; focus returns to the button that opened it.
- **Visible keyboard focus:** a global `:focus-visible` outline covers controls that do not set their own focus ring.
- Tests are in `__tests__/components/Sheet.test.tsx`, `__tests__/components/ControlPanel.test.tsx`, `__tests__/components/MorseOutputDisplay.test.tsx`, `__tests__/components/MorseToTextConverter.test.tsx`, `__tests__/components/CharacterReferenceTable.test.tsx`, `__tests__/components/QCodeTable.test.tsx`, `__tests__/components/ConverterHeader.test.tsx`, `__tests__/components/PlaybackProgress.test.tsx`, and `e2e/accessibility.spec.ts`.

### 5.12 Tests for the new logic — Done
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
- Koch-order helpers and practice quiz progression (`__tests__/lib/koch.test.ts`, `__tests__/components/PracticeQuiz.test.tsx`).
- QSO simulator data, messages, answer checks, hints, and the full contact flow (`__tests__/lib/qso-simulator.test.ts`, `__tests__/components/QsoSimulator.test.tsx`).
- Keyer timing classification, gap checks, scoring, iambic mode A/B and memory decisions, straight-key input, and paddle input (`__tests__/lib/keyer.test.ts`, `__tests__/components/KeyerPractice.test.tsx`).
- Callsign and contest drill generators, answer checks, hints, and the drill flow (`__tests__/lib/contest-drills.test.ts`, `__tests__/components/ContestDrills.test.tsx`).
- Unicode dots/dashes, copied audio-symbol format with `|` gaps, flexible `/` and multiple-space word gaps, invalid-token listing, reversed-code hints, and live input normalization (`__tests__/lib/morse-conversion.test.ts`, `__tests__/components/MorseToTextConverter.test.tsx`, `e2e/morse-to-text.spec.ts`).
- Shareable preset/settings JSON export, validation, import, summary messages, and the full export/import flow (`__tests__/lib/share-settings.test.ts`, `__tests__/components/ShareSettingsSection.test.tsx`, `e2e/share-settings.spec.ts`).
- Saved settings storage keys, waveform and boolean validation, and reload persistence for waveform, repeat, and Farnsworth timing (`__tests__/lib/saved-settings.test.ts`, `e2e/remember-settings.spec.ts`).
- WAV export options, schedule building for repeats and lead-in, and the exported WAV file header checks (`__tests__/lib/wav-export.test.ts`, `__tests__/components/ControlPanel.test.tsx`, `e2e/wav-export.spec.ts`).
- Input limits, playback time estimates, chunked playback schedule, WAV render progress and cancel, and long-export checks (`__tests__/lib/input-limits.test.ts`, `__tests__/lib/playback.test.ts`, `__tests__/lib/wav-render.test.ts`, `__tests__/lib/wav-export.test.ts`, `__tests__/components/MorseTextDisplay.test.tsx`, `__tests__/components/MorseToTextConverter.test.tsx`, `__tests__/components/ControlPanel.test.tsx`, `e2e/long-input.spec.ts`).
- Safe local storage: schema version checks, corrupted JSON fallback, validators, history and preset limits, quota errors, the Clear saved data button, and start with corrupted data (`__tests__/lib/safe-storage.test.ts`, `__tests__/lib/useLocalStorage.test.ts`, `__tests__/lib/useConversionHistory.test.ts`, `__tests__/lib/presets.test.ts`, `__tests__/components/PresetButtons.test.tsx`, `__tests__/components/ControlPanel.test.tsx`, `__tests__/components/PracticeQuiz.test.tsx`, `e2e/safe-storage.spec.ts`).
- Shared AudioContext reuse and cleanup, temporary context close, and hook unmount release (`__tests__/lib/audio-context.test.ts`).
- Accessibility and clarity: slider names and spoken values, labeled icon buttons, pressed and expanded states, spoken dot/dash labels, mobile sheet dialog behavior, focus trap, Escape close, and focus return (`__tests__/components/Sheet.test.tsx`, `__tests__/components/ControlPanel.test.tsx`, `__tests__/components/MorseOutputDisplay.test.tsx`, `__tests__/components/MorseToTextConverter.test.tsx`, `__tests__/components/ConverterHeader.test.tsx`, `__tests__/components/CharacterReferenceTable.test.tsx`, `__tests__/components/QCodeTable.test.tsx`, `e2e/accessibility.spec.ts`).
- Microphone error messages and end-to-end error handling: denied microphone permission, a text upload over 1 MB, an audio upload over 10 MB, an unsupported audio file type, and an invalid audio file (`__tests__/lib/utils.test.ts`, `e2e/error-handling.spec.ts`).
- Escape and Undo flow: Escape stops playback and keeps the text and settings; Reset asks for confirmation, clears the input, and Undo restores the text, speed, and frequency (`e2e/escape-undo.spec.ts`).
- Realistic noise and fading: SNR clamping, noise share, gain mix cap, second-station pitch selection, fading curve, Web Audio noise/fade/second-station scheduling, practice controls, and listening playback with all conditions on (`__tests__/lib/band-conditions.test.ts`, `__tests__/components/PracticeQuiz.test.tsx`, `e2e/band-conditions.spec.ts`).
- Hydration safety: saved setting values load after the first render so the server and client HTML match; `useLocalStorage` starts with the default value, then loads the saved value after mount, and a browser check confirms a saved 40 WPM speed restores without a hydration error (`__tests__/lib/useLocalStorage.test.ts`, `e2e/remember-settings.spec.ts`).

All items in this section are complete.

---

## 6. Suggested Order

| Phase | Items | Status |
| --- | --- | --- |
| 1. Safety and fixes | Flashing limit, hearing cap, no mic prompt on load, Escape fix, visible errors, unknown-character warning, WAV waveform fix | Done |
| 2. Core ham features | Prosigns, station profile, QSO presets, Q-code table, better decoder | Done |
| 3. Practice | Listening mode (done), Koch order (done), noise/fading (done), QSO simulator (done), keyboard keyer (done), callsign and contest drills (done) | Done |
| 4. Polish | Audio file decode, quick speed buttons (done), settings persistence (done), preset import/export (done), band-plan helper | Done |

All planned phases are complete. One small open item remains in section 5.5: show an error when copying to the clipboard fails.
