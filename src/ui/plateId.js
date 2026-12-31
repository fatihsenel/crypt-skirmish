// The name of a monster kind's drawing in the bestiary: public/bestiary/<id>.webp, and <id>-s.webp
// for its head in the index (both made by scripts/bestiary-plates.mjs). From its name, not its
// code: `g` and `G` would be one file on a Mac.

import { TEMPLATES } from '../game/units.js';

export const plateId = (code) => TEMPLATES[code].name.toLowerCase().replace(/[^a-z]+/g, '-');
