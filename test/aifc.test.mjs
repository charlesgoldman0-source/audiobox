// Proves an AIFF-C file with little-endian samples ("sowt") becomes plain AIFF with the
// same audio and clean tags, instead of failing in the tag writer.
// Run: node test/aifc.test.mjs
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { detectFfmpeg } from '../src/ffmpeg.js';
import { applyFile } from '../src/engine/process.js';
import { readTags } from '../src/engine/tags.js';
import { probe } from '../src/engine/probe.js';
import { defaultConfig } from '../src/engine/config.js';

const { ffmpeg } = detectFfmpeg();
const dir = join(tmpdir(), 'abx-aifc');
const inc = join(dir, 'in');
const out = join(dir, 'out');
rmSync(dir, { recursive: true, force: true });
mkdirSync(inc, { recursive: true });
mkdirSync(out, { recursive: true });

const src = join(inc, 'Jack Swift - Tonight.aiff');
execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=220:duration=1',
  '-ac', '2', '-ar', '44100', '-c:a', 'pcm_s16le', '-f', 'aiff', src]);

const md5 = (file) => execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-i', file,
  '-map', '0:a', '-c:a', 'pcm_s16le', '-f', 'md5', '-']).toString().trim();

const r = await applyFile(src, defaultConfig, out, () => {}, new Set(), { artist: 'Jack Swift', title: 'Tonight' });
const back = await readTags(r.finalPath);
const codec = probe(r.finalPath).codec_name;
console.log('source codec:', probe(src).codec_name, ' output codec:', codec, ' output:', r.newName);

const ok = r.newName === 'Jack Swift - Tonight.aiff'
  && codec === 'pcm_s16be'
  && md5(src) === md5(r.finalPath)
  && back.artist === 'Jack Swift' && back.title === 'Tonight';
console.log(ok ? '\nPASS: AIFF-C made plain AIFF, audio identical' : '\nFAIL');
process.exit(ok ? 0 : 1);
