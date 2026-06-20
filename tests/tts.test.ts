import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import path from 'path'
import fs from 'fs'
import { generateNarration } from '@/lib/tts'

const OUTPUT_DIR = path.join(__dirname, '..', 'tmp', 'test-audio')

beforeAll(() => {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true })
})

afterAll(() => {
  fs.rmSync(OUTPUT_DIR, { recursive: true, force: true })
})

describe('generateNarration', () => {
  it('should generate narration audio for valid text', async () => {
    const outputPath = path.join(OUTPUT_DIR, 'test_valid.mp3')
    const result = await generateNarration('Eat Smart Live Better with Cal AI', outputPath)
    expect(result).not.toBeNull()
    expect(result!.duration).toBeGreaterThan(0)
    expect(fs.existsSync(outputPath)).toBe(true)
  })

  it('should generate valid MP3 audio file', async () => {
    const outputPath = path.join(OUTPUT_DIR, 'test_format.mp3')
    await generateNarration('Track your daily calorie intake', outputPath)
    const buffer = fs.readFileSync(outputPath)
    expect(buffer.length).toBeGreaterThan(1000)
    expect(buffer[0] === 0xFF || buffer.toString('utf8', 0, 3) === 'ID3').toBe(true)
  })

  it('should return null for empty text', async () => {
    const outputPath = path.join(OUTPUT_DIR, 'test_empty.mp3')
    const result = await generateNarration('', outputPath)
    expect(result).toBeNull()
    expect(fs.existsSync(outputPath)).toBe(false)
  })

  it('should handle long text gracefully', async () => {
    const outputPath = path.join(OUTPUT_DIR, 'test_long.mp3')
    const longText = 'Cal AI helps users track and manage their daily calorie intake for a healthier lifestyle. Eat Smart Live Better with Cal AI. Start your journey today.'
    const result = await generateNarration(longText, outputPath)
    expect(result).not.toBeNull()
    expect(result!.duration).toBeGreaterThan(2)
    expect(fs.existsSync(outputPath)).toBe(true)
  })

  it('should generate audio with reasonable file size', async () => {
    const outputPath = path.join(OUTPUT_DIR, 'test_size.mp3')
    await generateNarration('Cal AI calorie tracker and nutrition manager', outputPath)
    const stats = fs.statSync(outputPath)
    expect(stats.size).toBeGreaterThan(5000)
    expect(stats.size).toBeLessThan(100000)
  })
})
