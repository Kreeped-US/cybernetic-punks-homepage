'use client';

// app/meta/MetaClient.js
// Mode 1: Live tier list with movement badges + countdown
// Mode 2: Interactive drag-and-drop tier list builder with image generation + sharing
//
// JUNE 2, 2026 FIXES:
// - getSecondsToNextCron targeted [6,12,18,24] UTC (6h cadence) but the cron
//   fires once daily at 19:00 UTC. Countdown now uses lib/cronCadence.js.
// - Season label pulled into CURRENT_SEASON constant (was hardcoded "SEASON 1"
//   inside the share-image generator; stale once S2 launched).
// - "every 6 hours" copy replaced with cadence-agnostic phrasing.

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Sep } from '@/components/Sep';
import { useSearchParams, useRouter } from 'next/navigation';
import { track } from '@/lib/useTrack';
import { supabase } from '@/lib/supabase';
import { secondsToNextRun } from '@/lib/cronCadence';
import { entitySlugFor } from '@/lib/coverage';
import AxisBreakdown from '@/components/tierlist/AxisBreakdown';
import ClassBandView from '@/components/tierlist/ClassBandView';

// ─── CONSTANTS ───────────────────────────────────────────────

// MARATHON BAND CONFIG (per-game) -- the generic tierlist components (ClassBandView,
// AxisBreakdown) are game-agnostic and driven by this. Game #2 supplies its own band order +
// labels + firepower note; the components + the model lib are shared. Order/keys match
// lib/weapons/tierModel.js BAND_OF_TYPE.
const BAND_ORDER = ['Close', 'Mid', 'Long', 'Special'];
const BAND_LABELS = { Close: 'Close Range', Mid: 'Mid Range', Long: 'Long Range', Special: 'Special' };
const BAND_BLURB = {
  Close: 'Shotguns + SMGs. Firepower = burst / per-trigger lethality.',
  Mid: 'ARs, precision rifles, pistols. Firepower = sustained DPS.',
  Long: 'Snipers. Firepower = sustained DPS.',
  Special: 'Railguns + LMGs. Firepower = sustained DPS.',
};
function firepowerNoteFor(band) {
  return band === 'Close'
    ? 'In the Close class, Firepower measures burst / per-trigger lethality (how fast you delete).'
    : 'In Mid/Long/Special, Firepower measures sustained DPS (damage x fire rate).';
}

// Current Marathon season — update this one line when a new season launches.
// Shown on shared tier-list images. A tier list is season-specific, so this
// label is meaningful context for anyone who sees the shared image off-site.
const CURRENT_SEASON = 'SEASON 2';

const TIERS = ['S', 'A', 'B', 'C', 'D', 'F'];

const TIER_STYLES = {
  S: { bg: '#ff2222', fg: '#fff',    label: 'DOMINANT', accent: '#ff2222' },
  A: { bg: '#ff8800', fg: '#000',    label: 'STRONG',   accent: '#ff8800' },
  B: { bg: '#00d4ff', fg: '#000',    label: 'VIABLE',   accent: '#00d4ff' },
  C: { bg: 'rgba(255,255,255,0.15)', fg: 'rgba(255,255,255,0.6)', label: 'WEAK',  accent: 'rgba(255,255,255,0.25)' },
  D: { bg: 'rgba(255,255,255,0.08)', fg: 'rgba(255,255,255,0.3)', label: 'AVOID', accent: 'rgba(255,255,255,0.15)' },
  F: { bg: 'rgba(255,34,34,0.15)',   fg: 'rgba(255,34,34,0.6)',   label: 'F TIER', accent: 'rgba(255,34,34,0.25)' },
};

const TIER_ORDER_MAP = { S: 0, A: 1, B: 2, C: 3, D: 4, F: 5 };

const SHELL_SYMBOLS = {
  Assassin: '◈', Destroyer: '⬢', Recon: '◇',
  Rook: '▣', Thief: '⬠', Triage: '◎', Vandal: '⬡',
};

const WEAPON_TYPE_ICONS = {
  'SNIPER':         '◎',
  'SHOTGUN':        '⊞',
  'ASSAULT RIFLE':  '≡',
  'AR':             '≡',
  'SMG':            '∷',
  'LMG':            '▬',
  'PISTOL':         '○',
  'SIDEARM':        '○',
  'RAILGUN':        '→',
  'MELEE':          '✦',
  'HEAVY':          '⊟',
};

function getImageSrc(nameOrItem, kind) {
  if (!nameOrItem) return null;
  if (typeof nameOrItem === 'object' && nameOrItem.raw) {
    const fn = nameOrItem.raw.image_filename;
    if (!fn) return null;
    const folder = nameOrItem.kind === 'shell' ? 'shells' : 'weapons';
    return `/images/${folder}/${fn}`;
  }
  if (typeof nameOrItem === 'object' && nameOrItem.image_filename) {
    const folder = kind === 'shell' ? 'shells' : 'weapons';
    return `/images/${folder}/${nameOrItem.image_filename}`;
  }
  return null;
}

const TREND_DISPLAY = {
  up:     { label: '↑ RISING',  color: '#00ff41' },
  down:   { label: '↓ FALLING', color: '#ff2222' },
  stable: { label: '→ STABLE',  color: 'rgba(255,255,255,0.25)' },
};

const TYPE_COLORS = {
  strategy: '#9b5de5', weapon: '#ff2222',
  loadout: '#ff8800', shell: '#00d4ff', ability: '#ffd700',
};

// Stats-verification badge colors. This file uses hex color CONSTANTS as its
// design system (Marathon pages have no CSS-var tokens); the badge references
// these by name. The badge reflects whether an entry's underlying STATS are
// verified against the live game -- NOT the tier letter, which is always an
// editorial call assigned by the NEXUS editor.
const VERIFIED_COLOR = '#00ff41';    // established site green (positive / verified)
const UNVERIFIED_COLOR = '#8a8f99';  // muted grey -- honest "not yet verified", not alarming

// ─── HELPERS ─────────────────────────────────────────────────

function hoursAgo(date) {
  if (!date) return null;
  const h = Math.floor((Date.now() - new Date(date).getTime()) / 3600000);
  if (h < 1) return 'just now';
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

// Cron fires once daily at 19:00 UTC (`0 19 * * *`). Cadence math is centralized
// in lib/cronCadence.js (isomorphic, client-safe -- pure Date math, no imports).
function getSecondsToNextCron() {
  return secondsToNextRun();
}

function formatCronCountdown(secs) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (h > 0) return `${h}H ${String(m).padStart(2, '0')}M`;
  return `${String(m).padStart(2, '0')}M ${String(secs % 60).padStart(2, '0')}S`;
}

function getWeaponIcon(weaponType) {
  const t = (weaponType || '').toUpperCase();
  return WEAPON_TYPE_ICONS[t] || '◈';
}

function buildPoolItems(weapons, shells, filter, categoryFilter) {
  let items = [];
  if (filter === 'shells') {
    // Rook is EXCLUDED from the shell tier pool entirely (owner-verified
    // 2026-07-20): it cannot be selected in ranked of any kind, so it does not
    // belong on a tier ladder. Excluded rather than shown untiered -- a blank
    // tier cell still asserts "this belongs on the ladder, we just have not
    // graded it", which is the wrong claim.
    items = (shells || []).filter(s => s.name !== 'Rook').map(s => ({
      id: 'shell-' + s.name,
      name: s.name,
      kind: 'shell',
      icon: SHELL_SYMBOLS[s.name] || '⬠',
      subtext: [
        s.ranked_tier_solo  ? `SOLO: ${s.ranked_tier_solo}`  : '',
        s.ranked_tier_squad ? `SQUAD: ${s.ranked_tier_squad}` : '',
      ].filter(Boolean).join(' • ') || 'SHELL',
      raw: s,
    }));
  } else {
    let ws = weapons || [];
    if (filter === 'category' && categoryFilter) {
      ws = ws.filter(w => (w.weapon_type || '').toUpperCase() === categoryFilter.toUpperCase());
    }
    items = ws.map(w => ({
      id: 'weapon-' + w.name,
      name: w.name,
      kind: 'weapon',
      icon: getWeaponIcon(w.weapon_type),
      subtext: [(w.weapon_type || '').toUpperCase(), w.damage ? `DMG ${w.damage}` : ''].filter(Boolean).join(' • ') || 'WEAPON',
      raw: w,
    }));
    if (filter === 'everything') {
      (shells || []).forEach(s => items.push({
        id: 'shell-' + s.name,
        name: s.name,
        kind: 'shell',
        icon: SHELL_SYMBOLS[s.name] || '⬠',
        subtext: [
          s.ranked_tier_solo  ? `SOLO: ${s.ranked_tier_solo}`  : '',
          s.ranked_tier_squad ? `SQUAD: ${s.ranked_tier_squad}` : '',
        ].filter(Boolean).join(' • ') || 'SHELL',
        raw: s,
      }));
    }
  }
  return items;
}

function getUniqueWeaponTypes(weapons) {
  const types = new Set((weapons || []).map(w => (w.weapon_type || '').toUpperCase()).filter(Boolean));
  return [...types].sort();
}

