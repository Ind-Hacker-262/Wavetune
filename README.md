# WaveTune

WaveTune is a personal iOS-first mobile music streaming application built with **React Native**, **Expo (SDK 58)**, **Expo Router**, **Expo Audio**, and **TypeScript (strict mode)**, designed for development on **Windows**.

## Features & Architecture

- **Music Provider Abstraction (`src/providers/`)**:
  - `MusicProvider` interface decouples UI and player logic from streaming backends so additional licensed providers can be added cleanly.
  - `AudiusProvider` queries the **Audius REST API v1** (`https://api.audius.co/v1`) for trending tracks, genre filtering, featured playlists, search (tracks, artists, albums/playlists), artist catalogs, and recommendations.
  - Strictly distinguishes search/metadata items from playable streams (`isPlayable` checks `is_delete`, `is_streamable`, and `stream_conditions`). Restricted or gated tracks are labeled **Restricted** and never faked.
- **Audio Engine & Lock Screen (`src/player/`)**:
  - Central `PlayerContext` built on `expo-audio` `AudioPlaylist` (`createAudioPlaylist`) and `setAudioModeAsync`.
  - Supports play, pause, next, previous (>3s restarts current track), scrubbing seek, app gain volume, shuffle, repeat (`off`, `all`, `one`), retryable playback errors, and iOS lock-screen metadata + remote transport controls.
- **Discovery & Navigation (`src/app/`)**:
  - Bottom tabs: **Home**, **Search**, and **Library**, with a persistent **MiniPlayer** floating above the tab bar and a modal **Now Playing** screen (`/player`).
  - Tap any featured playlist, search album, or artist to browse and stream via `/discover-detail`.
- **Library & Optional Cloud Sync (`src/database/`, `src/services/`)**:
  - Local-first persistence via `AsyncStorage`: playlists (create, rename, delete, reorder tracks, add/remove tracks), liked songs, listening history, and preferences.
  - Optional cloud sync via **Supabase** (`@supabase/supabase-js`) using public anon credentials only (never put a Supabase `service_role` key in the mobile app).
- **Lyrics (`src/services/lyricsService.ts`, `src/components/LyricsView.tsx`)**:
  - Fetches lyrics from **LRCLIB** (`https://lrclib.net`) with descriptive `User-Agent` / `Lrclib-Client` headers, falling back from `/api/get` to `/api/search` and from synced LRC timestamps to plain lyrics. Tap any synced line to seek.
- **Settings & Equalizer Capability (`src/app/settings.tsx`)**:
  - Theme accent (`Violet` / `Indigo`), compact track rows, lock-screen skip interval (`10s / 15s / 30s`), startup volume, and app metadata.
  - **Honest Equalizer Status:** `expo-audio` (`AudioPlaylist`) wraps `AVQueuePlayer` and does not expose `AVAudioEngine` / `AVAudioUnitEQ` frequency gain bands. Rather than displaying fake sliders, WaveTune documents the exact native development-build upgrade path (custom Swift Expo Module with `AVAudioEngine` + `AVAudioUnitEQ`, or `react-native-audio-api`).

## Folder Structure

```text
src/
├── app/
│   ├── _layout.tsx            # Root Stack + Theme + Preferences/Player/Library providers
│   ├── (tabs)/
│   │   ├── _layout.tsx        # Bottom tabs (Home, Search, Library) + MiniPlayer
│   │   ├── index.tsx          # Home discovery feed
│   │   ├── search.tsx         # Debounced search (tracks, artists, albums)
│   │   └── library.tsx        # Playlists, Liked Songs, History & Cloud Sync
│   ├── discover-detail.tsx    # Playlist / Album / Artist detail screen
│   ├── playlist/[id].tsx      # User playlist CRUD & track reorder screen
│   ├── player.tsx             # Full-screen Now Playing modal + Queue + Lyrics
│   └── settings.tsx           # Preferences, EQ capability note & app info
├── components/                # ArtworkImage, LyricsView, MiniPlayer, PlaylistModal, SeekBar, StateViews, TrackActions, TrackRow, WaveTuneBrand
├── database/                  # LibraryContext, libraryLogic, PreferencesContext
├── player/                    # PlayerContext, queueLogic
├── providers/                 # MusicProvider, AudiusProvider
├── services/                  # lyricsService, storageService, supabaseService
├── theme/                     # WaveTheme design tokens
├── types/                     # Domain TypeScript types
└── utils/                     # formatDuration, parseLrcLyrics, findActiveLyricIndex, buildShuffledQueue, reorderList
supabase/
└── schema.sql                 # Optional Supabase table + RLS template
tests/                         # Unit tests executed via tsx --test
```

