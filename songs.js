// simple song definitions as arrays of [freqHz, durationMs] pairs.
// durations are relative and will be scaled to fit continuous playback.
// The player will loop notes to fill 60 seconds.
export const SONGS = [
  {
    id: 'lullaby',
    name: 'Lullaby',
    tempo: 120,
    wave: 'sine',
    notes: [
      [440, 400], [392, 400], [330, 800],
      [392, 400], [440, 400], [440, 800],
      [440, 400], [392, 400], [330, 800],
      [392, 400], [440, 400], [392, 800]
    ]
  },
  {
    id: 'waltz',
    name: 'Waltz',
    tempo: 100,
    wave: 'triangle',
    notes: [
      [392, 300], [330, 300], [294, 300],
      [392, 300], [330, 300], [294, 300],
      [440, 450], [392, 450], [330, 450]
    ]
  },
  {
    id: 'bright',
    name: 'Bright',
    tempo: 140,
    wave: 'square',
    notes: [
      [523.25,200],[659.25,200],[784.0,200],
      [659.25,200],[523.25,200],[440.0,400],
      [523.25,200],[659.25,200],[784.0,200]
    ]
  }
];