# LOG — Your Child's Book

A private, voice-guided child journal that stays on your device. Speak a moment out loud to **Jaya**, follow your child's milestones, sub-milestones, and teeth along a storybook path from birth to age 18+, and revisit the year in a keepsake **Yearly Passport**.

## What It Does

- **Hands-Free with Jaya:** Say *"Hey Jaya"* or *"ज्या"* from anywhere in the app to start a note while your hands are busy. Voice commands are transcribed and discarded unless you specifically choose to save an audio clip.
- **11 Indian Languages:** Works across English and 10 Indian languages (`hi-IN`, `bn-IN`, `ta-IN`, `te-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `gu-IN`, `pa-IN`, `od-IN`) with automatic script font loading and regional speech recognition and voice playback.
- **Acts I–X Quest Map & Sub-Milestones:** Tracks major developmental leaps from infancy through age 18+ alongside stepping-stone sub-milestones between each milestone, plus both the `#1–#20` baby teeth arch and the `20 → 32` permanent teeth roadmap.
- **Gentle Age Guidance:** Milestone and tooth checks follow CDC, AAP, NIMH, and ADA windows without blocking you—every child grows at their own pace, so you can always save a moment as an *Early Bloomer* or *Family Note*.
- **IST Day, Night & Starry Themes:** Adapts automatically to Indian Standard Time (IST) as you journal morning, evening, or late at night.
- **Yearly Passport:** A page-flipping year-in-review booklet displaying your saved photos, milestone stamps, age reflections, and voice memories.
- **Private & Local-First:** Notes, photos (up to 3 per memory), voice clips, and daily chats live strictly in your browser's `IndexedDB` and `localStorage`.

## Supported Languages (11)

All 11 languages support speech recognition, voice playback, backend validation, and automatic script font loading:

| # | Language | Native Name | Code |
| - | -------- | ----------- | ---- |
| 1 | English (India) | English (India) | `en-IN` |
| 2 | Hindi | हिन्दी | `hi-IN` |
| 3 | Bengali | বাংলা | `bn-IN` |
| 4 | Tamil | தமிழ் | `ta-IN` |
| 5 | Telugu | తెలుగు | `te-IN` |
| 6 | Kannada | ಕನ್ನಡ | `kn-IN` |
| 7 | Malayalam | മലയാളം | `ml-IN` |
| 8 | Marathi | मराठी | `mr-IN` |
| 9 | Gujarati | ગુજરાતી | `gu-IN` |
| 10 | Punjabi | ਪੰਜਾਬੀ | `pa-IN` |
| 11 | Odia | ଓଡ଼ିଆ | `od-IN` |

## How It's Built

```text
Browser (React 19 + Vite + IndexedDB / localStorage)
  ├── Splash & Family Setup   (Child profile, DOB, caregivers & voice language)
  ├── Quest Map               (Acts I–X milestones, sub-milestones & 20 → 32 teeth)
  ├── Capture                 (Jaya voice companion + live mic meter + daily chat)
  └── Yearly Passport         (Flip-book archive of your year)
         │
         ▼  (API key stays on the server)
Express Server (server.ts, 15s request timeout)
  ├── POST /api/sarvam/speech-to-text    → saaras:v4
  ├── POST /api/sarvam/chat/completions  → sarvam-105b
  └── POST /api/sarvam/text-to-speech    → bulbul:v3 (24kHz WAV)
```

## Run Locally

**Requirements:** Node.js 20+

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your Sarvam API key:
   ```bash
   cp .env.example .env
   ```
   ```env
   SARVAM_API_KEY=your_sarvam_api_key
   APP_URL=http://localhost:3000
   ```
   *No key yet? The app still runs using browser Web Speech APIs and local text parsing.*
3. Start the dev server:
   ```bash
   npm run dev
   ```
4. Build and run for production:
   ```bash
   npm run build
   npm start
   ```