// ─── CANVAS IMAGE GENERATOR ─────────────────────────────────
// UNCHANGED — existing share image design is intentional brand asset

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadImage(src) {
  return new Promise(resolve => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload  = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// ─── CANVAS IMAGE GENERATOR (REDESIGNED June 2, 2026) ───────
// Matches the site theme (#0e1014 bg, #1a1d24 cards, #00ff41 accent,
// Orbitron + Share Tech Mono). "Less is more": dropped scanlines and the
// multi-line footer. Featured byline (option A): the user's RUNNER TAG is
// the hero of the header; Cybernetic Punks rides along as a quiet watermark
// (top-left mark + single footer line) so the image still markets the site.

async function generateTierImage(tierItems, runnerTag) {
  try { await document.fonts.ready; } catch (_) {}

  // Preload weapon/shell images into a cache before drawing.
  const imageCache = {};
  for (const items of Object.values(tierItems)) {
    for (const item of items) {
      const src = getImageSrc(item);
      if (src && !imageCache[src]) {
        imageCache[src] = await loadImage(src);
      }
    }
  }

  const W = 1200, H = 630;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  // ── Site theme tokens ──
  const COL = {
    bg:     '#0e1014',
    card:   '#1a1d24',
    border: '#22252e',
    green:  '#00ff41',
    white:  '#ffffff',
    dim:    'rgba(255,255,255,0.45)',
    faint:  'rgba(255,255,255,0.22)',
  };
  // Tier accent colors (match the site's TIER_STYLES, tuned to read on canvas)
  const tierCol = { S: '#ff2222', A: '#ff8800', B: '#00d4ff', C: '#7a8089', D: '#4a4f59', F: '#8a3a44' };
  // Network brand burgundy (root .wm b / MeShell wordmark = --burg-bright #9A2740). The wordmark
  // uses it so the shared PNG is unmistakably CNP-branded FOR ATTRIBUTION -- the image travels
  // without a link (re-screenshotted), so branding is baked into the pixels, not the tweet text.
  const BURG = '#9A2740';

  // ── Background ──
  ctx.fillStyle = COL.bg;
  ctx.fillRect(0, 0, W, H);

  // very faint grid for texture (subtle — matches site, not clutter)
  ctx.strokeStyle = 'rgba(255,255,255,0.014)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  // top accent bar (brand pop)
  ctx.fillStyle = COL.green;
  ctx.fillRect(0, 0, W, 3);

  const PAD = 44;

  // ── Header: brand mark top-left (CYBERNETIC white + PUNKS burgundy, per the brand system) ──
  ctx.fillStyle = BURG;
  ctx.shadowColor = BURG;
  ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.arc(PAD + 5, 42, 5, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = COL.white;
  ctx.font = '700 15px Orbitron, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CYBERNETIC', PAD + 18, 47);
  const cwW = ctx.measureText('CYBERNETIC').width;
  ctx.fillStyle = BURG;
  ctx.fillText('PUNKS', PAD + 18 + cwW, 47);

  // season, top-right (quiet)
  ctx.fillStyle = COL.faint;
  ctx.font = '400 12px "Share Tech Mono", monospace, sans-serif';
  ctx.textAlign = 'right';
  const now = new Date();
  const monthNames = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
  ctx.fillText(CURRENT_SEASON + ' · ' + monthNames[now.getMonth()] + ' ' + now.getFullYear(), W - PAD, 46);

  // ── Featured title (option A: the user's tag is the hero) ──
  const rawTag = (runnerTag || '').trim();
  const hasTag = rawTag && rawTag.toUpperCase() !== 'ANONYMOUS RUNNER';
  const titleText = hasTag ? (rawTag.toUpperCase() + "'S TIER LIST") : 'MARATHON TIER LIST';

  ctx.textAlign = 'left';
  ctx.fillStyle = COL.white;
  let titleSize = 40;
  ctx.font = '900 ' + titleSize + 'px Orbitron, Arial, sans-serif';
  const maxTitleW = W - PAD * 2 - 40;
  while (ctx.measureText(titleText).width > maxTitleW && titleSize > 22) {
    titleSize -= 2;
    ctx.font = '900 ' + titleSize + 'px Orbitron, Arial, sans-serif';
  }
  ctx.fillText(titleText, PAD, 92);

  // Subtitle: a plain IDENTITY line. This generator produces ONLY the user-built CREATE YOUR OWN
  // image (handleGenerate is its sole caller), so it must NOT claim the methodology -- the user
  // dragged these picks; they are not "ranked by the numbers". That methodology signal belongs
  // solely to the model-derived By-Class image (generateBandedTierImage). Wordmark, URL, and
  // tagline stay on both images; only the methodology claim is withheld here.
  ctx.fillStyle = COL.green;
  ctx.font = '700 12px "Share Tech Mono", monospace, sans-serif';
  ctx.fillText('CUSTOM TIER LIST · ' + CURRENT_SEASON, PAD, 112);

  // header divider
  ctx.fillStyle = COL.border;
  ctx.fillRect(PAD, 124, W - PAD * 2, 1);

  // ── Tier rows ──
  const bodyTop = 138;
  const footerTop = H - 70;
  const bodyH = footerTop - bodyTop - 8;
  const rowGap = 6;
  const rowH = (bodyH - rowGap * (TIERS.length - 1)) / TIERS.length;

  const letterW = 60;
  const itemsX = PAD + letterW + 12;
  const itemsMaxX = W - PAD;

  TIERS.forEach((tier, i) => {
    const y = bodyTop + i * (rowH + rowGap);
    const items = tierItems[tier] || [];
    const tc = tierCol[tier] || '#666';

    // row card background
    ctx.fillStyle = COL.card;
    roundRect(ctx, PAD, y, W - PAD * 2, rowH, 4);
    ctx.fill();

    // tier letter block (left); square its right edge so only left corners round
    ctx.fillStyle = tc;
    roundRect(ctx, PAD, y, letterW, rowH, 4);
    ctx.fill();
    ctx.fillRect(PAD + letterW - 6, y, 6, rowH);

    ctx.fillStyle = (tier === 'A') ? '#000' : '#fff';
    ctx.font = '900 30px Orbitron, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tier, PAD + letterW / 2, y + rowH / 2 + 1);
    ctx.textBaseline = 'alphabetic';

    // items
    ctx.textAlign = 'left';
    const pillH = Math.min(46, rowH - 14);
    const pillY = y + (rowH - pillH) / 2;
    const imgW = 42, imgH = 28;
    let x = itemsX;

    for (let k = 0; k < items.length; k++) {
      const item = items[k];
      const src = getImageSrc(item);
      const imgEl = src ? imageCache[src] : null;
      const label = item.name.toUpperCase();
      const hasImg = !!imgEl;

      ctx.font = '700 11px Orbitron, Arial, sans-serif';
      const textW = ctx.measureText(label).width;
      const padL = 10, padR = 14, gap = 8;
      const pillW = padL + (hasImg ? imgW + gap : 0) + textW + padR;

      // overflow -> "+N" and stop
      if (x + pillW > itemsMaxX) {
        const remaining = items.length - k;
        ctx.fillStyle = COL.faint;
        ctx.font = '700 11px "Share Tech Mono", monospace, sans-serif';
        ctx.fillText('+' + remaining, x + 4, pillY + pillH / 2 + 4);
        break;
      }

      // pill bg + tier-tinted left edge
      ctx.fillStyle = '#0e1014';
      roundRect(ctx, x, pillY, pillW, pillH, 4);
      ctx.fill();
      ctx.fillStyle = tc;
      ctx.fillRect(x, pillY, 3, pillH);

      if (hasImg) {
        const imgX = x + padL;
        const imgDrawY = pillY + (pillH - imgH) / 2;
        ctx.save();
        ctx.filter = 'brightness(1.2) contrast(1.05)';
        ctx.drawImage(imgEl, imgX, imgDrawY, imgW, imgH);
        ctx.restore();
      }

      const labelX = x + padL + (hasImg ? imgW + gap : 0);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = '700 11px Orbitron, Arial, sans-serif';
      ctx.fillText(label, labelX, pillY + pillH / 2 + 4);

      x += pillW + 7;
    }
  });

  // ── Footer (one clean line) ──
  ctx.fillStyle = COL.border;
  ctx.fillRect(PAD, footerTop, W - PAD * 2, 1);

  // Footer band: the URL is the TRAFFIC DRIVER (prominent, left) -- someone sees the image, reads
  // the domain, visits. The tagline is the brand voice (right, understated). Both baked in so
  // attribution survives a re-screenshot. A small burgundy tick ties the domain to the brand mark.
  ctx.fillStyle = BURG;
  ctx.fillRect(PAD, footerTop + 22, 3, 15);
  ctx.textAlign = 'left';
  ctx.fillStyle = COL.white;
  ctx.font = '700 17px Orbitron, Arial, sans-serif';
  ctx.fillText('CYBERNETICPUNKS.COM', PAD + 12, footerTop + 34);

  ctx.textAlign = 'right';
  ctx.fillStyle = COL.dim;
  ctx.font = '700 12px "Share Tech Mono", monospace, sans-serif';
  ctx.fillText('NO HYPE. JUST INTEL.', W - PAD, footerTop + 33);

  return canvas.toDataURL('image/png');
}

// ── BANDED share image (By Class): band ROWS instead of tier rows; weapons ordered best-first
// within each band, tier-colored. Inherits the same burgundy wordmark + RANKED BY THE NUMBERS +
// URL + tagline branding as the flat generator. `bands` = [{ key, label, items:[{name,tier,src}] }]
// already ordered best-first. Generalizes: any game's bands render from the same function.
async function generateBandedTierImage(bands) {
  try { await document.fonts.ready; } catch (_) {}
  const imageCache = {};
  for (const b of bands) for (const it of b.items) { if (it.src && !imageCache[it.src]) imageCache[it.src] = await loadImage(it.src); }

  const W = 1200, H = 630;
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const COL = { bg: '#0e1014', card: '#1a1d24', border: '#22252e', green: '#00ff41', white: '#fff', dim: 'rgba(255,255,255,0.45)', faint: 'rgba(255,255,255,0.22)' };
  const BURG = '#9A2740';
  const tierCol = { S: '#ff2222', A: '#ff8800', B: '#00d4ff', C: '#7a8089', D: '#4a4f59' };

  ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.014)'; ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.fillStyle = COL.green; ctx.fillRect(0, 0, W, 3);
  const PAD = 44;

  // Header (same brand treatment as the flat image)
  ctx.fillStyle = BURG; ctx.shadowColor = BURG; ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.arc(PAD + 5, 42, 5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  ctx.fillStyle = COL.white; ctx.font = '700 15px Orbitron, Arial, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('CYBERNETIC', PAD + 18, 47);
  const cwW = ctx.measureText('CYBERNETIC').width;
  ctx.fillStyle = BURG; ctx.fillText('PUNKS', PAD + 18 + cwW, 47);
  ctx.fillStyle = COL.faint; ctx.font = '400 12px "Share Tech Mono", monospace, sans-serif'; ctx.textAlign = 'right';
  const now = new Date(); const mn = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
  ctx.fillText(CURRENT_SEASON + ' · ' + mn[now.getMonth()] + ' ' + now.getFullYear(), W - PAD, 46);
  ctx.textAlign = 'left'; ctx.fillStyle = COL.white; ctx.font = '900 40px Orbitron, Arial, sans-serif';
  ctx.fillText('WEAPON TIERS BY CLASS', PAD, 92);
  ctx.fillStyle = COL.green; ctx.font = '700 12px "Share Tech Mono", monospace, sans-serif';
  ctx.fillText('RANKED BY THE NUMBERS · ' + CURRENT_SEASON, PAD, 112);
  ctx.fillStyle = COL.border; ctx.fillRect(PAD, 124, W - PAD * 2, 1);

  // Body: one row per band
  const bodyTop = 138, footerTop = H - 70, bodyH = footerTop - bodyTop - 8, rowGap = 8;
  const rowH = (bodyH - rowGap * (bands.length - 1)) / bands.length;
  const labelW = 118, itemsX = PAD + labelW + 12, itemsMaxX = W - PAD;
  bands.forEach((b, i) => {
    const y = bodyTop + i * (rowH + rowGap);
    ctx.fillStyle = COL.card; roundRect(ctx, PAD, y, W - PAD * 2, rowH, 4); ctx.fill();
    // band label block
    ctx.fillStyle = '#12141a'; roundRect(ctx, PAD, y, labelW, rowH, 4); ctx.fill(); ctx.fillRect(PAD + labelW - 6, y, 6, rowH);
    ctx.fillStyle = COL.white; ctx.font = '800 14px Orbitron, Arial, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText((b.label || b.key).toUpperCase(), PAD + 14, y + rowH / 2 + 1); ctx.textBaseline = 'alphabetic';
    // weapon pills, best-first, tier-colored
    const pillH = Math.min(44, rowH - 12), pillY = y + (rowH - pillH) / 2, imgW = 38, imgH = 26;
    let x = itemsX;
    for (let k = 0; k < b.items.length; k++) {
      const it = b.items[k]; const tc = tierCol[(it.tier || 'C').toUpperCase()] || '#666';
      const imgEl = it.src ? imageCache[it.src] : null; const hasImg = !!imgEl;
      const label = it.name.toUpperCase(); ctx.font = '700 10px Orbitron, Arial, sans-serif';
      const textW = ctx.measureText(label).width; const padL = 9, padR = 12, gap = 7;
      const pillW = padL + (hasImg ? imgW + gap : 0) + textW + padR + 16; // +16 for the tier letter
      if (x + pillW > itemsMaxX) { ctx.fillStyle = COL.faint; ctx.font = '700 11px "Share Tech Mono", monospace, sans-serif'; ctx.fillText('+' + (b.items.length - k), x + 4, pillY + pillH / 2 + 4); break; }
      ctx.fillStyle = '#0e1014'; roundRect(ctx, x, pillY, pillW, pillH, 4); ctx.fill();
      ctx.fillStyle = tc; ctx.fillRect(x, pillY, 3, pillH);
      if (hasImg) { ctx.save(); ctx.filter = 'brightness(1.2) contrast(1.05)'; ctx.drawImage(imgEl, x + padL, pillY + (pillH - imgH) / 2, imgW, imgH); ctx.restore(); }
      const lx = x + padL + (hasImg ? imgW + gap : 0);
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = '700 10px Orbitron, Arial, sans-serif'; ctx.fillText(label, lx, pillY + pillH / 2 + 3);
      // tier letter (tier-colored) after the name
      ctx.fillStyle = tc; ctx.font = '900 11px Orbitron, Arial, sans-serif'; ctx.fillText(it.tier || '', lx + textW + 5, pillY + pillH / 2 + 4);
      x += pillW + 7;
    }
  });

  // Footer (same brand treatment)
  ctx.fillStyle = COL.border; ctx.fillRect(PAD, footerTop, W - PAD * 2, 1);
  ctx.fillStyle = BURG; ctx.fillRect(PAD, footerTop + 22, 3, 15);
  ctx.textAlign = 'left'; ctx.fillStyle = COL.white; ctx.font = '700 17px Orbitron, Arial, sans-serif';
  ctx.fillText('CYBERNETICPUNKS.COM', PAD + 12, footerTop + 34);
  ctx.textAlign = 'right'; ctx.fillStyle = COL.dim; ctx.font = '700 12px "Share Tech Mono", monospace, sans-serif';
  ctx.fillText('NO HYPE. JUST INTEL.', W - PAD, footerTop + 33);
  return canvas.toDataURL('image/png');
}

// ─── MAIN COMPONENT ──────────────────────────────────────────

export default function MetaClient({ metaTiers, weapons, shells, modCount, recentPosts, weaponModel = {} }) {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState('live');
  const [liveFilter, setLiveFilter] = useState('all');
  const [liveView, setLiveView] = useState('tier');   // 'tier' (flat, default) | 'class' (banded)
  const [breakdownName, setBreakdownName] = useState(null); // weapon name for the axis panel
  const [usageCount, setUsageCount] = useState(null);
  const [sharedList, setSharedList] = useState(null);
  const [movements, setMovements] = useState({});
  const [countdown, setCountdown] = useState('');
  const [toast, setToast] = useState(false);
  const [filter, setFilter] = useState('weapons');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [unranked, setUnranked] = useState([]);
  const [tierItems, setTierItems] = useState({ S: [], A: [], B: [], C: [], D: [], F: [] });
  const [runnerTag, setRunnerTag] = useState('');
  const [generatedImage, setGeneratedImage] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [mobilePickTarget, setMobilePickTarget] = useState(null);

  const dragItem = useRef(null);
  const dragSource = useRef(null);

  const weaponTypes = getUniqueWeaponTypes(weapons);

  // Real (data-driven) maxes for the weapon stat bars -- the old hardcoded max=120/800 clipped
  // the top weapons (damage reaches 123, fire_rate 900). Computed from the live weapon set so a
  // bar can never exceed 100% again, whatever future patches do to the numbers.
  const maxDamage = Math.max(1, ...(weapons || []).map(w => w.damage || 0));
  const maxFireRate = Math.max(1, ...(weapons || []).map(w => w.fire_rate || 0));

  // Default tier for a row with no tier letter is 'B' -- matches the cron's neutral fallback
  // (was 'C' here, a mismatch: an ungraded weapon read as B in the DB but C on screen).
  const sortedTiers = { S: [], A: [], B: [], C: [], D: [], F: [] };
  (metaTiers || []).forEach(item => {
    const t = (item.tier || 'B').toUpperCase();
    if (sortedTiers[t]) sortedTiers[t].push(item);
  });
  const lastUpdated = metaTiers?.length > 0
    ? new Date(metaTiers.reduce((a, b) => a.updated_at > b.updated_at ? a : b).updated_at)
    : null;
  const metaShiftsToday = (metaTiers || []).filter(t => new Date(t.updated_at).getTime() > Date.now() - 86400000).length;
  const weaponMap = {};
  (weapons || []).forEach(w => { weaponMap[w.name.toLowerCase()] = w; });
  const shellMap = {};
  (shells || []).forEach(s => { shellMap[s.name.toLowerCase()] = s; });

  // Items for the "By Class" band view -- merge weapon display data with the model output
  // (tier/band). Excludes melee (model band 'EXCLUDE'). The breakdown entry (for the panel) is
  // looked up from weaponModel by name on click.
  const classItems = (weapons || [])
    .filter(w => weaponModel[w.name] && weaponModel[w.name].band && weaponModel[w.name].band !== 'EXCLUDE')
    .map(w => ({
      name: w.name,
      tier: weaponModel[w.name].tier,
      band: weaponModel[w.name].band,
      imgSrc: getImageSrc(w, 'weapon'),
      iconFallback: getWeaponIcon(w.weapon_type),
    }));
  const breakdownEntry = breakdownName ? { name: breakdownName, ...(weaponModel[breakdownName] || {}) } : null;

  useEffect(() => {
    setCountdown(formatCronCountdown(getSecondsToNextCron()));
    const id = setInterval(() => setCountdown(formatCronCountdown(getSecondsToNextCron())), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    track('meta_view');
  }, []);

  useEffect(() => {
    async function fetchUsage() {
      try {
        const { count } = await supabase
          .from('site_events')
          .select('*', { count: 'exact', head: true })
          .eq('event_name', 'tierlist_share')
          // site_events is a SHARED multi-game table; scope to Marathon so this Marathon
          // usage counter can't be inflated by another game's tier-list shares (the
          // shared-table-missing-game_slug leak class). Marathon's track() defaults game_slug
          // to 'marathon', so these events carry it.
          .eq('game_slug', 'marathon');
        if (count && count > 0) setUsageCount(count);
      } catch (_) {}
    }
    fetchUsage();
  }, []);

  useEffect(() => {
    setIsMobile(window.innerWidth < 768 || 'ontouchstart' in window);
  }, []);

  useEffect(() => {
    const listParam = searchParams.get('list');
    if (listParam) {
      try {
        const decoded = JSON.parse(atob(listParam));
        setSharedList(decoded);
        setActiveTab('builder');
        const newTiers = { S: [], A: [], B: [], C: [], D: [], F: [] };
        (decoded.items || []).forEach(({ n, t }) => {
          const item = buildPoolItems(weapons, shells, 'everything', '').find(i => i.name === n);
          if (item && newTiers[t]) newTiers[t].push(item);
        });
        setTierItems(newTiers);
        setUnranked([]);
        if (decoded.tag) setRunnerTag(decoded.tag);
      } catch (_) {}
    }
  }, [searchParams]);

  useEffect(() => {
    if (!metaTiers?.length) return;
    // UPDATED May 19, 2026: Source movements from the database trend column
    // (now algorithmically computed in the cron) instead of per-browser
    // localStorage comparison. Every visitor now sees the same movement
    // state, reflecting actual editorial changes rather than browser cache
    // staleness.
    const mv = {};
    metaTiers.forEach(t => {
      if (t.trend === 'up')   mv[t.name] = 'up';
      if (t.trend === 'down') mv[t.name] = 'down';
    });
    setMovements(mv);
    // Toast appears once when the page loads with active movers.
    if (Object.keys(mv).length > 0) {
      setToast(true);
      setTimeout(() => setToast(false), 5000);
    }
  }, [metaTiers]);

  useEffect(() => {
    if (sharedList) return;
    const pool = buildPoolItems(weapons, shells, filter, categoryFilter);
    const placed = new Set(Object.values(tierItems).flat().map(i => i.id));
    setUnranked(pool.filter(i => !placed.has(i.id)));
  }, [filter, categoryFilter, weapons, shells]);

  function moveItem(itemId, sourceZone, destZone) {
    if (sourceZone === destZone) return;
    let item;
    let newUnranked = [...unranked];
    let newTiers = { S: [...tierItems.S], A: [...tierItems.A], B: [...tierItems.B], C: [...tierItems.C], D: [...tierItems.D], F: [...tierItems.F] };

    if (sourceZone === 'unranked') {
      const idx = newUnranked.findIndex(i => i.id === itemId);
      if (idx === -1) return;
      item = newUnranked.splice(idx, 1)[0];
    } else {
      const arr = newTiers[sourceZone];
      const idx = arr.findIndex(i => i.id === itemId);
      if (idx === -1) return;
      item = arr.splice(idx, 1)[0];
    }

    if (destZone === 'unranked') {
      newUnranked.push(item);
    } else {
      newTiers[destZone].push(item);
    }

    setUnranked(newUnranked);
    setTierItems(newTiers);
    setGeneratedImage(null);
    setShareUrl('');
  }

  function resetBuilder() {
    const pool = buildPoolItems(weapons, shells, filter, categoryFilter);
    setUnranked(pool);
    setTierItems({ S: [], A: [], B: [], C: [], D: [], F: [] });
    setGeneratedImage(null);
    setShareUrl('');
    setSharedList(null);
    if (searchParams.get('list')) router.replace('/marathon/meta');
  }

  function onDragStart(e, itemId, sourceZone) {
    dragItem.current = itemId;
    dragSource.current = sourceZone;
    e.dataTransfer.effectAllowed = 'move';
  }

  function onDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }

  function onDrop(e, destZone) {
    e.preventDefault();
    if (dragItem.current) {
      moveItem(dragItem.current, dragSource.current, destZone);
      dragItem.current = null;
      dragSource.current = null;
    }
  }

  function onDragEnd() {
    dragItem.current = null;
    dragSource.current = null;
  }

  function onMobileTap(item, sourceZone) {
    if (!isMobile) return;
    setMobilePickTarget({ item, sourceZone });
  }

  function onMobileAssign(destZone) {
    if (!mobilePickTarget) return;
    moveItem(mobilePickTarget.item.id, mobilePickTarget.sourceZone, destZone);
    setMobilePickTarget(null);
  }

  async function handleGenerate() {
    setIsGenerating(true);
    setGeneratedImage(null);
    try {
      const dataUrl = await generateTierImage(tierItems, runnerTag);
      setGeneratedImage(dataUrl);
      const allPlaced = Object.entries(tierItems).flatMap(([t, items]) =>
        items.map(i => ({ n: i.name, t }))
      );
      const encoded = btoa(JSON.stringify({ tag: runnerTag || 'ANONYMOUS RUNNER', items: allPlaced }));
      setShareUrl(`${window.location.origin}/meta?list=${encoded}`);
    } catch (err) {
      console.error('[generateTierImage] error:', err);
    }
    setIsGenerating(false);
  }

  function handleDownload() {
    if (!generatedImage) return;
    track('tierlist_share');
    const a = document.createElement('a');
    a.href = generatedImage;
    a.download = `marathon-tier-list-${Date.now()}.png`;
    a.click();
  }

  // Banded (By Class) share image: group the live weapon model by band, best-first within band,
  // render + download the branded PNG. Direct download (the live view has no preview-image slot).
  async function handleBandedDownload() {
    const rank = { S: 0, A: 1, B: 2, C: 3, D: 4 };
    const bands = BAND_ORDER.map(key => ({
      key, label: key,
      items: classItems.filter(m => m.band === key && m.tier)
        .sort((a, b) => (rank[a.tier] ?? 9) - (rank[b.tier] ?? 9))
        .map(m => ({ name: m.name, tier: m.tier, src: m.imgSrc })),
    })).filter(b => b.items.length);
    if (!bands.length) return;
    try {
      track('tierlist_share');
      const dataUrl = await generateBandedTierImage(bands);
      const a = document.createElement('a');
      a.href = dataUrl; a.download = `marathon-weapon-tiers-by-class-${Date.now()}.png`; a.click();
    } catch (e) { console.error('[generateBandedTierImage]', e); }
  }

  function handleShareX() {
    const text = `My Marathon weapon tier list 🎯\n\nCreate your own → cyberneticpunks.com/marathon/meta\n\n#Marathon #MarathonGame #MarathonTierList`;
    const url = shareUrl || 'https://cyberneticpunks.com/marathon/meta';
    window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank');
  }

  function handleShareReddit() {
    const title = `My Marathon Tier List — Made with Cybernetic Punks`;
    const url = shareUrl || 'https://cyberneticpunks.com/marathon/meta';
    window.open(`https://www.reddit.com/r/Marathon/submit?title=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`, '_blank');
  }

  function handleCopyLink() {
    const url = shareUrl || window.location.href;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  const placedCount = Object.values(tierItems).flat().length;
  const totalItems = placedCount + unranked.length;

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px 80px', fontFamily: 'system-ui, sans-serif' }}>

      <style>{`
        .meta-tier-row:hover { background: #1e2228 !important; }
        .meta-pill:hover     { background: #22252e !important; }
        .meta-btn:hover      { background: #1e2228 !important; }
        .meta-share-btn:hover { background: rgba(255,255,255,0.05) !important; }
        .meta-name-link:hover { color: #00ff41 !important; }
      `}</style>

      {toast && (
        <div style={{
          position: 'fixed', top: 64, right: 24, zIndex: 9999,
          background: '#1a1d24', border: '1px solid #22252e',
          borderLeft: '3px solid #00ff41',
          borderRadius: 2, padding: '12px 18px',
          fontSize: 10, fontWeight: 700, color: '#00ff41', letterSpacing: 2,
        }}>
          ↑ TIERS UPDATED — {Object.keys(movements).length} CHANGE{Object.keys(movements).length !== 1 ? 'S' : ''}
        </div>
      )}

      {mobilePickTarget && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'rgba(0,0,0,0.85)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 20 }}
          onClick={() => setMobilePickTarget(null)}
        >
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', marginBottom: 6, letterSpacing: 2, fontWeight: 700 }}>
            ASSIGN {mobilePickTarget.item.name.toUpperCase()}
          </div>
          {TIERS.map(t => (
            <button key={t} onClick={e => { e.stopPropagation(); onMobileAssign(t); }} style={{
              width: 280, padding: '14px 0', borderRadius: 2,
              background: TIER_STYLES[t].bg,
              border: '1px solid ' + TIER_STYLES[t].accent + '88',
              color: TIER_STYLES[t].fg, fontSize: 22, fontWeight: 900, letterSpacing: 4,
              cursor: 'pointer', fontFamily: 'inherit',
            }}>
              {t}
            </button>
          ))}
          <button onClick={() => onMobileAssign('unranked')} style={{
            width: 280, padding: '10px 0', borderRadius: 2,
            background: '#1a1d24', border: '1px solid #22252e',
            color: 'rgba(255,255,255,0.4)', fontSize: 10, cursor: 'pointer', letterSpacing: 2, fontFamily: 'inherit',
          }}>
            BACK TO UNRANKED
          </button>
        </div>
      )}

      {/* ══ HEADER ════════════════════════════════════════════ */}
      <section style={{ marginBottom: 28, paddingTop: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#00ff41', boxShadow: '0 0 6px rgba(0,255,65,0.5)' }} />
          <span style={{ fontSize: 10, color: '#00ff41', letterSpacing: 3, fontWeight: 700 }}>LIVE META INTELLIGENCE</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 20, marginBottom: 16 }}>
          <div style={{ flex: 1, minWidth: 300 }}>
            <h1 style={{ fontSize: 'clamp(32px, 4.5vw, 48px)', fontWeight: 900, letterSpacing: '-1px', lineHeight: 1, margin: '0 0 12px', color: '#fff' }}>
              Best Marathon Weapons<br /><span style={{ color: '#00ff41' }}>Weapon Tier List</span>
            </h1>
            <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)', lineHeight: 1.6, maxWidth: 520, margin: 0 }}>
              Every Marathon weapon and Runner Shell ranked by the numbers - which guns are actually winning right now, and the meta behind them. Updated throughout the day.
            </p>
          </div>

          {/* Status card */}
          <div style={{ background: '#1a1d24', border: '1px solid #22252e', borderTop: '2px solid #00ff41', borderRadius: '0 0 3px 3px', padding: '14px 18px', minWidth: 220 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 8 }}>
              <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#00ff41', boxShadow: '0 0 6px rgba(0,255,65,0.5)' }} />
              <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: 2, color: '#00ff41' }}>LIVE</span>
              <div style={{ flex: 1 }} />
              <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.3)', letterSpacing: 1, fontFamily: 'monospace' }}>
                UPDATED {lastUpdated ? hoursAgo(lastUpdated).toUpperCase() : 'PENDING'}
              </span>
            </div>
            <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.2)', letterSpacing: 1.5, fontFamily: 'monospace' }}>
              NEXT CYCLE · <span style={{ color: 'rgba(255,255,255,0.5)' }}>{countdown}</span>
            </div>
            {usageCount && (
              <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #22252e', fontSize: 9, color: 'rgba(255,255,255,0.3)', letterSpacing: 1, fontFamily: 'monospace' }}>
                <span style={{ color: '#00ff41', fontWeight: 700 }}>{usageCount.toLocaleString()}</span> lists shared
              </div>
            )}
          </div>
        </div>

        {/* Share strip */}
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.2)', letterSpacing: 2, fontFamily: 'monospace', marginRight: 4 }}>SHARE</span>
          {[
            { label: 'X',       action: () => window.open('https://x.com/intent/tweet?text=' + encodeURIComponent('Marathon meta tier list updated — check what weapons and shells are winning') + '&url=' + encodeURIComponent('https://cyberneticpunks.com/marathon/meta') + '&hashtags=Marathon,MarathonGame', '_blank') },
            { label: 'REDDIT',  action: () => window.open('https://www.reddit.com/r/Marathon/submit?title=' + encodeURIComponent('Cybernetic Punks Marathon Meta Tier List — Updated ' + (lastUpdated ? hoursAgo(lastUpdated) : 'now')) + '&url=' + encodeURIComponent('https://cyberneticpunks.com/marathon/meta'), '_blank') },
            { label: 'COPY',    action: () => { navigator.clipboard.writeText('https://cyberneticpunks.com/marathon/meta').catch(() => {}); } },
          ].map(btn => (
            <button key={btn.label} className="meta-share-btn" onClick={btn.action} style={{
              fontSize: 9, fontWeight: 700, letterSpacing: 1,
              padding: '5px 12px', borderRadius: 2, cursor: 'pointer',
              background: 'transparent', border: '1px solid #22252e',
              color: 'rgba(255,255,255,0.4)',
              fontFamily: 'inherit', transition: 'background 0.1s',
            }}>
              {btn.label}
            </button>
          ))}
        </div>
      </section>

      {/* ══ STATS STRIP ═══════════════════════════════════════ */}
      <section style={{ marginBottom: 28 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1, background: '#1e2028' }}>
          {[
            { label: 'Weapons Tracked', value: weapons?.length || 0,  color: '#ff2222' },
            { label: 'Shells Ranked',    value: shells?.length  || 0,  color: '#00d4ff' },
            { label: 'Mods Indexed',     value: modCount || 0,         color: '#ff8800' },
            { label: 'Shifts Today',     value: metaShiftsToday,       color: '#00ff41' },
          ].map(stat => (
            <div key={stat.label} style={{
              background: '#1a1d24',
              borderTop: '2px solid ' + stat.color,
              padding: '16px 18px',
            }}>
              <div style={{ fontSize: 28, fontWeight: 900, color: stat.color, lineHeight: 1, letterSpacing: '-1px', marginBottom: 6 }}>
                {stat.value}
              </div>
              <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.3)', letterSpacing: 2, textTransform: 'uppercase', fontWeight: 700 }}>
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ══ TAB BAR ═══════════════════════════════════════════ */}
      <div style={{ display: 'flex', gap: 0, borderBottom: '1px solid #1e2028', marginBottom: 32 }}>
        {[
          { key: 'live',    label: 'LIVE META',     color: '#00ff41' },
          { key: 'builder', label: 'CREATE YOUR OWN', color: '#ff8800' },
        ].map(tab => {
          const active = activeTab === tab.key;
          return (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)} style={{
              padding: '12px 24px', background: 'transparent', border: 'none',
              borderBottom: active ? '2px solid ' + tab.color : '2px solid transparent',
              color: active ? '#fff' : 'rgba(255,255,255,0.3)',
              fontSize: 11, fontWeight: 700, letterSpacing: 2,
              cursor: 'pointer', textTransform: 'uppercase', fontFamily: 'inherit',
              transition: 'color 0.1s',
            }}>
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ══ MODE 1: LIVE TIER LIST ══════════════════════════ */}
      {activeTab === 'live' && (
        <section style={{ marginBottom: 56 }}>

          {/* Sub-filter */}
          <div style={{ display: 'flex', gap: 0, marginBottom: 28, borderBottom: '1px solid #1e2028', width: 'fit-content' }}>
            {[
              { key: 'all',     label: 'ALL' },
              { key: 'weapons', label: 'WEAPONS' },
              { key: 'shells',  label: 'SHELLS' },
            ].map(opt => {
              const isActive = liveFilter === opt.key;
              return (
                <button key={opt.key} onClick={() => setLiveFilter(opt.key)} style={{
                  fontSize: 10, fontWeight: 700, letterSpacing: 2,
                  padding: '8px 18px', background: 'transparent', cursor: 'pointer',
                  border: 'none',
                  borderBottom: isActive ? '2px solid #00ff41' : '2px solid transparent',
                  color: isActive ? '#fff' : 'rgba(255,255,255,0.3)',
                  fontFamily: 'inherit',
                }}>
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* View toggle (weapons only) -- BY TIER (flat, default) vs BY CLASS (band-grouped) */}
          {liveFilter !== 'shells' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
              <div style={{ display: 'inline-flex', border: '1px solid #22252e', borderRadius: 4, overflow: 'hidden' }}>
                {[{ key: 'tier', label: 'BY TIER' }, { key: 'class', label: 'BY CLASS' }].map(v => (
                  <button key={v.key} onClick={() => setLiveView(v.key)} style={{
                    fontSize: 9, fontWeight: 800, letterSpacing: 1.5, padding: '6px 16px', cursor: 'pointer', border: 'none',
                    background: liveView === v.key ? 'rgba(0,255,65,0.1)' : 'transparent',
                    color: liveView === v.key ? '#00ff41' : 'rgba(255,255,255,0.35)', fontFamily: 'inherit',
                  }}>{v.label}</button>
                ))}
              </div>
              {liveView === 'class' && (
                <button onClick={handleBandedDownload} title="Download the branded By-Class tier image" style={{
                  fontSize: 9, fontWeight: 800, letterSpacing: 1.5, padding: '6px 14px', cursor: 'pointer',
                  background: 'transparent', border: '1px solid #22252e', borderRadius: 4,
                  color: 'rgba(255,255,255,0.5)', fontFamily: 'inherit',
                }}>↓ IMAGE</button>
              )}
            </div>
          )}

          {/* Within-class honesty note -- the model tiers WITHIN weapon class */}
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', lineHeight: 1.5, marginBottom: 20, maxWidth: 660 }}>
            Weapon tiers are ranked <strong style={{ color: 'rgba(255,255,255,0.6)' }}>within weapon class</strong> &mdash; an S-tier shotgun is the best shotgun, not necessarily better than an A-tier rifle. Tap any weapon for its stat breakdown.
          </div>

          {metaTiers.length === 0 ? (
            <div style={{ padding: '40px 28px', background: '#1a1d24', border: '1px solid #22252e', borderRadius: 3, textAlign: 'center', marginBottom: 28 }}>
              <div style={{ fontSize: 12, color: '#00ff41', letterSpacing: 3, marginBottom: 8, fontWeight: 700 }}>META AI IS CALIBRATING</div>
              <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.3)', lineHeight: 1.6 }}>
                Tier list populates automatically throughout the day.
              </div>
            </div>
          ) : (liveView === 'class' && liveFilter !== 'shells') ? (
            <ClassBandView
              items={classItems}
              bandOrder={BAND_ORDER}
              bandLabels={BAND_LABELS}
              bandBlurb={BAND_BLURB}
              tiers={['S', 'A', 'B', 'C', 'D']}
              tierStyles={TIER_STYLES}
              onSelect={setBreakdownName}
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              {TIERS.filter(t => t !== 'F').map(tier => {
                const style = TIER_STYLES[tier];
                const allItems = sortedTiers[tier] || [];
                const items = liveFilter === 'all' ? allItems
                  : liveFilter === 'weapons' ? allItems.filter(i => (i.type || '').toLowerCase() === 'weapon')
                  : allItems.filter(i => (i.type || '').toLowerCase() === 'shell');

                return (
                  <div key={tier}>
                    {/* Tier header */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 10 }}>
                      {/* Large tier letter block — the "carved" feeling */}
                      <div style={{
                        background: style.bg,
                        color: style.fg,
                        fontSize: 20, fontWeight: 900, letterSpacing: 1,
                        padding: '6px 14px', borderRadius: 2, minWidth: 40, textAlign: 'center',
                        fontFamily: 'Orbitron, monospace',
                      }}>
                        {tier}
                      </div>
                      <div style={{ fontSize: 10, color: style.accent, letterSpacing: 3, fontWeight: 700 }}>{style.label}</div>
                      <div style={{ flex: 1, height: 1, background: '#1e2028' }} />
                      <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.2)', letterSpacing: 2, fontFamily: 'monospace' }}>
                        {items.length} {items.length === 1 ? 'ENTRY' : 'ENTRIES'}
                      </div>
                    </div>

                    {/* Tier items */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {items.length === 0 ? (
                        <div style={{ padding: '14px 18px', background: '#1a1d24', border: '1px solid #22252e', borderLeft: '3px solid ' + style.accent, borderRadius: 3, fontSize: 10, color: 'rgba(255,255,255,0.15)', letterSpacing: 2, fontFamily: 'monospace' }}>
                          NO {style.label} ENTRIES — AI IS TRACKING
                        </div>
                      ) : items.map((item, i) => {
                        const trend = TREND_DISPLAY[item.trend] || TREND_DISPLAY.stable;
                        const typeKey = (item.type || '').toLowerCase();
                        const typeColor = TYPE_COLORS[typeKey] || '#fff';
                        const shellData = typeKey === 'shell' ? shellMap[item.name.toLowerCase()] : null;
                        const weaponData = typeKey === 'weapon' ? weaponMap[item.name.toLowerCase()] : null;
                        const mv = movements[item.name];
                        const imgSrc = getImageSrc(shellData || weaponData, typeKey);

                        return (
                          <div key={i} className="meta-tier-row"
                            onClick={() => { if (typeKey === 'weapon' && weaponModel[item.name] && !weaponModel[item.name].unrankable) setBreakdownName(item.name); }}
                            style={{
                            background: '#1a1d24', border: '1px solid #22252e',
                            borderLeft: '3px solid ' + style.accent,
                            borderRadius: '0 3px 3px 0', padding: '14px 18px',
                            transition: 'background 0.1s',
                            cursor: (typeKey === 'weapon' && weaponModel[item.name] && !weaponModel[item.name].unrankable) ? 'pointer' : 'default',
                          }}>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap' }}>

                              {/* Image / icon */}
                              <div style={{ width: 52, height: 52, flexShrink: 0, background: '#0e1014', border: '1px solid #22252e', borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                                {imgSrc ? (
                                  <img src={imgSrc} alt={item.name} style={{ width: 46, height: 46, objectFit: 'contain' }} onError={e => { e.target.style.display = 'none'; }} />
                                ) : (
                                  <span style={{ fontSize: 22, color: typeColor, opacity: 0.4 }}>
                                    {typeKey === 'shell' ? (SHELL_SYMBOLS[item.name] || '⬠') : getWeaponIcon(weaponData?.weapon_type)}
                                  </span>
                                )}
                              </div>

                              {/* Info */}
                              <div style={{ flex: 1, minWidth: 200 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                                  {(typeKey === 'weapon' || typeKey === 'shell') ? (
                                    <Link
                                      href={typeKey === 'weapon'
                                        ? '/marathon/weapons/' + entitySlugFor('weapon', item.name)
                                        : '/marathon/shells/' + entitySlugFor('shell', item.name)}
                                      className="meta-name-link"
                                      onClick={e => e.stopPropagation()}
                                      style={{ fontFamily: 'Orbitron, monospace', fontSize: 15, fontWeight: 700, color: '#fff', letterSpacing: 0.5, textDecoration: 'none', transition: 'color 0.1s' }}
                                    >
                                      {item.name}
                                    </Link>
                                  ) : (
                                    <span style={{ fontFamily: 'Orbitron, monospace', fontSize: 15, fontWeight: 700, color: '#fff', letterSpacing: 0.5 }}>{item.name}</span>
                                  )}
                                  <Sep text=" - " />
                                  <span style={{ fontSize: 8, letterSpacing: 2, color: typeColor, background: typeColor + '18', border: '1px solid ' + typeColor + '30', borderRadius: 2, padding: '2px 7px', fontWeight: 700, textTransform: 'uppercase' }}>
                                    {(item.type || '').toUpperCase()}
                                  </span>
                                  {/* Band label -- tiers are ranked WITHIN this class (so an S here means best-in-class) */}
                                  {typeKey === 'weapon' && weaponModel[item.name] && weaponModel[item.name].band ? (
                                    <span style={{ fontSize: 8, letterSpacing: 1.5, color: 'rgba(255,255,255,0.5)', background: 'rgba(255,255,255,0.05)', border: '1px solid #2a2e38', borderRadius: 2, padding: '2px 7px', fontWeight: 700, textTransform: 'uppercase' }}>
                                      {weaponModel[item.name].band} CLASS
                                    </span>
                                  ) : null}
                                  {/* Stats-verification badge -- about the UNDERLYING stats, not the tier.
                                      Rendered from server-passed props (in the SSR HTML, crawlable). */}
                                  {(function() {
                                    const vd = shellData || weaponData;
                                    if (!vd || (vd.verified !== true && vd.verified !== false)) return null;
                                    return vd.verified === true ? (
                                      <span title="Underlying weapon/shell stats verified against the live game (the tier letter is still an editorial call)" style={{ fontSize: 8, letterSpacing: 1.5, color: VERIFIED_COLOR, background: VERIFIED_COLOR + '14', border: '1px solid ' + VERIFIED_COLOR + '30', borderRadius: 2, padding: '2px 7px', fontWeight: 700 }}>&#10003; STATS VERIFIED</span>
                                    ) : (
                                      <span title="Underlying stats not yet verified; the tier is an editorial call" style={{ fontSize: 8, letterSpacing: 1.5, color: UNVERIFIED_COLOR, background: UNVERIFIED_COLOR + '14', border: '1px solid ' + UNVERIFIED_COLOR + '30', borderRadius: 2, padding: '2px 7px', fontWeight: 700 }}>STATS UNVERIFIED</span>
                                    );
                                  })()}
                                  {mv === 'up'   && <span style={{ fontSize: 8, color: '#00ff41', background: 'rgba(0,255,65,0.08)', border: '1px solid rgba(0,255,65,0.2)', borderRadius: 2, padding: '2px 7px', letterSpacing: 1.5, fontWeight: 700 }}>↑ MOVED UP</span>}
                                  {mv === 'down' && <span style={{ fontSize: 8, color: '#ff2222', background: 'rgba(255,34,34,0.08)', border: '1px solid rgba(255,34,34,0.2)', borderRadius: 2, padding: '2px 7px', letterSpacing: 1.5, fontWeight: 700 }}>↓ MOVED DOWN</span>}
                                  {mv === 'new'  && <span style={{ fontSize: 8, color: '#ffd700', background: 'rgba(255,215,0,0.08)', border: '1px solid rgba(255,215,0,0.2)', borderRadius: 2, padding: '2px 7px', letterSpacing: 1.5, fontWeight: 700 }}>★ NEW</span>}
                                  {item.ranked_tier_solo  && <span style={{ fontSize: 8, color: '#9b5de5', background: 'rgba(155,93,229,0.08)', border: '1px solid rgba(155,93,229,0.2)', borderRadius: 2, padding: '2px 7px', letterSpacing: 1.5, fontWeight: 700 }}>SOLO {item.ranked_tier_solo}</span>}
                                  {item.ranked_tier_squad && <span style={{ fontSize: 8, color: '#ffd700', background: 'rgba(255,215,0,0.06)', border: '1px solid rgba(255,215,0,0.2)', borderRadius: 2, padding: '2px 7px', letterSpacing: 1.5, fontWeight: 700 }}>SQUAD {item.ranked_tier_squad}</span>}
                                </div>
                                {item.note && <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', lineHeight: 1.5 }}>{item.note}</div>}
                                {item.ranked_note && <div style={{ fontSize: 11, color: '#9b5de5', marginTop: 3, opacity: 0.8 }}>◎ {item.ranked_note}</div>}

                                {/* Shell stats row */}
                                {shellData && (
                                  <div style={{ display: 'flex', gap: 12, marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.04)', flexWrap: 'wrap' }}>
                                    {shellData.role && <StatInline label="ROLE" value={shellData.role} />}
                                    {shellData.base_health && <StatInline label="HP" value={shellData.base_health} color="#00ff41" />}
                                    {shellData.base_shield && <StatInline label="SHIELD" value={shellData.base_shield} color="#00d4ff" />}
                                    {shellData.prime_ability_name && <StatInline label="PRIME" value={shellData.prime_ability_name} color="#ff8800" />}
                                    {shellData.tactical_ability_name && <StatInline label="TAC" value={shellData.tactical_ability_name} color="#ff8800" />}
                                  </div>
                                )}
                                {/* Weapon stats row with bars */}
                                {weaponData && (
                                  <div style={{ display: 'flex', gap: 12, marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.04)', flexWrap: 'wrap', alignItems: 'center' }}>
                                    {weaponData.weapon_type && <StatInline label="TYPE" value={weaponData.weapon_type} />}
                                    {weaponData.damage && <StatBar label="DMG" value={weaponData.damage} max={maxDamage} color="#ff8800" />}
                                    {weaponData.fire_rate && <StatBar label="RPM" value={weaponData.fire_rate} max={maxFireRate} color="#00d4ff" />}
                                    {weaponData.range_rating && <StatInline label="RANGE" value={weaponData.range_rating} />}
                                    {weaponData.ranked_viable === false && <StatInline label="RANKED" value="AVOID" color="#ff2222" />}
                                  </div>
                                )}
                              </div>

                              {/* Trend */}
                              <div style={{ fontSize: 10, color: trend.color, whiteSpace: 'nowrap', paddingTop: 4, fontWeight: 700, letterSpacing: 1, fontFamily: 'monospace', flexShrink: 0 }}>
                                {trend.label}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Recent posts */}
          {recentPosts?.length > 0 && (
            <div style={{ marginTop: 48 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 3, color: 'rgba(255,255,255,0.2)', textTransform: 'uppercase' }}>Intelligence Briefing</span>
                <div style={{ flex: 1, height: 1, background: '#1e2028' }} />
                <Link href="/marathon/intel/nexus" style={{ fontSize: 9, color: 'rgba(255,255,255,0.3)', textDecoration: 'none', letterSpacing: 1, fontWeight: 700, letterSpacing: 2, fontFamily: 'monospace' }}>VIEW FULL SITREP →</Link>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {recentPosts.map((post, i) => {
                  const editorColor = post.editor === 'CIPHER' ? '#ff2222' : '#00d4ff';
                  return (
                    <Link key={i} href={'/marathon/intel/' + post.slug} style={{
                      display: 'flex', alignItems: 'center', gap: 12,
                      padding: '12px 16px',
                      background: '#1a1d24', border: '1px solid #22252e',
                      borderLeft: '3px solid ' + editorColor + '55',
                      borderRadius: '0 3px 3px 0', textDecoration: 'none',
                      transition: 'background 0.1s',
                    }} className="meta-tier-row">
                      <span style={{ width: 6, height: 6, borderRadius: 1, background: editorColor, flexShrink: 0 }} />
                      <span style={{ fontSize: 9, fontWeight: 700, color: editorColor, width: 60, letterSpacing: 2, flexShrink: 0 }}>{post.editor}</span>
                      <span style={{ flex: 1, fontSize: 13, color: 'rgba(255,255,255,0.75)', fontWeight: 500 }}>{post.headline}</span>
                      <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.2)', letterSpacing: 1, flexShrink: 0, fontFamily: 'monospace' }}>{hoursAgo(post.created_at)}</span>
                      {post.tags?.[0] && (
                        <span style={{ fontSize: 8, color: editorColor, background: editorColor + '15', border: '1px solid ' + editorColor + '25', borderRadius: 2, padding: '2px 7px', flexShrink: 0, letterSpacing: 1.5, fontWeight: 700 }}>{post.tags[0]}</span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Methodology */}
          <div style={{ marginTop: 32, background: '#1a1d24', border: '1px solid #22252e', borderTop: '2px solid #00d4ff', borderRadius: '0 0 3px 3px', padding: '20px 22px' }}>
            <h3 style={{ fontSize: 10, fontWeight: 700, color: '#00d4ff', letterSpacing: 3, marginBottom: 8, margin: 0, textTransform: 'uppercase' }}>How we rank the meta</h3>
            <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.35)', lineHeight: 1.7, margin: '8px 0 0' }}>
              Rankings are generated by our meta-tracking and competitive-analysis AI throughout the day. Data sources include YouTube gameplay analysis, Reddit community sentiment from r/Marathon, and Bungie official communications. Stat overlays are pulled from our verified shell and weapon database. Trends indicate movement over the past 48 hours.
            </p>
          </div>

          {/* Build advisor CTA */}
          <div style={{
            marginTop: 24, background: '#1a1d24', border: '1px solid #22252e',
            borderTop: '2px solid #ff8800', borderRadius: '0 0 3px 3px',
            padding: '22px 24px', display: 'flex', alignItems: 'center',
            justifyContent: 'space-between', flexWrap: 'wrap', gap: 16,
          }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#ff8800', letterSpacing: 2, marginBottom: 6, textTransform: 'uppercase' }}>Not sure what to run?</div>
              <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)', lineHeight: 1.6, maxWidth: 460 }}>
                Our build AI engineers a complete loadout — shell, weapons, mods, cores, and implants — tuned to your playstyle. A custom build takes about a minute.
              </div>
            </div>
            <Link href="/marathon/advisor" style={{
              padding: '11px 22px', background: '#ff8800', color: '#000',
              fontSize: 11, fontWeight: 800, letterSpacing: 1, borderRadius: 2,
              textDecoration: 'none', flexShrink: 0,
            }}>
              GET YOUR BUILD →
            </Link>
          </div>

        </section>
      )}

      {/* ══ MODE 2: BUILDER ══════════════════════════════════ */}
      {activeTab === 'builder' && (
        <section style={{ marginBottom: 56 }}>

          {sharedList && (
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '10px 16px', marginBottom: 16,
              background: '#1a1d24', border: '1px solid #22252e',
              borderLeft: '3px solid #ff8800', borderRadius: '0 3px 3px 0',
            }}>
              <span style={{ fontSize: 10, color: '#ff8800', letterSpacing: 2, fontWeight: 700 }}>
                VIEWING SHARED TIER LIST · {(sharedList.tag || 'ANONYMOUS RUNNER').toUpperCase()}
              </span>
              <button onClick={resetBuilder} style={{
                fontSize: 9, color: '#ff8800', fontWeight: 700,
                background: 'transparent', border: '1px solid #ff880040',
                borderRadius: 2, padding: '5px 11px', cursor: 'pointer', letterSpacing: 1, fontFamily: 'inherit',
              }}>
                CREATE YOUR OWN →
              </button>
            </div>
          )}

          {!sharedList && (
            <>
              {/* What to rank */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.25)', letterSpacing: 3, marginBottom: 8, fontWeight: 700, textTransform: 'uppercase' }}>What are you ranking?</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {[
                    { key: 'weapons',    label: 'ALL WEAPONS' },
                    { key: 'shells',     label: 'SHELLS ONLY' },
                    { key: 'everything', label: 'WEAPONS + SHELLS' },
                    ...weaponTypes.map(t => ({ key: 'category|' + t, label: t })),
                  ].map(opt => {
                    const isCategory = opt.key.startsWith('category|');
                    const filterKey = isCategory ? 'category' : opt.key;
                    const catKey = isCategory ? opt.key.split('|')[1] : '';
                    const active = filter === filterKey && (!isCategory || categoryFilter === catKey);
                    return (
                      <button key={opt.key} onClick={() => { setFilter(filterKey); setCategoryFilter(catKey); setGeneratedImage(null); }} style={{
                        fontSize: 9, fontWeight: 700, letterSpacing: 1.5,
                        padding: '6px 12px', borderRadius: 2, cursor: 'pointer',
                        background: active ? 'rgba(0,255,65,0.1)' : 'transparent',
                        border: '1px solid ' + (active ? 'rgba(0,255,65,0.3)' : '#22252e'),
                        color: active ? '#00ff41' : 'rgba(255,255,255,0.4)',
                        fontFamily: 'inherit',
                      }}>
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Runner tag + actions */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 22, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 240, background: '#1a1d24', border: '1px solid #22252e', borderRadius: 2, padding: '7px 12px' }}>
                  <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.25)', letterSpacing: 2, flexShrink: 0, fontWeight: 700 }}>RUNNER TAG</span>
                  <input
                    value={runnerTag}
                    onChange={e => setRunnerTag(e.target.value)}
                    placeholder="YOUR GAMERTAG"
                    maxLength={32}
                    style={{ flex: 1, background: 'none', border: 'none', outline: 'none', fontSize: 11, color: '#fff', letterSpacing: 1, fontFamily: 'Orbitron, monospace' }}
                  />
                </div>
                <button onClick={resetBuilder} className="meta-btn" style={{
                  fontSize: 9, fontWeight: 700, letterSpacing: 1.5,
                  padding: '8px 14px', borderRadius: 2, cursor: 'pointer',
                  background: 'transparent', border: '1px solid #22252e',
                  color: 'rgba(255,255,255,0.35)', fontFamily: 'inherit',
                }}>RESET</button>
                <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.25)', letterSpacing: 1, fontFamily: 'monospace' }}>
                  {placedCount} / {totalItems} PLACED
                </div>
              </div>
            </>
          )}

          {/* Tier rows */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 22 }}>
            {TIERS.map(tier => {
              const style = TIER_STYLES[tier];
              const items = tierItems[tier] || [];
              return (
                <div key={tier}
                  onDragOver={onDragOver}
                  onDrop={e => onDrop(e, tier)}
                  style={{
                    display: 'flex', alignItems: 'stretch', gap: 0,
                    background: '#1a1d24', border: '1px solid #22252e',
                    borderLeft: '3px solid ' + style.accent,
                    borderRadius: '0 3px 3px 0', minHeight: 60,
                  }}
                >
                  <div style={{
                    width: 48, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: style.bg, color: style.fg,
                  }}>
                    <span style={{ fontFamily: 'Orbitron, monospace', fontSize: 22, fontWeight: 900, letterSpacing: 1 }}>{tier}</span>
                  </div>
                  <div style={{ flex: 1, padding: '10px 12px', display: 'flex', flexWrap: 'wrap', gap: 6, alignContent: 'flex-start' }}>
                    {items.length === 0 && (
                      <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.12)', letterSpacing: 2, alignSelf: 'center', fontWeight: 700, fontFamily: 'monospace' }}>
                        {sharedList ? 'EMPTY' : (isMobile ? 'TAP AN ITEM TO ASSIGN' : 'DRAG ITEMS HERE')}
                      </span>
                    )}
                    {items.map(item => (
                      <TierPill key={item.id} item={item} zone={tier}
                        onDragStart={onDragStart} onDragEnd={onDragEnd}
                        onClick={isMobile ? () => onMobileTap(item, tier) : undefined}
                        draggable={!sharedList}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Unranked pool */}
          {!sharedList && (
            <div style={{ marginBottom: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.3)', letterSpacing: 2, fontWeight: 700, textTransform: 'uppercase' }}>
                  Unranked Pool · {unranked.length} items
                </span>
                <div style={{ flex: 1, height: 1, background: '#1e2028' }} />
                <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.15)', letterSpacing: 1, fontFamily: 'monospace' }}>
                  {isMobile ? 'TAP TO ASSIGN' : 'DRAG INTO TIERS'}
                </span>
              </div>
              <div
                onDragOver={onDragOver}
                onDrop={e => onDrop(e, 'unranked')}
                style={{
                  background: '#0e1014', border: '1px solid #22252e', borderRadius: 3, padding: 10,
                  display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 6,
                  minHeight: 80,
                }}
              >
                {unranked.length === 0 ? (
                  <div style={{ gridColumn: '1 / -1', textAlign: 'center', fontSize: 10, color: '#00ff41', letterSpacing: 2, padding: '16px 0', fontWeight: 700 }}>
                    ALL ITEMS RANKED ✓
                  </div>
                ) : unranked.map(item => (
                  <PoolCard key={item.id} item={item}
                    onDragStart={onDragStart} onDragEnd={onDragEnd}
                    onClick={isMobile ? () => onMobileTap(item, 'unranked') : undefined}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Generate + Share */}
          <div style={{ background: '#1a1d24', border: '1px solid #22252e', borderTop: '2px solid #ff8800', borderRadius: '0 0 3px 3px', padding: '22px 24px' }}>
            <div style={{ fontSize: 10, color: '#ff8800', letterSpacing: 3, marginBottom: 14, fontWeight: 700, textTransform: 'uppercase' }}>
              Generate + Share Your Tier List
            </div>

            {!generatedImage ? (
              <button
                onClick={handleGenerate}
                disabled={isGenerating || placedCount === 0}
                style={{
                  fontSize: 12, fontWeight: 800, letterSpacing: 1.5,
                  padding: '14px 28px', borderRadius: 2, cursor: placedCount === 0 ? 'not-allowed' : 'pointer',
                  background: placedCount === 0 ? '#1e2028' : '#ff8800',
                  color: placedCount === 0 ? 'rgba(255,255,255,0.25)' : '#000',
                  border: placedCount === 0 ? '1px solid #22252e' : 'none',
                  width: '100%', fontFamily: 'inherit',
                }}
              >
                {isGenerating ? 'GENERATING...' : placedCount === 0 ? 'ADD ITEMS TO TIERS FIRST' : 'GENERATE TIER LIST IMAGE'}
              </button>
            ) : (
              <div>
                <img src={generatedImage} alt="Your Marathon Tier List" style={{ width: '100%', borderRadius: 2, marginBottom: 14, border: '1px solid #22252e' }} />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginBottom: 10 }}>
                  {[
                    { label: 'POST TO X',       action: handleShareX,      color: '#fff' },
                    { label: 'POST TO REDDIT',  action: handleShareReddit, color: '#ff4500' },
                    { label: copied ? 'COPIED!' : 'COPY LINK', action: handleCopyLink, color: '#00d4ff' },
                    { label: 'DOWNLOAD',        action: handleDownload,    color: '#00ff41' },
                  ].map(btn => (
                    <button key={btn.label} onClick={btn.action} style={{
                      fontSize: 9, fontWeight: 700, letterSpacing: 1.5,
                      padding: '10px 0', borderRadius: 2, cursor: 'pointer',
                      background: 'transparent', border: '1px solid ' + btn.color + '30',
                      color: btn.color, fontFamily: 'inherit',
                    }}>
                      {btn.label}
                    </button>
                  ))}
                </div>
                {shareUrl && (
                  <div style={{ fontSize: 8, color: 'rgba(255,255,255,0.25)', letterSpacing: 1, wordBreak: 'break-all', background: '#0e1014', border: '1px solid #22252e', borderRadius: 2, padding: '8px 10px', marginBottom: 8, fontFamily: 'monospace' }}>
                    {shareUrl.length > 80 ? shareUrl.slice(0, 80) + '…' : shareUrl}
                  </div>
                )}
                <button onClick={() => { setGeneratedImage(null); setShareUrl(''); }} style={{
                  fontSize: 9, fontWeight: 700, letterSpacing: 1,
                  padding: '7px 14px', borderRadius: 2, cursor: 'pointer',
                  background: 'transparent', border: '1px solid #22252e',
                  color: 'rgba(255,255,255,0.3)', fontFamily: 'inherit',
                }}>
                  ← EDIT TIER LIST
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      <Link href="/" style={{ fontSize: 10, letterSpacing: 2, color: 'rgba(255,255,255,0.2)', textDecoration: 'none', fontFamily: 'monospace', fontWeight: 700 }}>
        ← BACK TO HOME
      </Link>

      {/* Weapon axis-breakdown panel (the transparency moat) -- opens from either view */}
      {breakdownEntry && (
        <AxisBreakdown
          name={breakdownEntry.name}
          tier={breakdownEntry.tier}
          bandLabel={BAND_LABELS[breakdownEntry.band] || breakdownEntry.band}
          axes={breakdownEntry.axes}
          unrankable={breakdownEntry.unrankable}
          firepowerNote={firepowerNoteFor(breakdownEntry.band)}
          accent="#00ff41"
          onClose={() => setBreakdownName(null)}
        />
      )}
    </div>
  );
}

// ─── PILL / CARD COMPONENTS ──────────────────────────────────

function TierPill({ item, zone, onDragStart, onDragEnd, onClick, draggable = true }) {
  const icon = item.kind === 'shell' ? (SHELL_SYMBOLS[item.name] || '⬠') : getWeaponIcon(item.raw?.weapon_type);
  const imgSrc = getImageSrc(item);
  return (
    <div
      className="meta-pill"
      draggable={draggable}
      onDragStart={draggable ? e => onDragStart(e, item.id, zone) : undefined}
      onDragEnd={draggable ? onDragEnd : undefined}
      onClick={onClick}
      title={item.subtext}
      style={{
        display: 'flex', alignItems: 'center', gap: 6,
        padding: '5px 10px', borderRadius: 2,
        background: '#0e1014', border: '1px solid #22252e',
        cursor: draggable ? 'grab' : 'default',
        userSelect: 'none', transition: 'background 0.1s',
      }}
    >
      {imgSrc ? (
        <img src={imgSrc} alt={item.name}
          style={{ width: 24, height: 16, objectFit: 'contain', flexShrink: 0 }}
          onError={e => { e.target.style.display = 'none'; }}
        />
      ) : (
        <span style={{ fontSize: 12, opacity: 0.4, lineHeight: 1 }}>{icon}</span>
      )}
      <span style={{ fontFamily: 'Orbitron, monospace', fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.85)', letterSpacing: 0.5, whiteSpace: 'nowrap' }}>
        {item.name}
      </span>
    </div>
  );
}

function PoolCard({ item, onDragStart, onDragEnd, onClick }) {
  const icon = item.kind === 'shell' ? (SHELL_SYMBOLS[item.name] || '⬠') : getWeaponIcon(item.raw?.weapon_type);
  const imgSrc = getImageSrc(item);
  return (
    <div
      className="meta-pill"
      draggable
      onDragStart={e => onDragStart(e, item.id, 'unranked')}
      onDragEnd={onDragEnd}
      onClick={onClick}
      style={{
        background: '#1a1d24', border: '1px solid #22252e', borderRadius: 2,
        padding: '9px 10px', cursor: 'grab', userSelect: 'none',
        transition: 'background 0.1s',
      }}
    >
      {imgSrc ? (
        <img src={imgSrc} alt={item.name}
          style={{ width: '100%', height: 40, objectFit: 'contain', marginBottom: 5 }}
          onError={e => { e.target.style.display = 'none'; }}
        />
      ) : (
        <div style={{ fontSize: 18, opacity: 0.3, marginBottom: 5, lineHeight: 1 }}>{icon}</div>
      )}
      <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.85)', letterSpacing: 0.5, marginBottom: 3 }}>
        {item.name}
      </div>
      <div style={{ fontSize: 8, color: 'rgba(255,255,255,0.2)', letterSpacing: 1, fontFamily: 'monospace', fontWeight: 700 }}>
        {item.subtext}
      </div>
    </div>
  );
}

function StatInline({ label, value, color }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
      <span style={{ fontSize: 8, color: 'rgba(255,255,255,0.22)', letterSpacing: 1.5, fontWeight: 700, fontFamily: 'monospace' }}>{label}</span>
      <span style={{ fontSize: 10, color: color || 'rgba(255,255,255,0.7)', fontWeight: 700 }}>{value}</span>
    </div>
  );
}

function StatBar({ label, value, max, color }) {
  const pct = Math.min((value / max) * 100, 100);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 100 }}>
      <span style={{ fontSize: 8, color: 'rgba(255,255,255,0.22)', letterSpacing: 1.5, fontWeight: 700, fontFamily: 'monospace' }}>{label}</span>
      <div style={{ width: 40, height: 2, background: 'rgba(255,255,255,0.06)', borderRadius: 1, overflow: 'hidden' }}>
        <div style={{ width: pct + '%', height: '100%', background: color, borderRadius: 1 }} />
      </div>
      <span style={{ fontSize: 10, color, fontWeight: 700, fontFamily: 'monospace' }}>{value}</span>
    </div>
  );
}