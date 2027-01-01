## Recommended Improvements for Morse Code Converter

### 1. **Bidirectional Conversion (High Priority)**✅

- Add **Morse-to-Text** mode to convert incoming morse code (from microphone or audio file) back to text
- Implement real-time audio input recognition using Web Audio API
- This would make the app useful for both encoding and decoding

### 2. **Audio Export Feature**✅

- Add ability to **export as WAV file** using the Web Audio API's MediaRecorder or OfflineAudioContext
- Allow users to download the generated morse code as an audio file for use in other applications

### 3. **Volume Control**✅

- Currently the gain is fixed at 0.2 in [`lib/constants.ts`](lib/constants.ts:3)
- Add a **volume slider** to the ControlPanel component for user-adjustable audio levels

### 4. **Preset Messages**✅

- Add quick-access buttons for common morse messages like:
  - SOS (... --- ...)
  - MAYDAY
  - CQ (general call)
  - 73 (best regards)
  - Custom saved presets

### 5. **Practice/Learn Mode**✅

- Quiz system to test users on morse code characters
- Display random characters and track accuracy
- Progressive difficulty levels

### 6. **Enhanced Visual Feedback**✅

- Add **LED-style indicator** that lights up during dot/dash playback
- Implement **character highlighting** with different colors for dots vs dashes
- Add **flash effect** on screen synchronized with audio playback

### 7. **Progress & Statistics**✅

- Playback progress bar showing current position
- Characters per minute (CPM) / Words per minute (WPM) display
- Session statistics (total characters played, time spent)

### 8. **Copy to Clipboard**✅

- Add one-click **copy button** for the morse output
- Include "Copy as audio" option for formatted representation like `· – —`

### 9. **History Feature**✅

- Store recent conversions in localStorage
- Allow users to restore previous inputs
- Quick access dropdown for recent messages

### 10. **Improved Accessibility** ✅

- ARIA labels on sliders, selects, icon buttons, and expandable headers
- Spoken slider values and pressed or expanded states for toggles
- Screen reader announcements for status and playback messages
- Visible focus indicators for keyboard users
- Mobile settings sheet: modal dialog, focus trap, Escape to close, and focus return
- Spoken dot/dash labels and strong contrast for muted text, dot/dash colors, flash rings, and result colors

### 11. **PWA / Offline Support**✅

- Add service worker for offline functionality
- Make installable as a Progressive Web App
- Cache assets for faster loading

### 12. **Mobile Enhancements**✅

- Larger touch targets for controls
- Bottom sheet for settings on mobile
- Swipe gestures for play/pause

### 13. **Character Reference Table**✅

- Expandable morse code cheat sheet
- Searchable alphabet/number table
- Audio playback on hover/tap for each character

### 14. **Farnsworth Timing Support**✅

- Implement alternative timing method where inter-character gaps are longer at lower speeds
- This is how professional morse code is typically taught

### 15. **Multiple Audio Waveforms**✅

- Add option to choose between sine, square, sawtooth, or triangle wave tones
- Different tones can help distinguish playback

---

Would you like me to implement any of these improvements? I recommend starting with:

1. **Bidirectional conversion** - Most impactful feature
2. **Volume control** - Quick win with high usability
3. **Copy to clipboard** - Simple but frequently useful

---

## Amateur Radio & Safety Improvements (Implemented)

### Prosigns
- Added prosigns: `<AR>`, `<AS>`, `<BT>`, `<KN>`, `<SK>`, `<HH>`, `<VE>`, `<SOS>`
- Each prosign is sent as one Morse group with no inner letter gap
- Conversion and index mapping are in `lib/morse-conversion.ts` (`buildMorse`)

