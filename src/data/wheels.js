export const wheels = [
  {
    id: 'show',
    label: 'Show',
    reelCode: '01',
    options: [
      'Love Island',
      'Real Housewives',
      'The Bachelor',
      'Survivor',
      'Jersey Shore',
      'Big Brother',
      'Love is Blind',
      'Too Hot to Handle',
      'The Traitors',
      'Vanderpump Rules',
    ],
  },
  {
    id: 'setting',
    label: 'Setting',
    reelCode: '02',
    options: [
      'Villa Pool',
      'Confessional Booth',
      'Rose Ceremony',
      'Tribal Council',
      'Hot Tub',
      'Cocktail Party',
      'Elimination Table',
      'Beach Date',
      'Hotel Lobby',
      'Diary Room',
    ],
  },
  {
    id: 'situation',
    label: 'Situation',
    reelCode: '03',
    options: [
      'Dramatic Breakup',
      'Betrayal Reveal',
      'First Kiss',
      'Ugly Cry Moment',
      'Petty Argument',
      'Love Declaration',
      'Shock Elimination',
      'Secret Alliance Exposed',
      'Jealousy Spiral',
      'Unexpected Return',
    ],
  },
  {
    id: 'intensity',
    label: 'Intensity',
    reelCode: '04',
    options: [
      'Peak Drama',
      'Slow Burn',
      'Full Chaos',
      'Heartbreaking',
      'Scandalous',
      'Pure Romance',
      'Triumphant',
      'Awkward Silence',
    ],
  },
]

export const showSonicPalettes = {
  'Love Island': 'sun-drenched glossy pop production, warm Balearic synths, crisp modern percussion, and cinematic summer tension',
  'Real Housewives': 'luxe dramatic strings, sharp pizzicato stings, glamorous brass accents, and upscale orchestral intrigue',
  'The Bachelor': 'sweeping romantic cinema orchestra, expressive solo piano, lush cello swells, and breathless cliffhanger builds',
  'Survivor': 'primal rhythmic percussion, deep taiko drums, atmospheric ethnic woodwinds, and primal cinematic tension',
  'Jersey Shore': 'high-octane club-ready electro-house synths, punchy four-on-the-floor kick, and electric boardwalk energy',
  'Big Brother': 'sleek electronic spy-thriller pulses, ticking clock percussion, and slick modern synth beds',
  'Love is Blind': 'intimate warm acoustic piano, airy ambient pads, heartfelt indie-pop swells, and emotional modern strings',
  'Too Hot to Handle': 'sultry tropical house grooves, deep glossy sub-bass, finger snaps, and playful pop-electronic stings',
  'The Traitors': 'gothic castle chamber strings, brooding harpsichord, cathedral cello, eerie choir pads, and grand murder-mystery suspense',
  'Vanderpump Rules': 'glossy Los Angeles indie-pop guitars, moody basslines, shimmering synths, and high-stakes cocktail-lounge drama',
}

export const intensityDescriptions = {
  'Peak Drama': 'Intense orchestral build with a sudden jaw-dropping climax, driving staccato strings, and thunderous cinematic percussion.',
  'Slow Burn': 'Simmering psychological tension with sparse pulsing low-end, subtle ticking textures, and instrumentation that gradually thickens.',
  'Full Chaos': 'Fast-paced overlapping motifs, sharp brass stabs, frenetic percussion, and escalating high-energy panic.',
  'Heartbreaking': 'Melancholic and deeply emotional solo piano accompanied by swelling cello and fragile, aching strings.',
  'Scandalous': 'Suspenseful, sly, and scheming with playful pizzicato strings, muted brass, sneaky upright bass, and a minor-key hook.',
  'Pure Romance': 'Warm, golden-hour dreamy acoustic guitar, lush soft strings, delicate glockenspiel accents, and a tender heartbeat pulse.',
  'Triumphant': 'Rising to a victorious cinematic finish with soaring horns, bright orchestral swells, and an uplifting anthemic release.',
  'Awkward Silence': 'Sparse, painfully comedic and uncomfortable with minimal plucked notes, long dead-air pauses, and an unresolved cadence.',
}

export const DURATION_OPTIONS = [
  { value: 45, label: '45s', tag: 'Cue' },
  { value: 60, label: '60s', tag: 'Scene' },
  { value: 90, label: '90s', tag: 'Act' },
  { value: 120, label: '2m', tag: 'Finale' },
]

