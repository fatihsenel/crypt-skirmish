import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { ALL_CLIPS, HERO_VOICE } from '../src/audio/voices.js';
import { CLASS_CHOICES } from '../src/game/units.js';

describe('recorded voices', () => {
  it('has a file for every clip a bank names', () => {
    expect(ALL_CLIPS.length).toBeGreaterThan(40);
    for (const name of ALL_CLIPS) expect(existsSync(`public/sounds/voices/${name}.mp3`), name).toBe(true);
  });

  it('gives every hero class a voice', () => {
    for (const cls of Object.values(CLASS_CHOICES).flat()) expect(HERO_VOICE[cls], cls).toBeTruthy();
  });
});
