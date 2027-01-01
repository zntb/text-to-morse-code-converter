# 🔊 Morse Code Converter

A modern, feature-rich web application for converting text to Morse code with real-time audio playback and visualization. Built with Next.js 16, React 19, and TypeScript.

[![Next.js](https://img.shields.io/badge/Next.js-16.5-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.0-blue?style=flat-square&logo=react)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.0-38bdf8?style=flat-square&logo=tailwind-css)](https://tailwindcss.com/)

## 📸 Screenshots

### Text to Morse (Light Mode)
![Text to Morse - Light Mode](docs/screenshots/text-to-morse-light.png)

### Text to Morse (Dark Mode)
![Text to Morse - Dark Mode](docs/screenshots/text-to-morse-dark.png)

### Morse to Text
![Morse to Text](docs/screenshots/morse-to-text.png)

### Practice Mode
![Practice Mode](docs/screenshots/practice-quiz.png)

## ✨ Features

### 🎯 Core Functionality

- **Bidirectional Conversion**: Convert text to Morse code AND Morse code to text. Decoded Morse uses Latin letters, digits, and punctuation first.
- **Audio Playback**: High-quality audio generation with Web Audio API
- **Real-time Audio Recognition**: Convert Morse code from microphone input to text. Choose the receive speed (5–40 WPM), filter around the selected tone, and watch the signal quality meter.
- **Audio File Decoding**: Load a WAV, MP3, OGG, or M4A file (up to 10 MB). The app detects the speed, decodes the Morse code faster than real time, and lets you change the tone or speed and decode again.
- **Multi-Language Support**: Supports Latin, Greek, Cyrillic, Japanese (Katakana/Wabun), and Arabic scripts
- **Real-time Visualization**: Live audio waveform display during playback

### 🎛️ Customization Options

- **Adjustable Speed**: Control playback speed from 5 to 40 WPM (Words Per Minute), with quick buttons for 5, 12, 15, 20, 25, and 30 WPM
- **Frequency Control**: Adjust tone frequency from 300 Hz to 1000 Hz (default 700 Hz, the common CW sidetone)
- **Volume Control**: Adjustable audio volume (0-100%)
- **Waveform Selection**: Choose between sine, square, sawtooth, and triangle wave tones
- **Repeat Mode**: Continuous playback option for practice sessions
- **Farnsworth Timing**: Alternative timing method where inter-character gaps are longer at lower speeds (professional Morse code teaching method), saved on this device
- **Theme Toggle**: Beautiful dark and light mode support

### 🔥 Advanced Features

- **Visual Highlighting**: Real-time character highlighting during playback
  - **Blue highlighting**: Current character being played in the text
  - **Red highlighting**: Current Morse symbol during playback
- **LED Indicator**: Visual indicator that lights up blue for dots and orange for dashes during playback
- **Safe Screen Flash**: Flash is limited to 3 per second, turns off at normal speeds, and respects reduced-motion settings. You can turn it off in settings.
- **Auto-scrolling**: Automatic scrolling to keep current character in view
- **Playback Progress**: Progress bar showing current position in the playback. Drag the progress slider or use its keyboard controls to seek, including during playback. The estimated playback time is shown before you start, with a warning for long messages
- **File Operations**:
  - Upload `.txt` files for conversion
  - Export conversion results as text files
  - Export as WAV audio file (uses the selected waveform), with WAV export options for repeat count (1–10), a VOX lead-in (none, 0.3 s silence, or 0.3 s tone), and sample rate (44.1 kHz or 8 kHz). Long exports show progress and can be cancelled; exports are limited to 5 minutes
- **Copy to Clipboard**: One-click copy button for Morse output
- **Keyboard Shortcuts**:
  - `Escape` - Stop playback (text and settings are kept)
  - `Ctrl + Space` - Play/Pause
- **Responsive Design**: Optimized for desktop, tablet, and mobile devices
- **Swipe Gestures**: Swipe right to play, swipe left to stop (mobile)

### 📻 Amateur Radio Features

- **Prosigns**: Type prosign tags such as `<AR>`, `<AS>`, `<BT>`, `<KN>`, `<SK>`, `<HH>`, `<VE>`, and `<SOS>`. Each plays as one character with no inner letter gap.
- **Station Profile**: Save your callsign, name, QTH, rig, antenna, and power. QSO presets fill in `{CALL}`, `{NAME}`, `{QTH}`, `{RIG}`, `{ANT}`, and `{PWR}` from the profile.
- **Saved Settings**: Speed, tone frequency, volume, receive speed, waveform, repeat, Farnsworth timing, and screen flash are saved on this device and restored on reload. Saved values are validated, and invalid entries fall back to the defaults.
- **CW Decoder**: Receive speed 5–40 WPM, band-pass filter around the selected tone, adaptive noise floor, and a signal quality meter.
- **Flexible Morse Input**: Type or paste ASCII or Unicode dots and dashes (`... --- ...` or `··· ——— ···`), copied audio symbols with `|` gaps, `/` word gaps with or without spaces, and two or more spaces or newlines as word gaps. The input is normalized while you type: multiple spaces become `/`, `/` gets spaces around it, and Unicode symbols become ASCII. Invalid codes show as `[?]`, and the Decoded Text card lists them so you can fix them (with a reversed-code hint when the reversed code is valid).
- **Clear Input Buttons**: Text inputs, station profile fields, and custom preset fields have a clear button.
- **Share Presets & Settings**: Export your custom presets, station profile, and settings to a JSON file from Playback Settings, then import the file on another device to restore them.
- **QSO Presets**: CQ, CQ TEST, QRZ?, RST 599, QSO, NAME/QTH, RIG/ANT/PWR, TU 73, QSL 73, SOS, MAYDAY, 73, 88, and custom presets. Rename, delete, and reorder custom presets. Duplicate names are not allowed.
- **Q-Code & CW Abbreviation Table**: Searchable table of common Q-codes, abbreviations, and prosigns. Click an entry to hear its Morse code.
- **Band Plan & CW Timing**: Common CW calling frequencies, links to the official IARU band plans, a region note, and exact transmit timing in milliseconds (dot, dash, gaps, and effective WPM with Farnsworth).
- **Hearing Safety**: Output volume is capped, playback has a soft start, and settings show a hearing safety note.

### 🛡️ Safe and Error-Free Use

- Microphone access is requested only after you click Start Listening, Test Microphone, or Refresh.
- Clear on-screen messages show errors for microphone access, uploads, exports, and playback.
- Long input is limited with a clear message: text input to 500 characters and Morse input to 2000 characters. Audio is scheduled in 2-second chunks so long messages do not freeze the page.
- Saved data is checked with a schema version. Damaged data falls back to defaults instead of breaking the page. Use **Clear saved data** in Playback Settings to reset saved settings, presets, station profile, history, and practice progress.
- If browser storage is full or blocked, a clear message appears instead of a silent failure.
- Playback components share one audio context, and microphone and audio-file decoding close their temporary contexts when they stop.
- Unsupported characters are listed in a warning and marked in the Morse output.
- Resetting the input offers an Undo action.
- An error page with a Try again button handles unexpected errors.

### 📚 Learning & Practice

- **Practice Quiz Mode**: Quiz system to test users on Morse code characters or CW words with progressive difficulty. Includes **Listen (head copy)** mode where the pattern stays hidden until you answer, with **Play Again** and **Slow Repeat** buttons and a weakest-items accuracy list. Optional **Band Conditions** add white noise at a chosen SNR, slow fading (QSB), and a second station sending at a different pitch (QRM pileup).
- **Koch Drill Sets**: Learn characters in the standard Koch order. Start with K and M and unlock the next character after a good score (at least 10 answers and 80% accuracy). Progress is saved on this device.
- **On-Air QSO Simulator**: Practice a full short CW contact with a random station: answer a CQ call, exchange signal reports, name, QTH, and rig, then sign off with 73 and `<SK>`. Get hints for missing parts and hear each station message at normal or slow speed.
- **Paddle and Straight-Key Practice**: Use `Z`/`X` (or the left/right arrow keys) as iambic paddles, or hold Space as a straight key. See the decoded characters, check element and gap timing, and highlight timing errors. Includes iambic Mode A/B and a dit/dah memory toggle.
- **Callsign and Contest Drills**: Copy common and DX callsigns, similar-sounding calls, RST reports, and contest exchanges from Morse audio. Type what you hear, get part-level hints for wrong answers, and track your weakest items.
- **Character Reference Table**: Expandable Morse code cheat sheet with searchable alphabet/number table
- **Character Play Buttons**: Tap or click the Play button in a character cell to hear its Morse code. Hovering does not start playback, and touch targets are larger on mobile
- **Preset Messages**: Quick-access buttons for common amateur radio messages:
  - SOS (... --- ...)
  - MAYDAY
  - CQ (`CQ CQ DE {CALL} {CALL} K`)
  - CQ TEST, QRZ?, RST 599, TU 73, QSL 73
  - 73 (best regards), 88
  - Custom saved presets

### 💾 History & Persistence

- **Conversion History**: Store recent conversions in localStorage
- **Restore Previous Inputs**: Quick access dropdown for recent messages
- **PWA Support**: Progressive Web App with offline functionality

### 📊 Performance

- Optimized rendering with React memoization
- Debounced input handling
- 30 FPS waveform visualization
- Smooth animations and transitions
- AbortController for clean playback cancellation

## 🚀 Getting Started

### Prerequisites

- Node.js 18.x or higher
- npm, yarn, or pnpm

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/zntb/nextjs-text-to-morse-code-converter.git
   cd nextjs-text-to-morse-code-converter
   ```

2. **Install dependencies**

   ```bash
   npm install
   # or
   yarn install
   # or
   pnpm install
   ```

3. **Run the development server**

   ```bash
   npm run dev
   # or
   yarn dev
   # or
   pnpm dev
   ```

4. **Open your browser**

   Navigate to [http://localhost:3000](http://localhost:3000)

### Building for Production

```bash
npm run build
npm start
```

## 📖 Usage Guide

### Basic Conversion

1. Enter your text in the input textarea
2. The Morse code appears automatically in the output display
3. Click the **Play** button to hear the Morse code
4. Adjust speed and frequency sliders as needed

### File Operations

- **Upload**: Click the upload button to import a `.txt` file
- **Export**: Click the export button to download both original text and Morse code

### Visual Feedback

- **Blue highlighting**: Indicates current character being played in the text
- **Red highlighting**: Shows current Morse symbol during playback
- **Waveform**: Real-time audio visualization

## 🏗️ Project Structure

```text
nextjs-morse-code-converter/
├── app/
│   ├── layout.tsx          # Root layout with theme provider
│   ├── page.tsx            # Main page component
│   └── globals.css         # Global styles and CSS variables
├── components/
│   ├── morse-converter.tsx # Main converter component
│   ├── ControlPanel.tsx    # Control panel with sliders and buttons
│   ├── MorseTextDisplay.tsx # Input text display with highlighting
│   ├── MorseOutputDisplay.tsx # Morse code output display
│   ├── WaveformCanvas.tsx  # Audio waveform visualization
│   ├── mode-toggle.tsx     # Theme toggle component
│   ├── reset-dialog.tsx    # Confirmation dialog for reset
│   ├── theme-provider.tsx  # Theme context provider
│   └── ui/                 # shadcn/ui components
├── lib/
│   ├── constants.ts        # Audio and timing configuration
│   └── utils.ts            # Utility functions (cn, debounce)
├── morse-code-data.ts      # Morse code mapping for all languages
├── public/                 # Static assets (SVG icons)
└── package.json            # Project dependencies
```

## 🛠️ Tech Stack

### Core Framework

- **[Next.js 16.5](https://nextjs.org/)** - React framework with App Router
- **[React 19](https://react.dev/)** - UI library
- **[TypeScript 5](https://www.typescriptlang.org/)** - Type safety

### Styling

- **[Tailwind CSS 4](https://tailwindcss.com/)** - Utility-first CSS framework
- **[shadcn/ui](https://ui.shadcn.com/)** - Re-usable component library
- **[Radix UI](https://www.radix-ui.com/)** - Unstyled, accessible components
- **[next-themes](https://github.com/pacocoursey/next-themes)** - Theme management

### Audio & Visualization

- **[Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)** - Audio generation
- **[Tone.js](https://tonejs.github.io/)** - Audio framework
- **Canvas API** - Waveform visualization

### UI Components

- **[Lucide React](https://lucide.dev/)** - Icon library
- **[class-variance-authority](https://cva.style/)** - Component variants
- **[clsx](https://github.com/lukeed/clsx)** - Conditional classnames
- **[tailwind-merge](https://github.com/dcastil/tailwind-merge)** - Tailwind class merging

## ⚙️ Configuration

### Audio Settings

Edit `lib/constants.ts` to customize audio parameters:

```typescript
export const AUDIO_CONFIG = {
  GAIN: 0.2, // Audio volume (0.0 - 1.0)
  FFT_SIZE: 1024, // Frequency analysis resolution
  FADE_TIME: 0.01, // Fade in/out duration (seconds)
} as const;
```

### Timing Settings

Adjust Morse code timing in `lib/constants.ts`:

```typescript
export const TIMING_CONFIG = {
  DOT_MULTIPLIER: 1.2, // Duration of a dot
  DASH_MULTIPLIER: 3.6, // Duration of a dash
  LETTER_GAP_MULTIPLIER: 3, // Gap between letters
  WORD_GAP_MULTIPLIER: 7, // Gap between words
  ELEMENT_GAP_MULTIPLIER: 1, // Gap between dots/dashes
  REPEAT_DELAY: 1000, // Delay before repeat (ms)
} as const;
```

### Theme Customization

Modify CSS variables in `app/globals.css` for custom themes.

## 🎨 Supported Characters

The converter supports the following character sets:

- **Latin Alphabet**: A-Z, 0-9, common punctuation
- **Extended Latin**: Accented characters (Á, É, Ñ, Ç, etc.)
- **Greek**: Α-Ω (Alpha to Omega)
- **Cyrillic**: А-Я (Russian alphabet)
- **Japanese**: Katakana (ア-ン) using Wabun code
- **Arabic**: Standard Arabic alphabet

See `morse-code-data.ts` for the complete character mapping.

## 🧪 Development

### Run Linting

```bash
npm run lint
```

### Type Checking

TypeScript is configured with strict mode. The project uses:

- Path aliases: `@/*` maps to project root
- ES2017 target
- ESNext modules

## 📝 Code Quality Features

- **React 19 Features**: Uses latest React hooks and patterns
- **TypeScript Strict Mode**: Full type safety
- **Performance Optimizations**:
  - React.memo for component memoization
  - useCallback for function memoization
  - useMemo for computed values
  - Debounced input handling
  - Optimized canvas rendering
  - AbortController for playback cancellation
- **Accessibility**: ARIA labels for sliders, selects, icon buttons, and headers; spoken slider and dot/dash labels; `aria-pressed` and `aria-expanded` states; keyboard focus rings; mobile settings sheet as a modal dialog with focus trap, Escape close, and focus return; WCAG AA contrast for muted text, flash rings, and result colors
- **Error Handling**: Clear messages for denied microphone access, oversized or invalid uploads, and audio decode errors; Escape stops playback without clearing input; Reset can be undone; graceful degradation and error boundaries

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

### Development Guidelines

- Follow the existing code style
- Add TypeScript types for all new code
- Test thoroughly before submitting
- Update documentation as needed

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

## 🙏 Acknowledgments

- International Morse Code standard (ITU-R M.1677-1)
- [shadcn/ui](https://ui.shadcn.com/) for the component system
- [Radix UI](https://www.radix-ui.com/) for accessible primitives
- [Vercel](https://vercel.com/) for Next.js and hosting platform

## 📧 Contact

For questions, suggestions, or issues, please open an issue on GitHub.

---

**Built with ❤️ using Next.js and modern web technologies** 🚀
