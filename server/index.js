'use strict';

const http = require('http');
const os = require('os');
const path = require('path');
const express = require('express');
const { Server } = require('socket.io');
const QRCode = require('qrcode');

const { RoomManager } = require('./rooms');
const { performShot, performUseItem } = require('./game');
const {
  sanitizeName,
  normalizeRoomCode,
  isValidRoomCode,
  isValidTarget,
  isValidItem,
  sanitizeToken,
} = require('./validation');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  pingInterval: 10000,
  pingTimeout: 20000,
});

const rooms = new RoomManager();
const CLIENT_DIR = path.join(__dirname, '..', 'client');

function getLanAddresses() {
  const ifaces = os.networkInterfaces();
  const list = [];
  for (const name of Object.keys(ifaces)) {
    for (const net of ifaces[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        list.push({ name, address: net.address });
      }
    }
  }
  // Sort so mobile hotspot & common Wi-Fi ranges appear first
  list.sort((a, b) => {
    const score = (ip) => {
      if (ip.startsWith('172.20.10.')) return 0; // iOS Personal Hotspot
      if (ip.startsWith('192.168.43.')) return 1; // Android Hotspot
      if (ip.startsWith('192.168.137.')) return 2; // Windows Mobile Hotspot
      if (ip.startsWith('192.168.')) return 3;
      if (ip.startsWith('10.')) return 4;
      if (ip.startsWith('172.')) return 5;
      return 6;
    };
    return score(a.address) - score(b.address);
  });
  return list;
}

app.use(express.static(CLIENT_DIR));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.rooms.size, uptime: process.uptime() });
});

app.get('/api/info', (_req, res) => {
  const lans = getLanAddresses();
  const primary = lans[0] ? lans[0].address : 'localhost';
  res.json({
    port: PORT,
    primaryUrl: `http://${primary}:${PORT}`,
    urls: lans.map((l) => `http://${l.address}:${PORT}`),
  });
});

app.get('/api/qr', async (req, res) => {
  const code = normalizeRoomCode(String(req.query.code || ''));
  const originParam = String(req.query.origin || '').trim();
  const lans = getLanAddresses();
  const fallbackBase = `http://${lans[0] ? lans[0].address : 'localhost'}:${PORT}`;

  let base = fallbackBase;
  if (/^https?:\/\/[a-zA-Z0-9.:-]+$/.test(originParam)) {
    if (!originParam.includes('localhost') && !originParam.includes('127.0.0.1')) {
      base = originParam;
    }
  }

  const targetUrl = isValidRoomCode(code) ? `${base}/?join=${code}` : base;
  try {
    const svg = await QRCode.toString(targetUrl, {
      type: 'svg',
      margin: 1,
      width: 180,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#e6dec8',
        light: '#14120f',
      },
    });
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'no-store');
    res.send(svg);
  } catch (err) {
    res.status(500).send('QR error');
  }
});

function broadcastRoomState(room, extraEventName = null, extraPayload = null) {
  for (let seat = 0; seat < 2; seat++) {
    const p = room.players[seat];
    if (p && p.connected && p.socketId) {
      io.to(p.socketId).emit('room:state', rooms.serializeForSeat(room, seat));
      if (extraEventName) {
        io.to(p.socketId).emit(extraEventName, extraPayload);
      }
    }
  }
}

