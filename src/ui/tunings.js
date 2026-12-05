/**
 * Balance changes, marked on the losses page's Losses over time chart: the day they were
 * deployed (UTC), the room they touched (a NODES id, or null for every room) and a short line.
 * Add one with each change to monsters, rooms, difficulty or relics.
 */
export const TUNINGS = [
  { day: '2026-11-18', room: null, text: 'Act two rebalanced; Story, Normal and Hard added' },
  { day: '2026-11-18', room: 'throne', text: 'The act-three finale rebalanced around Ysolde' },
  { day: '2026-11-19', room: null, text: 'Hard raised to 1.2× monster HP' },
  { day: '2026-11-21', room: null, text: 'Relics rebalanced; an easier difficulty offered after three losses in a room' },
  { day: '2026-12-03', room: null, text: 'Room bounties, scouting, exhaustion and shifting rooms (rules 15)' },
];
