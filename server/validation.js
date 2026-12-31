'use strict';

const ROOM_CODE_RE = /^[A-Z2-9]{6}$/;
const VALID_TARGETS = new Set(['opponent', 'self']);
const VALID_ITEMS = new Set([
  'magnifying_glass',
  'cigarettes',
  'handcuffs',
  'beer',
  'saw',
]);

function sanitizeName(raw, fallback = 'PLAYER') {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 14)
    .toUpperCase();
  return cleaned || fallback;
}

function normalizeRoomCode(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function isValidRoomCode(code) {
  return ROOM_CODE_RE.test(code);
}

function isValidTarget(target) {
  return VALID_TARGETS.has(target);
}

function isValidItem(item) {
  return VALID_ITEMS.has(item);
}

function sanitizeToken(raw) {
  if (typeof raw !== 'string') return '';
  const t = raw.trim();
  if (t.length < 8 || t.length > 64) return '';
  return /^[a-zA-Z0-9_-]+$/.test(t) ? t : '';
}

module.exports = {
  VALID_ITEMS,
  sanitizeName,
  normalizeRoomCode,
  isValidRoomCode,
  isValidTarget,
  isValidItem,
  sanitizeToken,
};
