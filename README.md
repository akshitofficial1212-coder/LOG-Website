# LOG: Your Child's Book

A private, hands-free child journal guided by **Jaya**, built around a developmental **Milestone Quest Map (Acts I–V)**, a **Baby Teeth Tracker (#1–#20)**, and a tactile **Yearly Passport** keepsake stored strictly on the user's device.

## Features

- **1-Click Sample Book (`Raju, 10m`)**: Try the full experience immediately from the Splash or Family Setup screen with 7 seeded memories (including a playable voice lullaby chime), Acts I–II unlocked, and 4 teeth logged.
- **Hands-Free Voice Companion (`Jaya`)**: Global wake listening (`"Hey Jaya"` / `"ज्या"`), live microphone level meter, continuous multi-turn dialogue, same-day persisted chat history, and strict format separation between text notes and saved voice memories.
- **Multilingual Indian Language Support**: Supports 11 Indian languages with dynamic `Noto Sans` script loading and regional voice/text pipelines.
- **Gentle Milestone Age Tips**: Non-blocking developmental window checks (CDC/AAP/ADA) phrased warmly for parents — save as **Early Bloomer** or **Family Note** anytime.
- **Appearance Modes**: Automatically follows IST time of day (`Day`, `Night`, `Starry`) or lets you pick any theme manually inside Family Setup.
- **Tactile Yearly Passport**: 3D page-turning passport booklet on a cutting-mat desk with flip spreads and stamped milestones.
- **Local-First Privacy**: All entries, voice clips, photos (up to 3 per memory), and chat sessions stay in IndexedDB and `localStorage` on the user's device. Export your summary as JSON or erase local data anytime.

## Architecture

```
Browser (React 19 + Vite + IndexedDB / localStorage)
  │
  ├── SplashScreen / Family Setup (Theme Override + Sample Book Seeder)
  ├── QuestMapScreen (Acts I–V S-Curve + Baby Teeth Tracker #1–#20)
  ├── CaptureScreen (Global useJayaVoiceEngine + Live Mic Meter + Chat History)
  └── PassportScreen (3D Flip Keepsake Booklet)
         │
         ▼ (Server-side proxy — SARVAM_API_KEY never exposed to browser)
Express Backend (server.ts, 15s upstream timeout)
  ├── POST /api/sarvam/speech-to-text    → saaras:v4
  ├── POST /api/sarvam/chat/completions  → sarvam-105b (tool calling)
  └── POST /api/sarvam/text-to-speech    → bulbul:v3 (WAV, 24kHz)
```

## Run Locally

**Prerequisites:** Node.js 20+

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (copy `.env.example` to `.env`):
   ```bash
   SARVAM_API_KEY=your_sarvam_api_key
   APP_URL=http://localhost:3000
   ```
   *(If `SARVAM_API_KEY` is unset, Jaya gracefully falls back to local dialogue parsing and browser Web Speech APIs so the app remains demoable offline.)*
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Build and run for production:
   ```bash
   npm run build
   npm start
   ```
