import express from 'express'
import { createServer } from 'http'
import { readFileSync } from 'fs'
import { randomUUID } from 'crypto'

const app = express()
app.use(express.json({ limit: '25mb' }))

// Load env vars from .env if present
if (process.env.NODE_ENV !== 'production') {
  try {
    const env = readFileSync('.env', 'utf8')
    for (const rawLine of env.split('\n')) {
      const line = rawLine.trim()
      if (!line || line.startsWith('#')) continue
      const eqIndex = line.indexOf('=')
      if (eqIndex === -1) continue
      const key = line.slice(0, eqIndex).trim()
      let val = line.slice(eqIndex + 1).trim()
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1)
      }
      if (key && !process.env[key]) {
        process.env[key] = val
      }
    }
  } catch {
    // .env file is optional
  }
}

const GEMINI_API_KEY =
  process.env.LYRIA_API_KEY ||
  process.env.LYRIA_GEMINI_API_KEY ||
  process.env.GEMINI_API_KEY
const PORT = process.env.PORT || 3001
const LYRIA_MODEL = 'lyria-4'
const INTERACTIONS_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions'
const API_REVISION = '2026-05-20'
const LYRIA_TIMEOUT_MS = 300_000
const JOB_TTL_MS = 10 * 60 * 1000

// In-memory async job store so long Lyria 4 renders never hit browser/proxy HTTP timeouts
const jobs = new Map()

const BLOCK_MESSAGES = {
  prohibited_content: 'This prompt was blocked by Lyria 4 safety filters. Try describing musical style, instruments, and mood without referencing real artists or copyrighted lyrics.',
  recitation: 'Lyria 4 blocked this take to avoid matching existing copyrighted material. Try spinning a fresh combination or tweaking your note.',
  safety: 'This prompt triggered a safety filter. Try adjusting your custom note or spinning a different scene.',
  blocklist: 'This prompt contains a restricted term. Try rephrasing your custom note.',
  content_blocked: 'Audio generation was blocked by content policies. Try adjusting the prompt and generating again.',
}

function parseLyriaError(rawText, statusCode) {
  try {
    const rawParsed = JSON.parse(rawText)
    const parsed = Array.isArray(rawParsed) ? rawParsed[0] : rawParsed
    const errObj = parsed?.error || parsed?.errors?.[0] || parsed
    const code = errObj?.code || errObj?.status || ''
    const message = errObj?.message || rawText

    if (typeof code === 'string' && BLOCK_MESSAGES[code.toLowerCase()]) {
      return {
        status: 400,
        error: BLOCK_MESSAGES[code.toLowerCase()],
        code: code.toLowerCase(),
      }
    }

    if (statusCode === 403 || statusCode === 429) {
      return {
        status: statusCode,
        error: `Lyria 4 API access error (${statusCode}): ${message}. Note that Lyria 4 requires a Gemini API Paid Tier key.`,
        code: String(code),
      }
    }

    return {
      status: statusCode >= 400 && statusCode < 500 ? statusCode : 502,
      error: message || 'Lyria 4 API error',
      code: String(code),
    }
  } catch {
    return {
      status: 502,
      error: rawText || 'Lyria 4 API error',
    }
  }
}

function extractInteractionOutput(data) {
  let audioData = null
  let mimeType = 'audio/mpeg'
  const textParts = []

  // Primary Interactions API structure: steps[] -> model_output -> content[]
  const steps = Array.isArray(data?.steps) ? data.steps : []
  for (const step of steps) {
    if (step?.type && step.type !== 'model_output') continue
    const blocks = Array.isArray(step?.content) ? step.content : []
    for (const block of blocks) {
      if (block?.type === 'audio' && block?.data) {
        audioData = block.data
        mimeType = block.mime_type || block.mimeType || 'audio/mpeg'
      } else if (block?.type === 'text' && block?.text) {
        textParts.push(block.text)
      }
    }
  }

  // Fallback for outputs[] shape if returned by an API revision
  if (!audioData && Array.isArray(data?.outputs)) {
    for (const block of data.outputs) {
      if (block?.type === 'audio' && block?.data) {
        audioData = block.data
        mimeType = block.mime_type || block.mimeType || 'audio/mpeg'
      } else if (block?.type === 'text' && block?.text) {
        textParts.push(block.text)
      }
    }
  }

  return {
    interactionId: data?.id || null,
    audioBase64: audioData,
    mimeType,
    songPlan: textParts.join('\n\n').trim(),
  }
}

