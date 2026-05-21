#!/usr/bin/env node
// Build bundled .frame.preset files shipped with the app. These are
// consumed by the editor when the user picks a polaroid or multi layout
// from the create flow, so we can ship a known-good starter for each.
//
// Output: assets/presets/<type>-<layout>.frame.preset
//
// Each archive contains:
//   frame.json      — preset metadata + operations (same schema as user presets)
//   thumbnail.png   — rendered preview generated via ImageMagick
//
// Dependencies (at build time, not runtime):
//   magick          ImageMagick 7+
//   7za             7-Zip CLI
//
// Run with:  node scripts/build-presets.mjs

import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCHEMA_VERSION = '1.0.0';
const OUT_DIR = 'assets/presets';
const DETERMINISTIC_TS = 1_714_000_000_000;

// ── Preset definitions (ports of buildStarterPreset for polaroid/multi) ──

function makePolaroid(layout, name) {
  const horizontal = layout === 'ph';
  const cw = horizontal ? 1600 : 1200;
  const ch = horizontal ? 1200 : 1500;
  const ops = [
    { op: 'createCanvas', id: 'canvas', width: cw, height: ch, background: '#ffffff' },
    {
      op: 'takeCamera',
      id: 'slot-0',
      slot: 0,
      x: cw * 0.07,
      y: ch * 0.07,
      width: cw * 0.86,
      height: ch * 0.72,
      rotation: 0,
    },
    {
      op: 'drawText',
      id: 'text-0',
      text: 'Phosom',
      fontSize: 72,
      color: '#6b5f4c',
      align: 'center',
      weight: '500',
      x: cw * 0.1,
      y: ch * 0.84,
      width: cw * 0.8,
      height: ch * 0.1,
      rotation: 0,
    },
  ];
  return makeMeta(`polaroid-${layout}`, 'polaroid', layout, name, ops);
}

function makeMultiMv() {
  const cw = 600;
  const ch = 1800;
  const pad = 40;
  const slotW = cw - pad * 2;
  const totalH = ch - pad * 2 - 80;
  const slotH = (totalH - 3 * 20) / 4;
  const ops = [
    { op: 'createCanvas', id: 'canvas', width: cw, height: ch, background: '#ffffff' },
  ];
  for (let i = 0; i < 4; i++) {
    ops.push({
      op: 'takeCamera',
      id: `slot-${i}`,
      slot: i,
      x: pad,
      y: pad + i * (slotH + 20),
      width: slotW,
      height: slotH,
      rotation: 0,
    });
  }
  ops.push({
    op: 'drawText',
    id: 'text-caption',
    text: 'Phosom · 2026.04',
    fontSize: 40,
    color: '#6b5f4c',
    align: 'center',
    x: pad,
    y: ch - pad - 60,
    width: slotW,
    height: 60,
    rotation: 0,
  });
  return makeMeta('multi-mv', 'multi', 'mv', 'Multi 4x1', ops);
}

function makeMultiMsq() {
  const cw = 1200;
  const ch = 1200;
  const pad = 40;
  const slot = (cw - pad * 2 - 20) / 2;
  const ops = [
    { op: 'createCanvas', id: 'canvas', width: cw, height: ch, background: '#ffffff' },
  ];
  const positions = [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ];
  positions.forEach(([gx, gy], i) => {
    ops.push({
      op: 'takeCamera',
      id: `slot-${i}`,
      slot: i,
      x: pad + gx * (slot + 20),
      y: pad + gy * (slot + 20),
      width: slot,
      height: slot,
      rotation: 0,
    });
  });
  return makeMeta('multi-msq', 'multi', 'msq', 'Multi 2x2', ops);
}

function makeMultiMh() {
  const cw = 2400;
  const ch = 720;
  const pad = 30;
  const slotW = (cw - pad * 2 - 3 * 20) / 4;
  const slotH = ch - pad * 2;
  const ops = [
    { op: 'createCanvas', id: 'canvas', width: cw, height: ch, background: '#ffffff' },
  ];
  for (let i = 0; i < 4; i++) {
    ops.push({
      op: 'takeCamera',
      id: `slot-${i}`,
      slot: i,
      x: pad + i * (slotW + 20),
      y: pad,
      width: slotW,
      height: slotH,
      rotation: 0,
    });
  }
  return makeMeta('multi-mh', 'multi', 'mh', 'Multi 1x4', ops);
}