### Station Profile and QSO Presets
- Saved station profile in local storage (`morse-station-profile`): callsign, name, QTH, rig, antenna, power
- Collapsible **Station profile** form in the Input card (`components/StationProfileForm.tsx`)
- QSO presets: `CQ CQ DE {CALL} {CALL} K`, `CQ TEST`, `QRZ?`, `UR RST 599 599`, `QSO` (`NAME {NAME} QTH {QTH}`), `NAME/QTH`, `RIG/ANT/PWR`, `TU 73 ... <SK>`, `QSL 73 ... <SK>`, plus SOS, MAYDAY, 73, 88
- Placeholders `{CALL}`, `{NAME}`, `{QTH}`, `{RIG}`, `{ANT}`, `{PWR}` are filled from the profile; empty fields use clear fallbacks such as `N0CALL`
- Speed, tone frequency, volume, waveform, repeat, Farnsworth timing, receive speed, and screen flash are saved on this device and restored on reload
- Custom presets can be added, renamed, deleted, and moved left or right (`lib/presets.ts`)
- Duplicate preset names are rejected without regard to case, including names that match a built-in preset
- Stored custom presets are checked on load and invalid entries are dropped

### Morse Decoding Fix
- Morse-to-text decoding now prefers Latin letters, digits, and punctuation when a code is shared with Greek, Cyrillic, Japanese, or Arabic characters
- For example, `.-` decodes to `A` and `...` decodes to `S` instead of Arabic or Japanese characters
- Tests for the new preset helpers are in `__tests__/lib/presets.test.ts`

### CW Decoder with Speed Handling
- Receive speed slider (5–40 WPM) in the Morse-to-text microphone section; saved on this device (`morse-receive-wpm`)
- Timing thresholds for dots, dashes, and gaps scale with the receive speed (`lib/morse-decoder.ts`)
- Band-pass filter around the selected tone frequency rejects hum and speech
- Adaptive noise floor and signal threshold while listening
- Signal quality bar and label (No signal, Weak, Fair, Good) while listening
- Letter and word gap thresholds now follow standard Morse timing (2 dots for letter gap, 5 dots for word gap)
- Tests in `__tests__/lib/morse-decoder.test.ts`

### Copy as CW Text Formats and Unicode Decoder Input
- Morse output copy menu offers **Copy as dots/dashes (.-)** and **Copy as audio (· —)** (`components/MorseOutputDisplay.tsx`)
- The decoder accepts pasted Unicode dots (`·`, `•`, `∙`, `⋅`, `．`) and dashes (`–`, `—`, `−`, `‐`, `‑`, `‒`, `―`, `－`) as well as ASCII `.` and `-`
- Copied audio symbols with `|` letter gaps decode correctly: `··· | ——— | ···` becomes `SOS`
- Word-gap `/` works with or without spaces around it. Two or more spaces or a newline also make a word gap, so `...   ---` decodes to `S O`
- Invalid code groups show `[?]` instead of a bare `?`; the Decoded Text card lists invalid tokens so the user can fix them, with a reversed-code hint when the reversed code is valid
- Morse Input placeholder and hint show the Unicode example (`··· ——— ···`) and mention copied audio symbols
- Live input normalization in the Morse Input box (`normalizeMorseInput`): Unicode dots/dashes become ASCII, `|` gaps become spaces, two or more spaces become `/` word gaps, `/` gets spaces around it, and one trailing space is kept for typing
- Normalization and token helpers in `lib/morse-conversion.ts` (`normalizeMorseText`, `normalizeMorseInput`, `parseMorseTokens`, `getInvalidMorseTokens`); tests in `__tests__/lib/morse-conversion.test.ts`, `__tests__/components/MorseToTextConverter.test.tsx`, and `e2e/morse-to-text.spec.ts`

### Audio File Decoding
- "Load Audio File" decodes WAV, MP3, OGG, and M4A files with `decodeAudioData` (up to 10 MB)
- Offline tone detector uses a Goertzel filter at the selected tone frequency and runs faster than real time (`lib/audio-file-decoder.ts`)
- Detected speed (WPM) is shown and fills the Receive speed control
- Tone frequency and Receive speed can be changed, then Decode again re-decodes the loaded file
- Clear errors for unsupported file types, large files, decode failures, and no Morse found
- Tests in `__tests__/lib/audio-file-decoder.test.ts` and `__tests__/components/MorseToTextConverter.test.tsx`