async function callLyria4({ input, previousInteractionId, format }) {
  const body = {
    model: LYRIA_MODEL,
    input,
  }

  if (previousInteractionId) {
    body.previous_interaction_id = previousInteractionId
  }

  if (format === 'wav') {
    body.response_format = {
      type: 'audio',
      mime_type: 'audio/wav',
    }
  }

  const response = await fetch(INTERACTIONS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Api-Revision': API_REVISION,
      'x-goog-api-key': GEMINI_API_KEY,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(LYRIA_TIMEOUT_MS),
  })

  if (!response.ok) {
    const rawErr = await response.text()
    console.error(`Lyria 4 API error (${response.status}):`, rawErr)
    const parsedErr = parseLyriaError(rawErr, response.status)
    const err = new Error(parsedErr.error)
    err.httpStatus = parsedErr.status
    err.code = parsedErr.code
    throw err
  }

  const data = await response.json()

  if (data?.status === 'failed' || (Array.isArray(data?.errors) && data.errors.length > 0)) {
    const firstErr = data.errors?.[0]
    const code = (firstErr?.code || 'content_blocked').toLowerCase()
    const err = new Error(BLOCK_MESSAGES[code] || firstErr?.message || 'Lyria 4 generation failed')
    err.httpStatus = 400
    err.code = code
    throw err
  }

  const extracted = extractInteractionOutput(data)
  if (!extracted.audioBase64) {
    console.error('No audio in Lyria 4 response:', JSON.stringify(data, null, 2).slice(0, 1500))
    const err = new Error('No audio was returned from Lyria 4. Try adjusting your scene or note.')
    err.httpStatus = 502
    throw err
  }

  return {
    ...extracted,
    model: LYRIA_MODEL,
  }
}

function enqueueLyriaJob(kind, params) {
  const jobId = randomUUID()
  const startedAt = Date.now()
  jobs.set(jobId, { status: 'pending', kind, startedAt })
  console.log(`[lyria-4] ${kind} job ${jobId.slice(0, 8)} started`)

  callLyria4(params)
    .then(result => {
      const secs = ((Date.now() - startedAt) / 1000).toFixed(1)
      console.log(`[lyria-4] ${kind} job ${jobId.slice(0, 8)} completed in ${secs}s (${result.mimeType})`)
      jobs.set(jobId, { status: 'done', result, completedAt: Date.now() })
    })
    .catch(err => {
      const secs = ((Date.now() - startedAt) / 1000).toFixed(1)
      const message =
        err.name === 'TimeoutError' || err.name === 'AbortError'
          ? 'Lyria 4 timed out while mastering the track. Please try again.'
          : err.message || 'Generation failed'
      console.error(`[lyria-4] ${kind} job ${jobId.slice(0, 8)} failed after ${secs}s:`, message)
      jobs.set(jobId, { status: 'error', error: message, code: err.code })
    })
    .finally(() => {
      setTimeout(() => jobs.delete(jobId), JOB_TTL_MS).unref?.()
    })

  return jobId
}

app.post('/api/generate', (req, res) => {
  const { prompt, format = 'mp3' } = req.body || {}

  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'prompt is required' })
  }

  if (!GEMINI_API_KEY) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY is not set. Add a Paid Tier Gemini API key to .env to generate with Lyria 4.',
    })
  }

  const jobId = enqueueLyriaJob('generate', { input: prompt, format })
  res.status(202).json({ jobId, status: 'pending' })
})

app.post('/api/edit', (req, res) => {
  const { previousInteractionId, instruction, format = 'mp3' } = req.body || {}

  if (!previousInteractionId || !instruction) {
    return res.status(400).json({ error: 'previousInteractionId and instruction are required' })
  }

  if (!GEMINI_API_KEY) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY is not set. Add a Paid Tier Gemini API key to .env to edit with Lyria 4.',
    })
  }

  const jobId = enqueueLyriaJob('edit', {
    input: instruction,
    previousInteractionId,
    format,
  })
  res.status(202).json({ jobId, status: 'pending' })
})

app.get('/api/jobs/:jobId', (req, res) => {
  const job = jobs.get(req.params.jobId)
  if (!job) {
    return res.status(404).json({ error: 'Job not found or expired' })
  }
  if (job.status === 'pending') {
    return res.json({ status: 'pending' })
  }
  if (job.status === 'error') {
    jobs.delete(req.params.jobId)
    return res.json({ status: 'error', error: job.error, code: job.code })
  }
  const result = job.result
  jobs.delete(req.params.jobId)
  return res.json({ status: 'done', ...result })
})

app.get('/api/health', (_req, res) =>
  res.json({
    ok: true,
    model: LYRIA_MODEL,
    apiConfigured: Boolean(GEMINI_API_KEY),
  })
)

const server = createServer(app)
server.requestTimeout = 320_000
server.headersTimeout = 325_000

server.listen(PORT, () => {
  console.log(`Reality Soundtrack API (${LYRIA_MODEL}) running on http://localhost:${PORT}`)
})
