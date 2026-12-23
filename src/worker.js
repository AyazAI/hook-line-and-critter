import { findParts } from './parts.js';
onmessage = e => { const { id, pen, paint } = e.data; let found = null, error; try { found = findParts(pen, paint); } catch (x) { error = String(x); } if (found) found.parts.forEach(p => { delete p.d; }); postMessage({ id, found, error }); };