### Band Plan and Frequency Helper
- Collapsible **Band Plan & CW Timing** card (`components/BandPlanCard.tsx`)
- Common CW calling frequencies: 3.560, 7.030, 10.120, 14.060, 18.080, 21.060, and 28.060 MHz with band and use
- Note that band plans differ by region and can change, with links to the official IARU band plan reference and regional sites
- Exact transmit timing in milliseconds for dot, dash, element gap, letter gap, and word gap
- Effective speed and character speed with Farnsworth on (a note explains the stretched gaps)
- Data and timing helper in `lib/band-plan.ts`
- Tests in `__tests__/lib/band-plan.test.ts` and `__tests__/components/BandPlanCard.test.tsx`

### Listening Practice (Head Copy)
- Practice quiz has **Read Morse** and **Listen (head copy)** modes (`components/PracticeQuiz.tsx`)
- In listening mode, the dots and dashes are hidden until the user answers, then the pattern is shown
- Practice items can be characters (difficulty sets) or common CW words
- **Play Again** replays the question; **Slow Repeat** plays at about 60% of the selected speed (minimum 5 WPM)
- Tracks per-character (or per-word) accuracy and shows the weakest items first with accuracy and counts
- Tests in `__tests__/components/PracticeQuiz.test.tsx`

### Realistic Noise and Fading
- Optional **Band Conditions** section in listening practice (`components/PracticeQuiz.tsx`, `lib/band-conditions.ts`)
- **White noise (QRN):** switch plus a **Signal-to-noise (dB)** slider from 0 to 30 dB (default 10 dB); lower values make noise louder
- **Fading (QSB):** slow volume fade between 35% and 100% gain for the length of the pass
- **Second station / pileup (QRM):** a second station sends `CQ CQ DE K1ABC K` at 15 WPM, about 220 Hz from the wanted tone, always inside 300–1000 Hz
- The panel shows the second-station pitch and wanted pitch; the total gain stays inside the hearing-safety cap
- All effects are off by default; `lib/playTone.ts` can route the wanted tone through the band output node
- Tests in `__tests__/lib/band-conditions.test.ts`, `__tests__/components/PracticeQuiz.test.tsx`, and `e2e/band-conditions.spec.ts`

### Koch-Style Character Order and Drill Sets
- New **Koch** difficulty option with the standard Koch order: K, M, R, S, U, A, P, T, L, O, W, I, N, J, E, F, G, H, Z, D, B, X, C, V, Y, Q, then numbers 0–9 and punctuation
- Starts with 2 characters (K, M) and shows the current drill set
- **Add next character** button unlocks only after at least 10 answers on the current set with at least 80% accuracy
- **Reset Koch progress** returns to the starting set
- Unlocked character count is saved on this device (`morse-koch-unlocked`)
- Existing difficulty presets remain available
- Helpers in `lib/koch.ts`; tests in `__tests__/lib/koch.test.ts` and `__tests__/components/PracticeQuiz.test.tsx`

### On-Air QSO Simulator
- New **On-Air QSO Simulator** tab in Practice mode (`components/QsoSimulator.tsx`)
- Guided contact: random CQ call, reply with random RST report and station details, then sign-off with 73 and `<SK>`
- User replies with typed CW text; each answer is checked part by part
- Specific hints show the missing part (callsign, report, name, QTH, rig, K, 73, SK)
- **Show Hint** shows an example reply from the station and the saved station profile
- Station audio plays at 15 WPM with **Play Again** and **Slow Repeat** (9 WPM)
- **Start a new QSO** generates a new random contact
- Helpers in `lib/qso-simulator.ts`; tests in `__tests__/lib/qso-simulator.test.ts` and `__tests__/components/QsoSimulator.test.tsx`

### Paddle and Straight-Key Practice
- New **Keyer Practice** tab in Practice mode (`components/KeyerPractice.tsx`)
- **Paddles:** `Z` or `←` sends a dit; `X` or `→` sends a dah; both paddles together send iambic alternation
- **Straight key:** Spacebar acts as a straight key; short press = dit, long press = dah
- Speed slider from 5 to 30 WPM
- Measures element and gap durations and shows a timing score, element accuracy, and gap accuracy
- Decodes characters from the sent elements; characters with a timing error have a red border, an `!` mark, and a "timing error" label; a list shows the measured and ideal times
- **Iambic Mode A/B** buttons: Mode A stops after the current element when both paddles are released; Mode B sends one extra element
- **Dit/dah memory** checkbox: remembers a quick tap made while the keyer is busy
- **Reset** clears the decoded text, timing score, and error list
- Helpers in `lib/keyer.ts`; tests in `__tests__/lib/keyer.test.ts` and `__tests__/components/KeyerPractice.test.tsx`