export const EDIT_PRESETS = [
  {
    id: 'climax',
    label: 'Bigger climax',
    instruction: 'Amplify the final climax section with heavier cinematic percussion, rising brass swells, and a dramatic final sting while keeping the opening identical.',
  },
  {
    id: 'piano',
    label: 'Solo piano lead',
    instruction: 'Swap the main melodic lead instrument for an expressive, intimate solo grand piano while keeping the tempo, harmonic progression, and timing locked.',
  },
  {
    id: 'strip-drums',
    label: 'Drop percussion',
    instruction: 'Remove the drums and heavy percussion from the middle section to create a tense, suspended dramatic pause before the ending.',
  },
  {
    id: 'extend',
    label: 'Extend +20s',
    instruction: 'Extend the ending by 20 seconds with a lingering cliffhanger outro and a sharp unresolved television sting.',
  },
  {
    id: 'vocals',
    label: 'Add dramatic vocals',
    instruction: 'Keep the exact instrumental arrangement and timeline locked, and layer expressive cinematic pop vocals singing an original dramatic reality-TV chorus over the climax.',
  },
]

export function buildPrompt({
  show,
  setting,
  situation,
  intensity,
  duration = 60,
  vocals = false,
  directorNote = '',
}) {
  const showPalette = showSonicPalettes[show] || 'polished modern television soundtrack production'
  const intensityDesc = intensityDescriptions[intensity] || ''
  const cleanNote = directorNote.trim()

  const vocalDirective = vocals
    ? 'Include original, expressive reality-TV theme vocals with dramatic, memorable original lyrics that fit the scene.'
    : 'Purely instrumental television underscore only — no vocals, no singing, no spoken words.'

  const arcDirective =
    duration <= 50
      ? `Create a ${duration}-second structured television cue with a tight establishing intro, a rising tension build, a sharp dramatic climax, and a clean broadcast button ending.`
      : `Create a ${duration}-second structured television cue with distinct dynamic sections: an atmospheric intro, a simmering middle development, an escalating pre-climax build, a peak dramatic payoff, and a crisp broadcast sting outro.`

  return [
    `Original reality TV soundtrack cue inspired by the mood of ${show}.`,
    `Scene: "${situation}" unfolding at the ${setting}.`,
    `Sonic palette: ${showPalette}.`,
    `Mood & intensity: ${intensity}. ${intensityDesc}`,
    arcDirective,
    vocalDirective,
    cleanNote ? `Additional direction: ${cleanNote}.` : '',
    'Studio-grade 48 kHz broadcast master with clear dynamic contrast designed to underscore a heightened television moment.',
  ]
    .filter(Boolean)
    .join(' ')
}

export function getInitialValues() {
  return Object.fromEntries(wheels.map(w => [w.id, w.options[0]]))
}

export function parseSongPlan(rawText) {
  if (!rawText || typeof rawText !== 'string') return null

  const lines = rawText.split('\n')
  let title = ''
  const meta = {}
  const sections = []
  let currentSection = null
  const introNotes = []

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue

    if (line.startsWith('# ') && !title) {
      title = line.slice(2).trim()
      continue
    }

    if (line.startsWith('## ')) {
      const heading = line.slice(3).trim()
      const timeMatch = heading.match(/\[(\d+:\d{2}(?:\s*-\s*\d+:\d{2})?)\]/)
      currentSection = {
        name: heading.replace(/\[[^\]]+\]/g, '').trim(),
        timestamp: timeMatch ? timeMatch[1] : null,
        direction: [],
        lyrics: [],
      }
      sections.push(currentSection)
      continue
    }

    if (line.startsWith('>')) {
      const content = line.replace(/^>\s*/, '').trim()
      const kvMatch = content.match(/^(bpm|duration_secs|is_full_song|mosic|key)\s*:\s*(.+)$/i)
      if (kvMatch) {
        meta[kvMatch[1].toLowerCase()] = kvMatch[2].trim()
      } else if (currentSection) {
        currentSection.direction.push(content)
      } else {
        introNotes.push(content)
      }
      continue
    }

    if (currentSection) {
      currentSection.lyrics.push(line)
    } else {
      introNotes.push(line)
    }
  }

  return {
    title,
    bpm: meta.bpm || null,
    durationSecs: meta.duration_secs || null,
    summary: introNotes.join(' '),
    sections,
    raw: rawText,
  }
}
