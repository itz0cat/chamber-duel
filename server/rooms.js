'use strict';

const crypto = require('crypto');
const { createInitialGameState, serializeGameForSeat } = require('./game');

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DISCONNECT_GRACE_MS = 60_000;
const STALE_ROOM_MS = 2 * 60 * 60 * 1000;

class RoomManager {
  constructor() {
    this.rooms = new Map(); // code -> room
    this.socketIndex = new Map(); // socketId -> { code, seat }
  }

  generateCode() {
    for (let attempt = 0; attempt < 100; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += CODE_CHARS[crypto.randomInt(0, CODE_CHARS.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('Could not generate unique room code.');
  }

  generateToken() {
    return crypto.randomBytes(16).toString('base64url');
  }

  createRoom(socketId, name) {
    const code = this.generateCode();
    const token = this.generateToken();
    const now = Date.now();
    const room = {
      code,
      status: 'waiting', // 'waiting' | 'playing' | 'gameover'
      createdAt: now,
      updatedAt: now,
      lastStarter: 0,
      players: [
        {
          seat: 0,
          name: name || 'PLAYER 1',
          token,
          socketId,
          connected: true,
          ready: false,
          disconnectedAt: null,
        },
        null,
      ],
      game: null,
    };
    this.rooms.set(code, room);
    this.socketIndex.set(socketId, { code, seat: 0 });
    return { room, seat: 0, token };
  }

  joinRoom(code, socketId, name, providedToken) {
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'Room not found. Check the 6-character code.' };
    }

    // Reconnect by token
    if (providedToken) {
      const existingSeat = room.players.findIndex((p) => p && p.token === providedToken);
      if (existingSeat !== -1) {
        const player = room.players[existingSeat];
        if (player.socketId && player.socketId !== socketId) {
          this.socketIndex.delete(player.socketId);
        }
        player.socketId = socketId;
        player.connected = true;
        player.disconnectedAt = null;
        if (name) player.name = name;
        room.updatedAt = Date.now();
        this.socketIndex.set(socketId, { code, seat: existingSeat });
        return { ok: true, room, seat: existingSeat, token: player.token, reconnected: true };
      }
    }

    // Normal join as Player 2
    if (room.players[1] !== null) {
      return { ok: false, error: 'Room is full (2/2 players).' };
    }

    const token = this.generateToken();
    room.players[1] = {
      seat: 1,
      name: name || 'PLAYER 2',
      token,
      socketId,
      connected: true,
      ready: false,
      disconnectedAt: null,
    };
    room.updatedAt = Date.now();
    this.socketIndex.set(socketId, { code, seat: 1 });
    return { ok: true, room, seat: 1, token, reconnected: false };
  }

  setReady(socketId, ready) {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return { ok: false, error: 'Not in a room.' };
    const room = this.rooms.get(ref.code);
    if (!room) return { ok: false, error: 'Room no longer exists.' };
    if (room.status !== 'waiting') return { ok: false, error: 'Match already started.' };

    const player = room.players[ref.seat];
    if (!player) return { ok: false, error: 'Player seat invalid.' };
    player.ready = Boolean(ready);
    room.updatedAt = Date.now();

    const bothPresent = room.players[0] && room.players[1];
    const bothConnected = bothPresent && room.players[0].connected && room.players[1].connected;
    const bothReady = bothConnected && room.players[0].ready && room.players[1].ready;

    let started = false;
    if (bothReady) {
      room.status = 'playing';
      room.lastStarter = 0;
      room.game = createInitialGameState(0);
      started = true;
    }

    return { ok: true, room, started };
  }

  requestRematch(socketId) {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return { ok: false, error: 'Not in a room.' };
    const room = this.rooms.get(ref.code);
    if (!room || !room.game) return { ok: false, error: 'No active match.' };
    if (room.game.phase !== 'gameover') return { ok: false, error: 'Match has not ended yet.' };

    room.game.rematchReady[ref.seat] = true;
    room.updatedAt = Date.now();

    let restarted = false;
    if (room.game.rematchReady[0] && room.game.rematchReady[1]) {
      room.lastStarter = 1 - room.lastStarter;
      room.game = createInitialGameState(room.lastStarter);
      room.status = 'playing';
      restarted = true;
    }
    return { ok: true, room, restarted };
  }

  getBySocket(socketId) {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return null;
    const room = this.rooms.get(ref.code);
    if (!room) {
      this.socketIndex.delete(socketId);
      return null;
    }
    return { room, seat: ref.seat };
  }

  leaveRoom(socketId) {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return null;
    this.socketIndex.delete(socketId);
    const room = this.rooms.get(ref.code);
    if (!room) return null;

    if (room.status === 'waiting') {
      if (ref.seat === 0) {
        // Host left waiting room: close room
        if (room.players[1] && room.players[1].socketId) {
          this.socketIndex.delete(room.players[1].socketId);
        }
        this.rooms.delete(room.code);
        return { room, closed: true, seat: ref.seat };
      } else {
        room.players[1] = null;
        if (room.players[0]) room.players[0].ready = false;
        room.updatedAt = Date.now();
        return { room, closed: false, seat: ref.seat };
      }
    }

    // During playing/gameover, treat as explicit leave -> opponent wins/room closes after notify
    const player = room.players[ref.seat];
    if (player) {
      player.connected = false;
      player.socketId = null;
      player.disconnectedAt = Date.now();
    }
    room.updatedAt = Date.now();
    return { room, closed: false, seat: ref.seat, explicitLeave: true };
  }

  handleDisconnect(socketId) {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return null;
    this.socketIndex.delete(socketId);
    const room = this.rooms.get(ref.code);
    if (!room) return null;

    const player = room.players[ref.seat];
    if (player && player.socketId === socketId) {
      player.connected = false;
      player.socketId = null;
      player.disconnectedAt = Date.now();
      room.updatedAt = Date.now();
    }
    return { room, seat: ref.seat };
  }

  cleanup() {
    const now = Date.now();
    const expired = [];
    for (const [code, room] of this.rooms.entries()) {
      const p0 = room.players[0];
      const p1 = room.players[1];
      const anyConnected = (p0 && p0.connected) || (p1 && p1.connected);
      if (!anyConnected && now - room.updatedAt > DISCONNECT_GRACE_MS) {
        expired.push(code);
        this.rooms.delete(code);
        continue;
      }
      if (now - room.updatedAt > STALE_ROOM_MS) {
        expired.push(code);
        for (const p of room.players) {
          if (p && p.socketId) this.socketIndex.delete(p.socketId);
        }
        this.rooms.delete(code);
      }
    }
    return expired;
  }

  getNames(room) {
    return [
      room.players[0] ? room.players[0].name : 'PLAYER 1',
      room.players[1] ? room.players[1].name : 'PLAYER 2',
    ];
  }

  serializeForSeat(room, seat) {
    return {
      code: room.code,
      status: room.status,
      youSeat: seat,
      players: room.players.map((p) =>
        p
          ? {
              seat: p.seat,
              name: p.name,
              connected: p.connected,
              ready: p.ready,
            }
          : null
      ),
      game: room.game ? serializeGameForSeat(room.game, seat) : null,
    };
  }
}

module.exports = { RoomManager, DISCONNECT_GRACE_MS };