### Callsign and Contest Drills
- New **Callsign Drills** tab in Practice mode (`components/ContestDrills.tsx`)
- Five drill sets: **Common callsigns**, **DX callsigns**, **Similar calls**, **RST reports**, and **Contest exchanges**
- Common calls: US-style calls with K, W, N, or two-letter KB–KZ prefixes and a district digit
- DX calls: international prefixes such as DL, G, F, JA, VK, ZL, HB9, and 4X; prefixes ending in a digit get no extra digit
- Similar calls: pairs that differ by one dot or dash in the last letter, such as K1ABE and K1ABI
- RST reports: 599, 579, 589, 569, 559, 549, 539, 449, 339, 229, and 5NN
- Contest exchanges: callsign, report, and CQ zone (01–40) or ARRL section, such as `K1ABC 5NN 05` or `W1AW 599 EMA`
- Copy drill: the item plays as Morse audio, and the user types what they heard
- **Play Again** and **Slow Repeat** buttons; answer stays hidden until checked
- Wrong answers show the correct copy, a hint, and the Morse pattern; contest exchanges give part-level hints (callsign, report, zone/section, order)
- Tracks attempts, correct answers, accuracy, and weakest items; changing the drill set resets the session
- Speed (5–30 WPM), volume, and frequency sliders
- Clear button on the copy input; Enter checks the answer and moves to the next question
- Helpers in `lib/contest-drills.ts`; tests in `__tests__/lib/contest-drills.test.ts` and `__tests__/components/ContestDrills.test.tsx`

### Share Presets and Settings
- **Share Presets & Settings** section in Playback Settings (desktop panel and mobile settings sheet) (`components/ShareSettingsSection.tsx`)
- **Export JSON** downloads `morse_settings_<timestamp>.json` with `version: 1`, `exportedAt`, `stationProfile`, `customPresets`, and `settings`
- Settings include speed, frequency, volume, receive speed, waveform, repeat, Farnsworth timing, and screen flash; every setting is saved on the device and restored on reload
- **Import JSON** reads a settings file and applies the custom presets, station profile, and settings; success notice says what was imported
- Import rejects invalid JSON, non-object files, a missing or wrong version, files with no valid data, and files larger than 1 MB; settings are type-checked and clamped to allowed ranges
- Helpers in `lib/share-settings.ts`; tests in `__tests__/lib/share-settings.test.ts`, `__tests__/components/ShareSettingsSection.test.tsx`, `__tests__/components/ControlPanel.test.tsx`, and `e2e/share-settings.spec.ts`

### WAV Export Options
- **WAV Export Options** section in Playback Settings (`components/ControlPanel.tsx`) with controls for the Audio (WAV) export button
- **Repeat count:** 1–10 passes; a 1 s gap separates repeats
- **Lead-in (VOX):** None, 0.3 s silence, or 0.3 s tone before the message
- **Sample rate:** 44.1 kHz or 8 kHz
- Export still uses the selected waveform, tone frequency, volume cap, Farnsworth timing, and error handling
- Schedule and option helpers are in `lib/wav-export.ts` (`sanitizeWavExportOptions`, `buildWavSchedule`); tests in `__tests__/lib/wav-export.test.ts`, `__tests__/components/ControlPanel.test.tsx`, and `e2e/wav-export.spec.ts`

