import express from 'express'
import { createServer } from 'http'

const app = express()
app.use(express.json())

// Load env vars from .env if present
if (process.env.NODE_ENV !== 'production') {
  try {
    const { readFileSync } = await import('fs')
    const env = readFileSync('.env', 'utf8')
    for (const line of env.split('\n')) {
      const [key, ...rest] = line.split('=')
      if (key && rest.length) process.env[key.trim()] = rest.join('=').trim()
    }
  } catch {}
}

const GEMINI_API_KEY = process.env.GEMINI_API_KEY
const PORT = process.env.PORT || 3001

app.post('/api/generate', async (req, res) => {
  const { prompt } = req.body

  if (!prompt) {
    return res.status(400).json({ error: 'prompt is required' })
  }

  if (!GEMINI_API_KEY) {
    return res.status(500).json({ error: 'GEMINI_API_KEY not set' })
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/lyria-3-clip-preview:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseModalities: ['AUDIO'] },
        }),
      }
    )

    if (!response.ok) {
      const err = await response.text()
      console.error('Gemini API error:', err)
      return res.status(502).json({ error: 'Gemini API error', detail: err })
    }

    const data = await response.json()
    const parts = data?.candidates?.[0]?.content?.parts ?? []
    const audioPart = parts.find(p => p.inlineData?.mimeType?.startsWith('audio'))

    if (!audioPart) {
      console.error('No audio in response:', JSON.stringify(data, null, 2))
      return res.status(502).json({ error: 'No audio returned from Gemini' })
    }

    res.json({
      audioBase64: audioPart.inlineData.data,
      mimeType: audioPart.inlineData.mimeType,
    })
  } catch (err) {
    console.error('Server error:', err)
    res.status(500).json({ error: err.message })
  }
})

app.get('/api/health', (_req, res) => res.json({ ok: true }))

createServer(app).listen(PORT, () => {
  console.log(`API server running on http://localhost:${PORT}`)
})