function makeMeta(id, type, layout, name, operations) {
  return {
    meta: {
      id: `starter-${id}`,
      name,
      createdAt: DETERMINISTIC_TS,
      updatedAt: DETERMINISTIC_TS,
      schemaVersion: SCHEMA_VERSION,
      type,
      layout,
      thumbnail: 'thumbnail.png',
    },
    operations,
  };
}

// ── Thumbnail rendering via magick ──

function renderThumbnail(preset, outPath) {
  const canvas = preset.operations[0];
  const target = 400;
  const ratio = canvas.width / canvas.height;
  const tw = ratio > 1 ? target : Math.round(target * ratio);
  const th = ratio > 1 ? Math.round(target / ratio) : target;
  const scale = tw / canvas.width;

  const parts = [
    `-size ${tw}x${th}`,
    `xc:"${canvas.background}"`,
  ];
  for (const op of preset.operations) {
    if (op.op === 'takeCamera') {
      const x1 = Math.round(op.x * scale);
      const y1 = Math.round(op.y * scale);
      const x2 = Math.round((op.x + op.width) * scale);
      const y2 = Math.round((op.y + op.height) * scale);
      parts.push(`-fill "#f5d9c8"`);
      parts.push(`-stroke "#e8a07b"`);
      parts.push(`-strokewidth 1`);
      parts.push(`-draw "rectangle ${x1},${y1} ${x2},${y2}"`);
    } else if (op.op === 'drawText') {
      const x1 = Math.round(op.x * scale);
      const y1 = Math.round(op.y * scale);
      const w = Math.round(op.width * scale);
      const h = Math.round(op.height * scale);
      const fontSize = Math.max(8, Math.round(op.fontSize * scale));
      const color = op.color || '#2b2418';
      // Use a text annotation sized to the box center.
      parts.push(`-fill "${color}"`);
      parts.push(`-stroke "none"`);
      parts.push(`-pointsize ${fontSize}`);
      parts.push(`-gravity northwest`);
      parts.push(`-annotate +${x1 + Math.round(w / 2) - fontSize * op.text.length / 3}+${y1 + Math.round(h / 2) - Math.round(fontSize / 3)} "${op.text}"`);
    }
  }
  const cmd = `magick ${parts.join(' ')} "${outPath}"`;
  execSync(cmd, { stdio: 'pipe' });
}

// ── Packing ──

function packPreset(preset, outFile) {
  const work = join(tmpdir(), `phosom-preset-${preset.meta.id}-${Date.now()}`);
  mkdirSync(work, { recursive: true });
  try {
    const framePath = join(work, 'frame.json');
    writeFileSync(framePath, JSON.stringify(preset, null, 2));

    const thumbPath = join(work, 'thumbnail.png');
    renderThumbnail(preset, thumbPath);

    if (existsSync(outFile)) rmSync(outFile);
    // -tzip forces zip (vs 7z). -mx=5 balances speed/size. Quote the glob
    // to suppress 7za advertising its name expansion.
    execSync(`7za a -tzip -mx=5 "${outFile}" "${work}/frame.json" "${work}/thumbnail.png"`, {
      stdio: 'pipe',
    });
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

// ── Entry ──

const targets = [
  makePolaroid('pv', 'Polaroid Vertical'),
  makePolaroid('ph', 'Polaroid Horizontal'),
  makeMultiMv(),
  makeMultiMsq(),
  makeMultiMh(),
];

mkdirSync(OUT_DIR, { recursive: true });
for (const p of targets) {
  const out = join(OUT_DIR, `${p.meta.type}-${p.meta.layout}.frame.preset`);
  process.stdout.write(`Building ${out} … `);
  packPreset(p, out);
  process.stdout.write('ok\n');
}
console.log(`Built ${targets.length} presets in ${OUT_DIR}/`);