### Long Input Protection and WAV Export Progress
- Text input is limited to 500 characters and Morse input is limited to 2000 characters; extra text is cut and a clear limit message is shown (`lib/input-limits.ts`)
- Playback schedules only the next 2 seconds of oscillators at a time, so long messages do not freeze the page (`lib/playback.ts`)
- Playback Settings shows the estimated playback time before playback; messages of 60 seconds or more show a long-message warning (`estimatePlaybackSeconds`, `formatPlaybackDuration`, `isLongPlayback`)
- WAV export renders in chunks with a progress bar and a **Cancel export** button; cancelling stops the export and shows a message
- WAV exports are capped at 5 minutes; longer exports show a clear error with a fix (`lib/wav-render.ts`, `WAV_MAX_DURATION_SECONDS` in `lib/wav-export.ts`)
- Tests in `__tests__/lib/input-limits.test.ts`, `__tests__/lib/playback.test.ts`, `__tests__/lib/wav-render.test.ts`, `__tests__/lib/wav-export.test.ts`, `__tests__/components/MorseTextDisplay.test.tsx`, `__tests__/components/MorseToTextConverter.test.tsx`, `__tests__/components/ControlPanel.test.tsx`, and `e2e/long-input.spec.ts`

### Mobile Improvements
- Character Reference cells have a clear **Play**/**Stop** button with an accessible name such as "Play A" and a pressed state
- Hovering a character cell does not start playback; audio starts only from the Play button
- Larger touch targets: character play buttons are 44 px high, and the search field and category toggles are taller on small screens
- Tests in `__tests__/components/CharacterReferenceTable.test.tsx` and `e2e/character-reference.spec.ts`

### Progress and Seek
- The progress slider in `components/PlaybackProgress.tsx` seeks to a Morse position
- During playback, seeking restarts audio from the chosen element and continues to the end (or repeats from the start when repeat is on)
- When stopped, seeking highlights the chosen character in the output and updates the position count
- The slider tracks drag position locally and seeks on release or keyboard commit; helper functions are in `lib/playback.ts` (`getSeekPosition`, `findMorseStartIndex`)
- Tests in `__tests__/lib/playback.test.ts`, `__tests__/components/PlaybackProgress.test.tsx`, and `e2e/playback-controls.spec.ts`

### Standard Sidetone Default
- Default tone frequency is 700 Hz (the common CW sidetone) instead of 600 Hz
- Applies to playback, reset, the Morse-to-text decoder, practice quiz, QSO simulator, keyer practice, contest drills, character reference playback, and Q-code table playback
- Defaults in `lib/saved-settings.ts`, `lib/share-settings.ts`, and the related components; tests updated in `__tests__/lib/saved-settings.test.ts`, `__tests__/lib/share-settings.test.ts`, `__tests__/components/ControlPanel.test.tsx`, `__tests__/components/PracticeQuiz.test.tsx`, and `e2e/share-settings.spec.ts`

### Quick Speed Buttons
- 5, 12, 15, 20, 25, and 30 WPM shortcuts under the speed slider in Playback Settings (`components/ControlPanel.tsx`)
- The button for the current speed is highlighted, and clicking a button sets the speed and saves it on this device
- Speed list in `lib/constants.ts` (`QUICK_SPEED_WPM`); tests in `__tests__/components/ControlPanel.test.tsx` and `e2e/remember-settings.spec.ts`

### Remember Settings
- Speed, tone frequency, volume, receive speed, waveform, repeat, Farnsworth timing, and screen flash are saved in localStorage with keys such as `morse-speed`, `morse-waveform`, `morse-repeat`, and `morse-farnsworth-timing`
- Saved values are checked on load: numbers are clamped to the allowed range, and invalid waveform or true/false values fall back to the defaults
- Imported settings update the saved values, so they also persist after reload
- Storage keys and normalizers are in `lib/saved-settings.ts`; tests in `__tests__/lib/saved-settings.test.ts` and `e2e/remember-settings.spec.ts`

### Clear Buttons on Input Fields
- Clear button on the text-to-morse textarea, the Morse-to-text textarea, and each station profile field
- Clear buttons on custom preset name and message inputs
- Buttons appear only when the field has text

### Q-Code and CW Abbreviation Reference
- New `components/QCodeTable.tsx` with search, group filters, and click-to-play audio
- Data in `lib/ham-reference.ts`: Q-codes, CW abbreviations, and prosigns

### Safe Local Storage
- Stored data is checked before use: each saved item has a validator, and bad JSON or a wrong shape falls back to the default (`lib/useLocalStorage.ts`, `lib/safe-storage.ts`)
- Schema version key `morse-storage-version` (`STORAGE_SCHEMA_VERSION = 1`); data without a version key is still read, and data with an unsupported version is replaced with defaults
- History is limited to 20 entries (strings cut to 2000 characters); custom presets are limited to 50 entries with names up to 24 characters and messages up to 200 characters (`PRESET_MAX_COUNT`)
- The preset form shows a clear message when the custom preset limit is reached
- Storage quota errors show a clear message that points to the Clear saved data button; blocked-storage errors show a different message
- **Saved Data** section in Playback Settings with a **Clear saved data** button: removes all `morse-` keys and resets settings, station profile, custom presets, history, and Koch progress to defaults
- Tests in `__tests__/lib/safe-storage.test.ts`, `__tests__/lib/useLocalStorage.test.ts`, `__tests__/lib/useConversionHistory.test.ts`, `__tests__/lib/presets.test.ts`, `__tests__/components/PresetButtons.test.tsx`, `__tests__/components/ControlPanel.test.tsx`, `__tests__/components/PracticeQuiz.test.tsx`, and `e2e/safe-storage.spec.ts`

### Audio Context Cleanup
- Playback components share one `AudioContext` through `useAudioContext` and `lib/audio-context.ts`
- The shared context closes when the last component unmounts
- Microphone decoding, the microphone test, and audio file decoding use a temporary context that closes on stop, error, and unmount
- `closeAudioContext` ignores already closed contexts and close errors
- Tests in `__tests__/lib/audio-context.test.ts`

### Accessibility and Clarity
- Sliders have screen-reader names and spoken values; the microphone select and text boxes have accessible labels
- Icon buttons have clear names; mode, waveform, repeat, category, group, and keyer buttons expose `aria-pressed`; card headers expose `aria-expanded`
- Dots and dashes keep their glyph shape and have spoken labels; the LED has a text label and spoken dot/dash/idle state
- Muted text, dot/dash colors, flash rings, and result colors use stronger light and dark values; low-opacity muted text is removed
- Mobile bottom sheet uses `role="dialog"`, `aria-modal`, labels, closed `inert`/`aria-hidden`, focus trap, Escape close, and focus return
- Global `:focus-visible` outline for keyboard focus
- Tests in `__tests__/components/Sheet.test.tsx`, `__tests__/components/ControlPanel.test.tsx`, `__tests__/components/MorseOutputDisplay.test.tsx`, `__tests__/components/MorseToTextConverter.test.tsx`, `__tests__/components/CharacterReferenceTable.test.tsx`, `__tests__/components/QCodeTable.test.tsx`, `__tests__/components/ConverterHeader.test.tsx`, and `e2e/accessibility.spec.ts`

### Safety and Error Handling
- Screen flash limited to 3 per second; off at normal speeds; respects `prefers-reduced-motion`; can be disabled in settings
- Output gain capped at 0.6 and playback has a soft start
- Microphone permission is requested only after a user action; the microphone is released on stop, error, mode change, and unmount
- Visible status and error notices (`components/StatusNotice.tsx`) and an error page (`app/error.tsx`)
- `Escape` stops playback only; Reset shows an Undo action
- Unsupported characters are listed in a warning and marked in the Morse output
- WAV export uses the selected waveform and the WAV export options (repeat count, VOX lead-in, sample rate)
- Saved data is validated with a schema version; damaged data falls back to defaults, and **Clear saved data** resets saved data in one click
- Playback components share one AudioContext; temporary microphone and file-decoding contexts close when they are no longer used

### Tests
- Prosign and mapping tests in `__tests__/lib/morse-conversion.test.ts`
- Reference data tests in `__tests__/lib/ham-reference.test.ts`
- Q-code table tests in `__tests__/components/QCodeTable.test.tsx`
- Decoder timing, noise floor, and signal quality tests in `__tests__/lib/morse-decoder.test.ts`
- Clear button and decoder control tests in the component test files
- Updated tests for gain cap, flash safety, footer, and microphone permission/error display
- Microphone error message tests in `__tests__/lib/utils.test.ts`
- End-to-end error handling tests for denied microphone permission, oversized uploads, unsupported audio type, and invalid audio file in `e2e/error-handling.spec.ts`
- End-to-end Escape and Undo flow tests in `e2e/escape-undo.spec.ts`