io.on('connection', (socket) => {
  socket.on('room:create', (payload, ack) => {
    try {
      const name = sanitizeName(payload && payload.name, 'PLAYER 1');
      const prev = rooms.getBySocket(socket.id);
      if (prev) {
        rooms.leaveRoom(socket.id);
      }
      const { room, seat, token } = rooms.createRoom(socket.id, name);
      const state = rooms.serializeForSeat(room, seat);
      if (typeof ack === 'function') {
        ack({ ok: true, token, state });
      }
      socket.emit('room:state', state);
    } catch (err) {
      console.error('[room:create]', err);
      if (typeof ack === 'function') ack({ ok: false, error: 'Failed to create room.' });
    }
  });

  socket.on('room:join', (payload, ack) => {
    try {
      const code = normalizeRoomCode(payload && payload.code);
      if (!isValidRoomCode(code)) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: 'Enter a valid 6-character room code.' });
        }
        return;
      }
      const name = sanitizeName(payload && payload.name, 'PLAYER 2');
      const tokenIn = sanitizeToken(payload && payload.token);

      const prev = rooms.getBySocket(socket.id);
      if (prev && prev.room.code !== code) {
        const left = rooms.leaveRoom(socket.id);
        if (left && !left.closed) broadcastRoomState(left.room);
      }

      const res = rooms.joinRoom(code, socket.id, name, tokenIn);
      if (!res.ok) {
        if (typeof ack === 'function') ack(res);
        return;
      }

      const { room, seat, token, reconnected } = res;
      const state = rooms.serializeForSeat(room, seat);
      if (typeof ack === 'function') {
        ack({ ok: true, token, state, reconnected });
      }
      broadcastRoomState(room, reconnected ? 'room:reconnected' : 'room:player_joined', {
        seat,
        name: room.players[seat].name,
      });
    } catch (err) {
      console.error('[room:join]', err);
      if (typeof ack === 'function') ack({ ok: false, error: 'Failed to join room.' });
    }
  });

  socket.on('room:ready', (payload, ack) => {
    try {
      const res = rooms.setReady(socket.id, Boolean(payload && payload.ready));
      if (!res.ok) {
        if (typeof ack === 'function') ack(res);
        return;
      }
      if (typeof ack === 'function') ack({ ok: true, started: res.started });
      broadcastRoomState(res.room, res.started ? 'game:started' : null, res.started ? { load: res.room.game.lastLoad } : null);
    } catch (err) {
      console.error('[room:ready]', err);
      if (typeof ack === 'function') ack({ ok: false, error: 'Could not update ready state.' });
    }
  });

  socket.on('game:shoot', (payload, ack) => {
    try {
      const ref = rooms.getBySocket(socket.id);
      if (!ref || ref.room.status !== 'playing' || !ref.room.game) {
        if (typeof ack === 'function') ack({ ok: false, error: 'No active match.' });
        return;
      }
      const target = payload && payload.target;
      if (!isValidTarget(target)) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Invalid target.' });
        return;
      }

      const { room, seat } = ref;
      const res = performShot(room.game, seat, target, rooms.getNames(room));
      if (!res.ok) {
        if (typeof ack === 'function') ack(res);
        return;
      }
      room.updatedAt = Date.now();
      if (room.game.phase === 'gameover') {
        room.status = 'gameover';
      }

      if (typeof ack === 'function') ack({ ok: true });
      broadcastRoomState(room, 'game:event', res.event);
    } catch (err) {
      console.error('[game:shoot]', err);
      if (typeof ack === 'function') ack({ ok: false, error: 'Shot failed.' });
    }
  });

  socket.on('game:use_item', (payload, ack) => {
    try {
      const ref = rooms.getBySocket(socket.id);
      if (!ref || ref.room.status !== 'playing' || !ref.room.game) {
        if (typeof ack === 'function') ack({ ok: false, error: 'No active match.' });
        return;
      }
      const item = payload && payload.item;
      const itemIndex = payload && payload.itemIndex;
      if (!isValidItem(item)) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Invalid item.' });
        return;
      }

      const { room, seat } = ref;
      const res = performUseItem(room.game, seat, item, itemIndex, rooms.getNames(room));
      if (!res.ok) {
        if (typeof ack === 'function') ack(res);
        return;
      }
      room.updatedAt = Date.now();

      if (typeof ack === 'function') {
        ack({ ok: true, privatePeek: res.privatePeek });
      }
      broadcastRoomState(room, 'game:event', res.event);
      if (res.privatePeek) {
        socket.emit('game:peek', { shell: res.privatePeek });
      }
    } catch (err) {
      console.error('[game:use_item]', err);
      if (typeof ack === 'function') ack({ ok: false, error: 'Item use failed.' });
    }
  });

  socket.on('game:rematch', (_payload, ack) => {
    try {
      const res = rooms.requestRematch(socket.id);
      if (!res.ok) {
        if (typeof ack === 'function') ack(res);
        return;
      }
      if (typeof ack === 'function') ack({ ok: true, restarted: res.restarted });
      broadcastRoomState(res.room, res.restarted ? 'game:restarted' : null);
    } catch (err) {
      console.error('[game:rematch]', err);
      if (typeof ack === 'function') ack({ ok: false, error: 'Rematch failed.' });
    }
  });

  socket.on('room:leave', (_payload, ack) => {
    const res = rooms.leaveRoom(socket.id);
    if (res && !res.closed) {
      if (res.explicitLeave) {
        broadcastRoomState(res.room, 'room:opponent_left', { seat: res.seat });
      } else {
        broadcastRoomState(res.room);
      }
    }
    if (typeof ack === 'function') ack({ ok: true });
  });

  socket.on('disconnect', () => {
    const res = rooms.handleDisconnect(socket.id);
    if (res) {
      broadcastRoomState(res.room, 'room:player_disconnected', { seat: res.seat });
    }
  });
});

setInterval(() => {
  const removed = rooms.cleanup();
  if (removed.length > 0) {
    console.log(`[cleanup] removed ${removed.length} expired room(s): ${removed.join(', ')}`);
  }
}, 15_000).unref();

server.listen(PORT, HOST, () => {
  const lans = getLanAddresses();
  console.log('');
  console.log('==============================================');
  console.log('  BUCKSHOT — 2-Player Multiplayer Server');
  console.log('==============================================');
  console.log(`  Local:   http://localhost:${PORT}`);
  if (lans.length > 0) {
    for (const l of lans) {
      console.log(`  Network: http://${l.address}:${PORT}  (${l.name})`);
    }
  } else {
    console.log('  Network: No external IPv4 interface detected');
  }
  console.log('----------------------------------------------');
  console.log('  Open the Network URL on both phones!');
  console.log('==============================================');
  console.log('');
});
