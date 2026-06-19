# UGC Video Generator — Design Spec

## Overview
A Next.js web app with a chat interface where users submit product URLs/descriptions, and the app automatically assembles a 5-10 second UGC-style promotional video (background + text + audio + GIF) using free APIs.

## Tech Stack
- Next.js (App Router) with TypeScript
- Tailwind CSS + Shadcn/ui
- Prisma + PostgreSQL (Neon free tier)
- NextAuth.js (GitHub/Google OAuth)
- fluent-ffmpeg (server-side video assembly)
- Gemini Free API (AI analysis)

## Architecture

Monolithic Next.js app. Video generation runs in an API route using fluent-ffmpeg. Assets are fetched from free stock APIs, composited server-side, saved to `/public/generated/`, and the URL returned in the chat.

```
User Chat Input → /api/generate-video → Gemini analyzes product → Fetch assets from Pexels/GIPHY/Pixabay → FFmpeg composites → MP4 saved → URL returned
```

## Data Model

### User
| Field | Type |
|-------|------|
| id | String (UUID) |
| name | String? |
| email | String? (unique) |
| image | String? |
| createdAt | DateTime |

### ChatSession
| Field | Type |
|-------|------|
| id | String (UUID) |
| userId | String (FK → User) |
| createdAt | DateTime |

### Message
| Field | Type |
|-------|------|
| id | String (UUID) |
| sessionId | String (FK → ChatSession) |
| role | Enum (user / assistant) |
| content | String |
| videoUrl | String? |
| createdAt | DateTime |

### GeneratedVideo
| Field | Type |
|-------|------|
| id | String (UUID) |
| messageId | String (FK → Message) |
| status | Enum (pending / processing / done / failed) |
| filePath | String? |
| duration | Int? (seconds) |
| error | String? |
| createdAt | DateTime |

## Frontend Components

- **ChatLayout** — sidebar (session list) + main chat panel
- **ChatSidebar** — list of user's chat sessions, "New Chat" button
- **ChatInput** — text input with send button
- **ChatMessage** — user or assistant message bubble, renders `<video>` for video messages
- **VideoProgress** — animated step indicator during video generation
- **SignInButton / UserMenu** — auth UI via NextAuth.js

## Video Generation Pipeline

### Step 1: AI Analysis (Gemini Free)
- Input: user's product description and/or scraped URL content
- Gemini extracts: product name, category, target vibe (funny/inspirational/trendy), key selling points
- Output: structured JSON with search keywords for assets

### Step 2: Asset Fetching (parallel)
- **Background video:** Pexels API — search by category/vibe keywords, pick first 5-10s video
- **GIF overlay:** GIPHY API — search by trending + product keywords, pick 1-2 relevant GIFs
- **Background music:** Pixabay Music API — search by mood/category, pick short track

### Step 3: FFmpeg Compositing
- Inputs: background video, GIF overlay, music track, text config
- Steps:
  1. Scale/crop background to 1080×1920 (vertical/TikTok format)
  2. Overlay GIF (bottom-right or center with transparency)
  3. Add text overlay using drawtext filter (bold sans-serif, animated entrance)
  4. Add background music (fade in/out, volume duck during text sections)
  5. Output: 5-10 second MP4 at 30fps
- Output path: `/public/generated/{uuid}.mp4`
- Serve URL: `/generated/{uuid}.mp4`

## Free APIs & Signup

| API | Purpose | Free Tier | Signup |
|-----|---------|-----------|--------|
| Gemini | Product analysis | 60 req/min free | aistudio.google.com → Get API Key |
| Pexels | Background videos | 200 req/hr, 20k/mo | pexels.com/api |
| GIPHY | Trending GIFs | 100 req/hr | developers.giphy.com |
| Pixabay | Background music | 100 req/hr | pixabay.com/api/docs |
| Neon | PostgreSQL hosting | 500MB free | neon.tech |

## Environment Variables

```
GEMINI_API_KEY=
PEXELS_API_KEY=
GIPHY_API_KEY=
PIXABAY_API_KEY=
DATABASE_URL=
NEXTAUTH_SECRET=
NEXTAUTH_URL=http://localhost:3000
```

## Project Structure

```
chat-with-video/
├── prisma/
│   └── schema.prisma
├── public/
│   └── generated/       # Output videos
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/    # NextAuth handlers
│   │   │   ├── chat/    # Chat CRUD
│   │   │   └── generate-video/  # Video gen endpoint
│   │   ├── chat/        # Chat page
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── ui/          # Shadcn components
│   │   ├── ChatLayout.tsx
│   │   ├── ChatSidebar.tsx
│   │   ├── ChatInput.tsx
│   │   ├── ChatMessage.tsx
│   │   └── VideoProgress.tsx
│   ├── lib/
│   │   ├── prisma.ts
│   │   ├── gemini.ts
│   │   ├── pexels.ts
│   │   ├── giphy.ts
│   │   ├── pixabay.ts
│   │   ├── video-builder.ts  # FFmpeg pipeline
│   │   └── auth.ts
│   └── types/
│       └── index.ts
├── .env
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

## Error Handling
- Per-asset fallback: if Pexels fails, use a solid color background; if GIPHY fails, skip GIF
- Gemini timeout/error: return a friendly error message in chat suggesting user try again
- FFmpeg failure: mark video as failed, show error in chat with retry option
- Rate limit detection: check API response headers, queue if needed

## Sequence Flow (User Journey)
1. User signs in (NextAuth)
2. User clicks "New Chat" → creates ChatSession
3. User types product URL/description → creates Message (role: user)
4. POST /api/generate-video with messageId
5. API route:
   a. Sets GeneratedVideo status → "processing"
   b. Calls Gemini to analyze product → get keywords/vibe
   c. Fetches background from Pexels (parallel)
   d. Fetches GIFs from GIPHY (parallel)
   e. Fetches audio from Pixabay (parallel)
   f. Runs FFmpeg to composite all layers
   g. Saves MP4 to /public/generated/
   h. Updates GeneratedVideo → "done" with filePath
   i. Creates assistant Message with videoUrl
6. Frontend awaits API response → shows video in chat
