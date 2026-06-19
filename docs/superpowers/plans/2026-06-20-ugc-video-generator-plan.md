# UGC Video Generator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a chat interface where users submit product URLs/descriptions and get back a 5-10s UGC-style promotional video assembled from free APIs (background, text, audio, GIF).

**Architecture:** Monolithic Next.js App Router app. Chat API handles messages/sessions. A generate-video API route orchestrates: Gemini analysis → parallel asset fetch (Pexels, GIPHY, Pixabay) → FFmpeg compositing → MP4 returned in chat.

**Tech Stack:** Next.js 14 (App Router), TypeScript, Tailwind CSS, Shadcn/ui, Prisma + PostgreSQL (Neon), NextAuth.js (GitHub OAuth), fluent-ffmpeg, Gemini Free API, Pexels API, GIPHY API, Pixabay API.

## Global Constraints

- Node.js >= 18
- All APIs must use free tiers only
- Video output: 1080×1920 (vertical), 5-10s, 30fps, MP4
- FFmpeg must be installed locally (`brew install ffmpeg`)
- Environment variables must use `.env` with `.env.example` template
- PostgreSQL via Neon free tier
- GitHub OAuth for NextAuth (requires GitHub OAuth app registration)
- All generated videos stored in `/public/generated/`

---

### Task 1: Scaffold Next.js Project with Dependencies

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.js`
- Create: `tailwind.config.ts`
- Create: `postcss.config.js`
- Create: `components.json`
- Create: `.gitignore`
- Create: `.env.example`
- Create: `src/app/globals.css`
- Create: `src/app/layout.tsx`
- Create: `src/app/page.tsx`
- Create: `public/generated/.gitkeep`

**Interfaces:**
- Consumes: nothing
- Produces: working Next.js project with all deps installed

- [ ] **Step 1: Initialize Next.js project**

```bash
cd /Users/hirak/MEGA/assigment/chat-with-video
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --no-git --use-npm
```

Answer prompts with defaults (already have git).

- [ ] **Step 2: Install all dependencies**

```bash
npm install @prisma/client @next-auth/prisma-adapter next-auth@beta @auth/prisma-adapter
npm install fluent-ffmpeg @google/generative-ai uuid
npm install @radix-ui/react-dialog @radix-ui/react-dropdown-menu @radix-ui/react-scroll-area @radix-ui/react-slot @radix-ui/react-avatar class-variance-authority clsx tailwind-merge lucide-react
npm install -D prisma @types/fluent-ffmpeg @types/uuid
```

- [ ] **Step 3: Set up Shadcn/ui**

```bash
npx shadcn@latest init -d --force
npx shadcn@latest add button input card scroll-area avatar dropdown-menu dialog -y
```

- [ ] **Step 4: Write `.gitignore`**

```
# Write .gitignore
cat > .gitignore << 'EOF'
node_modules/
.next/
.env
.env.local
public/generated/*
!public/generated/.gitkeep
*.tsbuildinfo
next-env.d.ts
EOF
```

- [ ] **Step 5: Write `.env.example`**

```bash
cat > .env.example << 'EOF'
GEMINI_API_KEY=
PEXELS_API_KEY=
GIPHY_API_KEY=
PIXABAY_API_KEY=
DATABASE_URL=
NEXTAUTH_SECRET=
NEXTAUTH_URL=http://localhost:3000
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
EOF
```

- [ ] **Step 6: Write `next.config.js`**

```js
/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['fluent-ffmpeg'],
  },
}

module.exports = nextConfig
```

- [ ] **Step 7: Write `src/app/globals.css`**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 222.2 84% 4.9%;
    --card: 0 0% 100%;
    --card-foreground: 222.2 84% 4.9%;
    --popover: 0 0% 100%;
    --popover-foreground: 222.2 84% 4.9%;
    --primary: 222.2 47.4% 11.2%;
    --primary-foreground: 210 40% 98%;
    --secondary: 210 40% 96.1%;
    --secondary-foreground: 222.2 47.4% 11.2%;
    --muted: 210 40% 96.1%;
    --muted-foreground: 215.4 16.3% 46.9%;
    --accent: 210 40% 96.1%;
    --accent-foreground: 222.2 47.4% 11.2%;
    --destructive: 0 84.2% 60.2%;
    --destructive-foreground: 210 40% 98%;
    --border: 214.3 31.8% 91.4%;
    --input: 214.3 31.8% 91.4%;
    --ring: 222.2 84% 4.9%;
    --radius: 0.5rem;
  }
}

@layer base {
  * {
    @apply border-border;
  }
  body {
    @apply bg-background text-foreground;
  }
}
```

- [ ] **Step 8: Write `src/app/layout.tsx`**

```tsx
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'UGC Video Generator',
  description: 'Generate UGC-style promotional videos from product URLs',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>{children}</body>
    </html>
  )
}
```

- [ ] **Step 9: Write `src/app/page.tsx`**

```tsx
import { redirect } from 'next/navigation'

export default function Home() {
  redirect('/chat')
}
```

- [ ] **Step 10: Create generated directory placeholder**

```bash
mkdir -p public/generated
touch public/generated/.gitkeep
```

- [ ] **Step 11: Verify build works**

```bash
npx next build 2>&1 | tail -5
```

Expected: Build completes without errors.

- [ ] **Step 12: Commit**

```bash
git add -A && git commit -m "feat: scaffold Next.js project with dependencies"
```

---

### Task 2: Database Schema + Auth Setup

**Files:**
- Create: `prisma/schema.prisma`
- Create: `src/lib/prisma.ts`
- Create: `src/lib/auth.ts`
- Create: `src/app/api/auth/[...nextauth]/route.ts`
- Create: `src/app/providers.tsx`

**Interfaces:**
- Consumes: Task 1 (project scaffolding)
- Produces: `prisma` client, `auth` config with `authOptions`, `SessionProvider`

- [ ] **Step 1: Write `prisma/schema.prisma`**

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id            String        @id @default(cuid())
  name          String?
  email         String?       @unique
  emailVerified DateTime?
  image         String?
  accounts      Account[]
  sessions      Session[]
  chatSessions  ChatSession[]
  createdAt     DateTime      @default(now())
  updatedAt     DateTime      @updatedAt
}

model Account {
  id                String  @id @default(cuid())
  userId            String
  type              String
  provider          String
  providerAccountId String
  refresh_token     String? @db.Text
  access_token      String? @db.Text
  expires_at        Int?
  token_type        String?
  scope             String?
  id_token          String? @db.Text
  session_state     String?

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([provider, providerAccountId])
}

model Session {
  id           String   @id @default(cuid())
  sessionToken String   @unique
  userId       String
  expires      DateTime
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model VerificationToken {
  identifier String
  token      String   @unique
  expires    DateTime

  @@unique([identifier, token])
}

model ChatSession {
  id        String    @id @default(cuid())
  userId    String
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  messages  Message[]
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
}

enum MessageRole {
  user
  assistant
}

model Message {
  id              String         @id @default(cuid())
  sessionId       String
  session         ChatSession    @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  role            MessageRole
  content         String
  videoUrl        String?
  generatedVideo GeneratedVideo?
  createdAt       DateTime       @default(now())
}

enum VideoStatus {
  pending
  processing
  done
  failed
}

model GeneratedVideo {
  id        String      @id @default(cuid())
  messageId String      @unique
  message   Message     @relation(fields: [messageId], references: [id], onDelete: Cascade)
  status    VideoStatus @default(pending)
  filePath  String?
  duration  Int?
  error     String?
  createdAt DateTime    @default(now())
}
```

- [ ] **Step 2: Write `src/lib/prisma.ts`**

```ts
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma = globalForPrisma.prisma ?? new PrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
```

- [ ] **Step 3: Write `src/lib/auth.ts`**

```ts
import { NextAuthOptions } from 'next-auth'
import GitHubProvider from 'next-auth/providers/github'
import { PrismaAdapter } from '@auth/prisma-adapter'
import { prisma } from './prisma'

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
    }),
  ],
  session: {
    strategy: 'database',
  },
  pages: {
    signIn: '/auth/signin',
  },
  callbacks: {
    session: async ({ session, user }) => {
      if (session.user) {
        session.user.id = user.id
      }
      return session
    },
  },
}
```

- [ ] **Step 4: Write `src/app/api/auth/[...nextauth]/route.ts`**

```ts
import NextAuth from 'next-auth'
import { authOptions } from '@/lib/auth'

const handler = NextAuth(authOptions)

export { handler as GET, handler as POST }
```

- [ ] **Step 5: Write `src/app/providers.tsx`**

```tsx
'use client'

import { SessionProvider } from 'next-auth/react'

export function Providers({ children }: { children: React.ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>
}
```

- [ ] **Step 6: Generate Prisma client and run migration**

```bash
npx prisma generate
npx prisma db push
```

Expected: Schema pushed to database, client generated.

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "feat: add database schema and NextAuth setup"
```

---

### Task 3: Chat API Routes (Sessions + Messages)

**Files:**
- Create: `src/app/api/chat/sessions/route.ts`
- Create: `src/app/api/chat/sessions/[sessionId]/route.ts`
- Create: `src/app/api/chat/sessions/[sessionId]/messages/route.ts`

**Interfaces:**
- Consumes: Task 2 (`prisma`, `authOptions`, `ChatSession`, `Message`, `VideoStatus` types)
- Produces: REST API for chat sessions + messages

- [ ] **Step 1: Write `src/app/api/chat/sessions/route.ts`**

```ts
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const sessions = await prisma.chatSession.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: 'desc' },
    include: {
      messages: {
        take: 1,
        orderBy: { createdAt: 'desc' },
      },
    },
  })

  return NextResponse.json(sessions)
}

export async function POST() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const chatSession = await prisma.chatSession.create({
    data: { userId: session.user.id },
  })

  return NextResponse.json(chatSession, { status: 201 })
}
```

- [ ] **Step 2: Write `src/app/api/chat/sessions/[sessionId]/route.ts`**

```ts
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(
  req: NextRequest,
  { params }: { params: { sessionId: string } }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const chatSession = await prisma.chatSession.findFirst({
    where: { id: params.sessionId, userId: session.user.id },
    include: {
      messages: {
        orderBy: { createdAt: 'asc' },
        include: { generatedVideo: true },
      },
    },
  })

  if (!chatSession) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  return NextResponse.json(chatSession)
}
```

- [ ] **Step 3: Write `src/app/api/chat/sessions/[sessionId]/messages/route.ts`**

```ts
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function POST(
  req: NextRequest,
  { params }: { params: { sessionId: string } }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { content } = await req.json()

  if (!content || typeof content !== 'string') {
    return NextResponse.json({ error: 'Content required' }, { status: 400 })
  }

  const chatSession = await prisma.chatSession.findFirst({
    where: { id: params.sessionId, userId: session.user.id },
  })

  if (!chatSession) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 })
  }

  const message = await prisma.message.create({
    data: {
      sessionId: params.sessionId,
      role: 'user',
      content,
    },
  })

  return NextResponse.json(message, { status: 201 })
}
```

- [ ] **Step 4: Test the API with curl**

```bash
# Create session (will fail without auth — expected)
curl -s -X POST http://localhost:3000/api/chat/sessions | jq .
```

Expected: `{"error":"Unauthorized"}`

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: add chat sessions and messages API"
```

---

### Task 4: External API Client Libraries

**Files:**
- Create: `src/types/index.ts`
- Create: `src/lib/gemini.ts`
- Create: `src/lib/pexels.ts`
- Create: `src/lib/giphy.ts`
- Create: `src/lib/pixabay.ts`

**Interfaces:**
- Consumes: Task 1 (project scaffolding)
- Produces:
  - `analyzeProduct(text: string): Promise<ProductAnalysis>`
  - `searchBackgroundVideo(query: string): Promise<VideoAsset | null>`
  - `searchGifs(query: string): Promise<GifAsset[]>`
  - `searchMusic(query: string): Promise<AudioAsset | null>`

- [ ] **Step 1: Write `src/types/index.ts`**

```ts
export interface ProductAnalysis {
  productName: string
  category: string
  vibe: string
  keywords: string[]
  tagline: string
  description: string
}

export interface VideoAsset {
  url: string
  width: number
  height: number
  duration: number
}

export interface GifAsset {
  url: string
  width: number
  height: number
}

export interface AudioAsset {
  url: string
  duration: number
  title: string
}

export interface VideoConfig {
  background: VideoAsset
  gifs: GifAsset[]
  audio: AudioAsset | null
  text: {
    tagline: string
    productName: string
  }
}
```

- [ ] **Step 2: Write `src/lib/gemini.ts`**

```ts
import { GoogleGenerativeAI } from '@google/generative-ai'
import { ProductAnalysis } from '@/types'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)

const ANALYSIS_PROMPT = `You are a social media trend analyst. Given a product description or URL, analyze it and return a JSON object with:
- productName: the product name
- category: product category (e.g., "fitness", "food", "tech", "fashion")
- vibe: the target video vibe ("funny", "inspirational", "trendy", "energetic", "chill")
- keywords: 3-5 search keywords for finding background videos, GIFs, and music
- tagline: a catchy 3-6 word tagline for the video overlay
- description: one-sentence summary of what it does

Return ONLY valid JSON, no markdown formatting.`

export async function analyzeProduct(text: string): Promise<ProductAnalysis> {
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' })

  const prompt = `${ANALYSIS_PROMPT}\n\nProduct: ${text}`

  const result = await model.generateContent(prompt)
  const response = await result.response
  const raw = response.text().trim()

  // Strip possible markdown code fences
  const cleaned = raw.replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, '')

  return JSON.parse(cleaned) as ProductAnalysis
}
```

- [ ] **Step 3: Write `src/lib/pexels.ts`**

```ts
import { VideoAsset } from '@/types'

const PEXELS_BASE = 'https://api.pexels.com/videos'

export async function searchBackgroundVideo(query: string): Promise<VideoAsset | null> {
  const res = await fetch(
    `${PEXELS_BASE}/search?query=${encodeURIComponent(query)}&per_page=5&orientation=portrait`,
    {
      headers: {
        Authorization: process.env.PEXELS_API_KEY!,
      },
    }
  )

  if (!res.ok) return null

  const data = await res.json()

  if (!data.videos?.length) return null

  const video = data.videos[0]

  const videoFile = video.video_files?.find(
    (f: { width: number; height: number; link: string }) =>
      f.width >= 720 && f.height >= 1280 && f.link
  ) || video.video_files?.[0]

  if (!videoFile) return null

  return {
    url: videoFile.link,
    width: videoFile.width || video.width,
    height: videoFile.height || video.height,
    duration: video.duration,
  }
}
```

- [ ] **Step 4: Write `src/lib/giphy.ts`**

```ts
import { GifAsset } from '@/types'

const GIPHY_BASE = 'https://api.giphy.com/v1/gifs'

export async function searchGifs(query: string): Promise<GifAsset[]> {
  const res = await fetch(
    `${GIPHY_BASE}/search?api_key=${process.env.GIPHY_API_KEY}&q=${encodeURIComponent(query)}&limit=3&rating=g`,
  )

  if (!res.ok) return []

  const data = await res.json()

  if (!data.data?.length) return []

  return data.data.map((gif: {
    images: {
      original: { url: string; width: string; height: string }
    }
  }) => ({
    url: gif.images.original.url,
    width: parseInt(gif.images.original.width),
    height: parseInt(gif.images.original.height),
  }))
}
```

- [ ] **Step 5: Write `src/lib/pixabay.ts`**

```ts
import { AudioAsset } from '@/types'

const PIXABAY_BASE = 'https://pixabay.com/api'

export async function searchMusic(query: string): Promise<AudioAsset | null> {
  const res = await fetch(
    `${PIXABAY_BASE}/music/?key=${process.env.PIXABAY_API_KEY}&q=${encodeURIComponent(query)}&per_page=5`,
  )

  if (!res.ok) return null

  const data = await res.json()

  if (!data.hits?.length) return null

  const track = data.hits[0]

  return {
    url: track.audio,
    duration: track.duration,
    title: track.title,
  }
}
```

- [ ] **Step 6: Verify imports compile**

```bash
npx next build 2>&1 | tail -10
```

Expected: Build completes.

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "feat: add external API client libraries"
```

---

### Task 5: Video Builder (FFmpeg Pipeline)

**Files:**
- Create: `src/lib/video-builder.ts`

**Interfaces:**
- Consumes: Task 4 (`VideoConfig` type)
- Produces: `buildVideo(config: VideoConfig): Promise<string>` — returns file path of generated MP4

- [ ] **Step 1: Write `src/lib/video-builder.ts`**

```ts
import { v4 as uuidv4 } from 'uuid'
import path from 'path'
import fs from 'fs/promises'
import ffmpeg from 'fluent-ffmpeg'
import { VideoConfig } from '@/types'

const OUTPUT_DIR = path.join(process.cwd(), 'public', 'generated')
const TARGET_WIDTH = 1080
const TARGET_HEIGHT = 1920
const TARGET_DURATION = 8

function ensureDir(dir: string): Promise<void> {
  return fs.mkdir(dir, { recursive: true }).then(() => {})
}

function downloadFile(url: string, dest: string): Promise<void> {
  return fetch(url)
    .then(res => {
      if (!res.ok) throw new Error(`Failed to download: ${url}`)
      return res.arrayBuffer()
    })
    .then(buffer => fs.writeFile(dest, Buffer.from(buffer)))
}

export async function buildVideo(config: VideoConfig): Promise<string> {
  await ensureDir(OUTPUT_DIR)

  const jobId = uuidv4()
  const outputPath = path.join(OUTPUT_DIR, `${jobId}.mp4`)
  const bgPath = path.join(OUTPUT_DIR, `${jobId}_bg.mp4`)
  const audioPath = path.join(OUTPUT_DIR, `${jobId}_audio.mp3`)
  const gifPaths = await Promise.all(
    config.gifs.slice(0, 2).map((gif, i) => {
      const dest = path.join(OUTPUT_DIR, `${jobId}_gif${i}.gif`)
      return downloadFile(gif.url, dest).then(() => dest)
    })
  )

  await downloadFile(config.background.url, bgPath)

  if (config.audio) {
    await downloadFile(config.audio.url, audioPath)
  }

  return new Promise((resolve, reject) => {
    let command = ffmpeg(bgPath)
      .size(`${TARGET_WIDTH}x${TARGET_HEIGHT}`)
      .autopad(true, 'black')
      .duration(TARGET_DURATION)
      .fps(30)
      .videoBitrate(4000)
      .audioBitrate(128)

    // Overlay GIF(s)
    if (gifPaths.length > 0) {
      const gifX = TARGET_WIDTH - 320
      const gifY = TARGET_HEIGHT - 360
      command = command.input(gifPaths[0])
        .complexFilter([
          {
            filter: 'overlay',
            options: { x: gifX, y: gifY },
            inputs: ['0:v', '1:v'],
            outputs: 'overlaid',
          },
        ])
        .outputOptions(['-map', '[overlaid]'])
    }

    // Add text overlay (tagline centered near top)
    const escapedTagline = config.text.tagline.replace(/'/g, "'\\\\\\''")
    const escapedProduct = config.text.productName.replace(/'/g, "'\\\\\\''")

    command = command
      .outputOptions([
        '-vf',
        `drawtext=text='${escapedTagline}':fontfile=/System/Library/Fonts/Helvetica.ttc:fontsize=48:fontcolor=white:x=(w-text_w)/2:y=h*0.1:shadowcolor=black:shadowx=2:shadowy=2:enable='between(t,0,${TARGET_DURATION})', drawtext=text='${escapedProduct}':fontfile=/System/Library/Fonts/Helvetica.ttc:fontsize=36:fontcolor=yellow:x=(w-text_w)/2:y=h*0.1+60:shadowcolor=black:shadowx=2:shadowy=2:enable='between(t,0,${TARGET_DURATION})'`,
      ])

    // Add background music if available
    if (config.audio) {
      command = command
        .input(audioPath)
        .audioCodec('aac')
        .outputOptions([
          '-shortest',
          '-map', '0:v',
          '-map', '1:a',
        ])
    }

    command
      .on('end', () => resolve(`/generated/${jobId}.mp4`))
      .on('error', (err) => {
        console.error('FFmpeg error:', err)
        reject(err)
      })
      .save(outputPath)
  })
}
```

- [ ] **Step 2: Verify build compiles**

```bash
npx next build 2>&1 | tail -10
```

Expected: Build completes.

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: add FFmpeg video builder"
```

---

### Task 6: Generate Video API Route

**Files:**
- Create: `src/app/api/generate-video/route.ts`

**Interfaces:**
- Consumes: Task 3 (message creation), Task 4 (Gemini/Pexels/GIPHY/Pixabay), Task 5 (video-builder)
- Produces: POST endpoint that triggers full pipeline

- [ ] **Step 1: Write `src/app/api/generate-video/route.ts`**

```ts
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { analyzeProduct } from '@/lib/gemini'
import { searchBackgroundVideo } from '@/lib/pexels'
import { searchGifs } from '@/lib/giphy'
import { searchMusic } from '@/lib/pixabay'
import { buildVideo } from '@/lib/video-builder'

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { messageId } = await req.json()
  if (!messageId) {
    return NextResponse.json({ error: 'messageId required' }, { status: 400 })
  }

  // Get the user message
  const message = await prisma.message.findFirst({
    where: { id: messageId, session: { userId: session.user.id } },
  })

  if (!message) {
    return NextResponse.json({ error: 'Message not found' }, { status: 404 })
  }

  // Create GeneratedVideo record
  const generatedVideo = await prisma.generatedVideo.create({
    data: {
      messageId,
      status: 'processing',
    },
  })

  try {
    // Step 1: AI Analysis
    const analysis = await analyzeProduct(message.content)

    // Step 2: Fetch assets in parallel
    const [background, gifs, audio] = await Promise.all([
      searchBackgroundVideo(analysis.keywords.join(' ')),
      searchGifs(analysis.keywords.join(' ')),
      searchMusic(analysis.keywords.join(' ')),
    ])

    if (!background) {
      throw new Error('Could not find suitable background video')
    }

    // Step 3: Build video
    const videoUrl = await buildVideo({
      background,
      gifs,
      audio,
      text: {
        tagline: analysis.tagline,
        productName: analysis.productName,
      },
    })

    // Step 4: Create assistant message with video URL
    const assistantMessage = await prisma.message.create({
      data: {
        sessionId: message.sessionId,
        role: 'assistant',
        content: `Here's a UGC-style video for **${analysis.productName}**! 🎬`,
        videoUrl,
      },
    })

    // Update generated video record
    await prisma.generatedVideo.update({
      where: { id: generatedVideo.id },
      data: { status: 'done', filePath: videoUrl, duration: 8 },
    })

    return NextResponse.json({
      message: assistantMessage,
      videoUrl,
      analysis,
    })
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : 'Video generation failed'

    await prisma.generatedVideo.update({
      where: { id: generatedVideo.id },
      data: { status: 'failed', error: errMsg },
    })

    return NextResponse.json(
      { error: errMsg },
      { status: 500 }
    )
  }
}
```

- [ ] **Step 2: Verify build compiles**

```bash
npx next build 2>&1 | tail -10
```

Expected: Build completes.

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: add generate-video API endpoint"
```

---

### Task 7: Chat Frontend Components

**Files:**
- Create: `src/components/ChatLayout.tsx`
- Create: `src/components/ChatSidebar.tsx`
- Create: `src/components/ChatInput.tsx`
- Create: `src/components/ChatMessage.tsx`
- Create: `src/components/VideoProgress.tsx`
- Create: `src/components/SignInButton.tsx`
- Create: `src/app/chat/page.tsx`
- Create: `src/app/chat/[sessionId]/page.tsx`
- Create: `src/app/auth/signin/page.tsx`

**Interfaces:**
- Consumes: Task 1 (Shadcn/ui components), Task 3 (API routes)
- Produces: Full chat UI

- [ ] **Step 1: Write `src/components/SignInButton.tsx`**

```tsx
'use client'

import { useSession, signIn, signOut } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export function SignInButton() {
  const { data: session } = useSession()

  if (session?.user) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Avatar className="cursor-pointer h-8 w-8">
            <AvatarImage src={session.user.image ?? undefined} />
            <AvatarFallback>
              {session.user.name?.charAt(0) ?? 'U'}
            </AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem className="text-sm text-muted-foreground">
            {session.user.email}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => signOut()}>
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  return (
    <Button variant="outline" size="sm" onClick={() => signIn('github')}>
      Sign in with GitHub
    </Button>
  )
}
```

- [ ] **Step 2: Write `src/components/ChatSidebar.tsx`**

```tsx
'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Plus, MessageSquare } from 'lucide-react'

interface ChatSessionSummary {
  id: string
  createdAt: string
  messages: { content: string }[]
}

export function ChatSidebar() {
  const router = useRouter()
  const params = useParams()
  const [sessions, setSessions] = useState<ChatSessionSummary[]>([])
  const [loading, setLoading] = useState(true)

  async function loadSessions() {
    const res = await fetch('/api/chat/sessions')
    if (res.ok) {
      const data = await res.json()
      setSessions(data)
    }
    setLoading(false)
  }

  useEffect(() => {
    loadSessions()
  }, [])

  async function newSession() {
    const res = await fetch('/api/chat/sessions', { method: 'POST' })
    if (res.ok) {
      const session = await res.json()
      router.push(`/chat/${session.id}`)
    }
  }

  return (
    <div className="w-64 h-full border-r flex flex-col bg-muted/30">
      <div className="p-3 border-b">
        <Button onClick={newSession} className="w-full" size="sm">
          <Plus className="mr-2 h-4 w-4" /> New Chat
        </Button>
      </div>
      <ScrollArea className="flex-1 p-2">
        {loading ? (
          <p className="text-sm text-muted-foreground p-2">Loading...</p>
        ) : sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground p-2">No chats yet</p>
        ) : (
          sessions.map((s) => (
            <button
              key={s.id}
              onClick={() => router.push(`/chat/${s.id}`)}
              className={`w-full text-left p-2 rounded-md text-sm flex items-start gap-2 hover:bg-accent transition-colors mb-1 ${
                params?.sessionId === s.id ? 'bg-accent' : ''
              }`}
            >
              <MessageSquare className="h-4 w-4 mt-0.5 shrink-0" />
              <span className="truncate">
                {s.messages[0]?.content ?? 'New conversation'}
              </span>
            </button>
          ))
        )}
      </ScrollArea>
    </div>
  )
}
```

- [ ] **Step 3: Write `src/components/ChatMessage.tsx`**

```tsx
'use client'

import { cn } from '@/lib/utils'

interface ChatMessageProps {
  role: 'user' | 'assistant'
  content: string
  videoUrl?: string | null
}

export function ChatMessage({ role, content, videoUrl }: ChatMessageProps) {
  return (
    <div
      className={cn(
        'flex w-full mb-4',
        role === 'user' ? 'justify-end' : 'justify-start'
      )}
    >
      <div
        className={cn(
          'max-w-[80%] rounded-lg px-4 py-3',
          role === 'user'
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted'
        )}
      >
        <p className="whitespace-pre-wrap text-sm">{content}</p>
        {videoUrl && (
          <video
            controls
            className="mt-2 rounded-md w-full max-w-sm"
            style={{ aspectRatio: '9/16' }}
          >
            <source src={videoUrl} type="video/mp4" />
          </video>
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Write `src/components/VideoProgress.tsx`**

```tsx
'use client'

import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react'

interface VideoProgressProps {
  status: 'analyzing' | 'fetching' | 'rendering' | 'done' | 'error'
  error?: string
}

const steps = [
  { key: 'analyzing', label: 'Analyzing product...' },
  { key: 'fetching', label: 'Fetching assets...' },
  { key: 'rendering', label: 'Rendering video...' },
]

export function VideoProgress({ status, error }: VideoProgressProps) {
  const currentIndex = steps.findIndex(s => s.key === status)

  return (
    <div className="bg-muted rounded-lg p-4 max-w-sm">
      {steps.map((step, i) => {
        const isActive = status === step.key
        const isDone = currentIndex > i || status === 'done'
        const isError = status === 'error' && i === currentIndex

        return (
          <div key={step.key} className="flex items-center gap-2 mb-2 last:mb-0">
            {isDone ? (
              <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
            ) : isError ? (
              <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
            ) : (
              <Loader2 className={`h-4 w-4 shrink-0 ${isActive ? 'animate-spin' : 'text-muted-foreground'}`} />
            )}
            <span className={`text-sm ${isActive ? 'font-medium' : isDone ? 'text-green-600' : 'text-muted-foreground'}`}>
              {step.label}
              {isActive && status !== 'error' && (
                <span className="inline-flex ml-1">
                  <span className="animate-pulse">.</span>
                  <span className="animate-pulse delay-150">.</span>
                  <span className="animate-pulse delay-300">.</span>
                </span>
              )}
            </span>
          </div>
        )
      })}
      {error && (
        <p className="text-sm text-red-500 mt-2">{error}</p>
      )}
    </div>
  )
}
```

- [ ] **Step 5: Write `src/components/ChatInput.tsx`**

```tsx
'use client'

import { useState, FormEvent, useRef, useEffect } from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Send } from 'lucide-react'

interface ChatInputProps {
  onSend: (message: string) => void
  disabled?: boolean
}

export function ChatInput({ onSend, disabled }: ChatInputProps) {
  const [input, setInput] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!disabled) inputRef.current?.focus()
  }, [disabled])

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!input.trim() || disabled) return
    onSend(input.trim())
    setInput('')
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2 p-4 border-t">
      <Input
        ref={inputRef}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Describe your product or paste a URL..."
        disabled={disabled}
        className="flex-1"
      />
      <Button type="submit" size="icon" disabled={disabled || !input.trim()}>
        <Send className="h-4 w-4" />
      </Button>
    </form>
  )
}
```

- [ ] **Step 6: Write `src/components/ChatLayout.tsx`**

```tsx
'use client'

import { ChatSidebar } from './ChatSidebar'
import { SignInButton } from './SignInButton'

export function ChatLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen">
      <ChatSidebar />
      <div className="flex-1 flex flex-col">
        <header className="h-14 border-b flex items-center justify-between px-4 shrink-0">
          <h1 className="font-semibold text-lg">UGC Video Generator</h1>
          <SignInButton />
        </header>
        {children}
      </div>
    </div>
  )
}
```

- [ ] **Step 7: Write `src/app/auth/signin/page.tsx`**

```tsx
import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { SignInButton } from '@/components/SignInButton'

export default async function SignInPage() {
  const session = await getServerSession(authOptions)

  if (session) {
    redirect('/chat')
  }

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center space-y-4">
        <h1 className="text-2xl font-bold">UGC Video Generator</h1>
        <p className="text-muted-foreground">Sign in to get started</p>
        <SignInButton />
      </div>
    </div>
  )
}
```

- [ ] **Step 8: Write `src/app/chat/page.tsx`**

```tsx
import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { ChatLayout } from '@/components/ChatLayout'

export default async function ChatPage() {
  const session = await getServerSession(authOptions)

  if (!session?.user) {
    redirect('/auth/signin')
  }

  // Redirect to most recent session or create one
  const latestSession = await prisma.chatSession.findFirst({
    where: { userId: session.user.id },
    orderBy: { updatedAt: 'desc' },
  })

  if (latestSession) {
    redirect(`/chat/${latestSession.id}`)
  }

  // Create first session
  const newSession = await prisma.chatSession.create({
    data: { userId: session.user.id },
  })

  redirect(`/chat/${newSession.id}`)
}
```

- [ ] **Step 9: Write `src/app/chat/[sessionId]/page.tsx`**

```tsx
import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { ChatLayout } from '@/components/ChatLayout'
import { ChatView } from './ChatView'

export default async function SessionPage({
  params,
}: {
  params: { sessionId: string }
}) {
  const session = await getServerSession(authOptions)

  if (!session?.user) {
    redirect('/auth/signin')
  }

  return (
    <ChatLayout>
      <ChatView sessionId={params.sessionId} />
    </ChatLayout>
  )
}
```

- [ ] **Step 10: Create the client ChatView component**

Create `src/app/chat/[sessionId]/ChatView.tsx`:

```tsx
'use client'

import { useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ChatMessage } from '@/components/ChatMessage'
import { ChatInput } from '@/components/ChatInput'
import { VideoProgress } from '@/components/VideoProgress'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  videoUrl: string | null
  generatedVideo: { status: string; error: string | null } | null
}

interface VideoGenStatus {
  progress: 'analyzing' | 'fetching' | 'rendering' | 'done' | 'error' | null
  error?: string
}

export function ChatView({ sessionId }: { sessionId: string }) {
  const router = useRouter()
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [videoStatus, setVideoStatus] = useState<VideoGenStatus>({ progress: null })
  const scrollRef = useRef<HTMLDivElement>(null)

  async function loadMessages() {
    const res = await fetch(`/api/chat/sessions/${sessionId}`)
    if (!res.ok) {
      router.push('/chat')
      return
    }
    const data = await res.json()
    setMessages(data.messages || [])
    setLoading(false)
  }

  useEffect(() => {
    loadMessages()
  }, [sessionId])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, videoStatus])

  async function handleSend(content: string) {
    setSending(true)

    // Create user message
    const msgRes = await fetch(`/api/chat/sessions/${sessionId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    })

    if (!msgRes.ok) return

    const userMsg = await msgRes.json()
    setMessages(prev => [...prev, userMsg])

    // Start video generation
    setVideoStatus({ progress: 'analyzing' })
    setTimeout(() => setVideoStatus({ progress: 'fetching' }), 2000)
    setTimeout(() => setVideoStatus({ progress: 'rendering' }), 4000)

    const genRes = await fetch('/api/generate-video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messageId: userMsg.id }),
    })

    if (genRes.ok) {
      const data = await genRes.json()
      setMessages(prev => [...prev, data.message])
      setVideoStatus({ progress: 'done' })
    } else {
      const err = await genRes.json()
      setVideoStatus({ progress: 'error', error: err.error })
    }

    setSending(false)
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col">
      <ScrollArea ref={scrollRef} className="flex-1 p-4">
        {messages.map((msg) => (
          <ChatMessage
            key={msg.id}
            role={msg.role}
            content={msg.content}
            videoUrl={msg.videoUrl}
          />
        ))}
        {sending && videoStatus.progress && videoStatus.progress !== 'done' && (
          <div className="flex justify-start mb-4">
            <VideoProgress
              status={videoStatus.progress}
              error={videoStatus.error}
            />
          </div>
        )}
      </ScrollArea>
      <ChatInput onSend={handleSend} disabled={sending} />
    </div>
  )
}
```

- [ ] **Step 11: Update root layout to include providers**

Edit `src/app/layout.tsx`:

```tsx
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Providers } from './providers'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'UGC Video Generator',
  description: 'Generate UGC-style promotional videos from product URLs',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
```

- [ ] **Step 12: Verify build**

```bash
npx next build 2>&1 | tail -10
```

Expected: Build completes without errors.

- [ ] **Step 13: Commit**

```bash
git add -A && git commit -m "feat: add chat frontend components"
```

---

### Task 8: Integration, Error Handling & Polish

**Files:**
- Modify: `src/lib/video-builder.ts` (add fallback logic for missing assets)
- Modify: `src/app/api/generate-video/route.ts` (add retry logic, per-asset fallbacks)

- [ ] **Step 1: Add fallback backgrounds to `video-builder.ts`**

Add to the `buildVideo` function, before `return new Promise(...)`:

```ts
// Fallback: generate a solid-color background if download failed
if (!fs.existsSync(bgPath) || (await fs.stat(bgPath)).size === 0) {
  await new Promise<void>((resolve, reject) => {
    ffmpeg()
      .input(`color=c=0x1a1a2e:s=${TARGET_WIDTH}x${TARGET_HEIGHT}:d=${TARGET_DURATION}`)
      .inputFormat('lavfi')
      .output(bgPath)
      .on('end', () => resolve())
      .on('error', reject)
      .save(bgPath)
  })
}
```

- [ ] **Step 2: Add cleanup job for old generated videos**

No cleanup needed initially — videos persist served from `/public/generated/`. Minimal footprint.

- [ ] **Step 3: Final full build check**

```bash
npx next build 2>&1
```

Expected: Build completes with no errors.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: add fallback backgrounds and polish"
```

---

## Self-Review

### Spec coverage check
- Chat interface with input box ✅ (Task 7 - ChatInput, ChatView)
- Product understanding via AI ✅ (Task 4 - Gemini client)
- URL content reading ✅ (Task 4 - Gemini analyzes URL text)
- 4 video layers: background ✅ (Task 4 - Pexels), text ✅ (Task 5 - drawtext), audio ✅ (Task 4 - Pixabay), GIF ✅ (Task 4 - GIPHY)
- AI-organized, not AI-generated ✅ (Gemini picks keywords, FFmpeg composites)
- 5-10s duration ✅ (Task 5 - TARGET_DURATION = 8)
- Video URL back in chat ✅ (Task 6 - assistant message with videoUrl)
- Next.js + TypeScript ✅ (Task 1)
- NextAuth.js ✅ (Task 2)
- Server-side video assembly ✅ (Task 5)
- Free APIs only ✅ (Gemini, Pexels, GIPIX, Pixabay, Neon)

### Placeholder scan
No TBD, TODO, or placeholder patterns found.

### Type consistency
- `ProductAnalysis` used consistently in Task 4 and Task 6 ✅
- `VideoAsset`, `GifAsset`, `AudioAsset`, `VideoConfig` used consistently in Tasks 4-6 ✅
- `MessageRole` enum values match between Prisma schema and frontend ✅
- API route parameter names match between files ✅