## Windows Setup (PowerShell)

### Prerequisites
- **Node.js** 20+ (verified on v24.12.0) and **npm**
- **Git**
- **Expo Go** installed on your iPhone (for quick UI/JS testing)
- Free **Expo account** (only needed when compiling a cloud iOS development build via EAS)

### 1. Install Dependencies
```powershell
cd C:\Users\Darshan\Desktop\CHS_MUSIC
npm install
```

### 2. Environment Configuration (Optional)
WaveTune works out-of-the-box with `₹0` cost and no required API keys (Audius read endpoints use `app_name=WaveTune`, LRCLIB requires no key, and library data saves locally in `AsyncStorage`).

To optionally add an Audius API key or Supabase cloud sync:
```powershell
Copy-Item .env.example .env
```
Edit `.env`:
- `EXPO_PUBLIC_AUDIUS_APP_NAME=WaveTune`
- `EXPO_PUBLIC_AUDIUS_API_KEY=` *(optional, from Audius Developer Portal for higher rate limits)*
- `EXPO_PUBLIC_YOUTUBE_API_KEY=` *(optional free Google Cloud YouTube Data API v3 key — enables full-length official songs via the compliant in-app YouTube IFrame Player in foreground mode)*
- `EXPO_PUBLIC_SUPABASE_URL=` *(optional, from your free Supabase project)*
- `EXPO_PUBLIC_SUPABASE_ANON_KEY=` *(optional public anon key only — never use `service_role`)*

If using Supabase, run [supabase/schema.sql](supabase/schema.sql) in the Supabase SQL Editor. For any multi-user deployment, enable Supabase Auth and update the RLS policy to scope rows by `auth.uid()`.

### 3. Run in Development (Windows -> iPhone)
```powershell
npx expo start
```
Scan the QR code with your iPhone Camera to open in **Expo Go** (ensure your Windows PC and iPhone are on the same Wi-Fi network, or run `npx expo start --tunnel` if your router blocks LAN discovery).

### 4. Typecheck, Lint & Unit Tests
```powershell
npm run typecheck
npm run lint
npm test
```

## Building for iOS from Windows (Expo Go vs EAS Development Build)

Native iOS binaries cannot be compiled locally on Windows because Apple's Xcode toolchain requires macOS.

- **Expo Go** can preview UI, search, playlists, lyrics, and foreground audio streaming immediately over Wi-Fi.
- **EAS Development Build** is **required** to test full native iOS `UIBackgroundModes: ["audio"]` background playback and lock-screen `MPRemoteCommandCenter` controls reliably on a physical iPhone, because those rely on native `Info.plist` entries configured by the `expo-audio` config plugin in `app.json`.

To compile an iOS Development Build in the cloud from Windows PowerShell using [eas.json](eas.json):
```powershell
npx eas-cli@latest login
npx eas-cli@latest build --platform ios --profile development
```
Install the resulting development build on your iPhone (requires an Apple Developer account for device provisioning, or use EAS Simulator builds if testing on a Mac), then connect to your Windows dev server:
```powershell
npx expo start --dev-client
```

## Licensing & Terms Notice
- **Audius:** Discovery and streaming are provided via Audius's public REST API subject to Audius API Terms and each creator's Open Music License / stream permissions. WaveTune never scrapes third-party services or bypasses DRM/stream gates.
- **LRCLIB:** Lyrics are fetched from `lrclib.net` subject to LRCLIB API usage terms and rate limits.
