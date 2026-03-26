export const wheels = [
  {
    id: 'show',
    label: 'Show',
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

export const intensityDescriptions = {
  'Peak Drama': 'Intense orchestral build with sudden climax. Driving strings and percussion.',
  'Slow Burn': 'Simmering tension. Minimal instrumentation that gradually thickens.',
  'Full Chaos': 'Fast-paced overlapping themes. Brass stabs and frenetic drums.',
  'Heartbreaking': 'Melancholic and emotional. Solo piano with gentle strings underneath.',
  'Scandalous': 'Suspenseful and scheming. Pizzicato strings, muted brass, minor key.',
  'Pure Romance': 'Warm and dreamy. Acoustic guitar, soft strings, gentle pulse.',
  'Triumphant': 'Building to a victorious orchestral finish. Uplifting brass fanfare.',
  'Awkward Silence': 'Sparse and uncomfortable. Single instrument, long pauses, unresolved cadence.',
}

export function buildPrompt({ show, setting, situation, intensity }) {
  const desc = intensityDescriptions[intensity] || ''
  return `Instrumental reality TV soundtrack clip for ${show}. Scene: ${situation} happening at the ${setting}. Mood: ${intensity}. ${desc} No lyrics. Cinematic, punchy, 30 seconds. Background music that perfectly underscores a heightened reality TV moment.`
}

export function getInitialValues() {
  return Object.fromEntries(wheels.map(w => [w.id, w.options[0]]))
}
