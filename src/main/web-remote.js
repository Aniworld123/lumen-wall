/*
 * LumenWall - phone / tablet web remote
 * A dependency-free HTTP + Server-Sent-Events server that exposes a touch
 * friendly remote control page to any device on the same network.
 *
 * No electron imports on purpose: this module is unit tested in plain node.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { URL } = require('url');

function lanAddresses() {
  const out = [];
  let ifaces = {};
  try {
    ifaces = os.networkInterfaces();
  } catch (err) {
    return out;
  }
  Object.keys(ifaces).forEach((name) => {
    (ifaces[name] || []).forEach((i) => {
      if (i.family === 'IPv4' && !i.internal) out.push(i.address);
    });
  });
  return out;
}

class WebRemote {
  /**
   * @param {object} opts
   * @param {function} opts.onCommand  receives {type, ...} commands from the phone
   * @param {number}   opts.port       listening port (default 7801)
   * @param {string}   opts.pin        optional access code
   */
  constructor(opts = {}) {
    this.onCommand = opts.onCommand || (() => {});
    this.port = Number(opts.port) || 7801;
    this.pin = String(opts.pin || '');
    this.state = null;
    this.clients = new Set();
    this.server = null;
    this.heartbeat = null;
    this.pagePath = opts.pagePath || path.join(__dirname, 'remote-page.html');
    this.startedAt = 0;
  }

  get running() {
    return !!this.server;
  }

  urls() {
    return lanAddresses().map((ip) => `http://${ip}:${this.port}/`);
  }

  info() {
    return {
      enabled: this.running,
      port: this.port,
      pin: this.pin,
      urls: this.urls()
    };
  }

  /** Reconcile settings coming from the app state. */
  configure({ enabled, port, pin, state } = {}) {
    if (state !== undefined) this.state = state;
    const nextPort = Number(port) || this.port;
    const nextPin = pin == null ? this.pin : String(pin);
    const wantRunning = enabled !== false && enabled !== undefined;

    if (!wantRunning) {
      this.stop();
      return this.info();
    }
    if (this.running && nextPort === this.port && nextPin === this.pin) {
      this.broadcast();
      return this.info();
    }
    this.stop();
    this.port = nextPort;
    this.pin = nextPin;
    this.start();
    return this.info();
  }

  setState(state) {
    this.state = state;
    this.broadcast();
  }

  start() {
    if (this.server) return this;
    this.server = http.createServer((req, res) => this._handle(req, res));
    this.server.on('error', (err) => {
      console.error('[web-remote] server error', err.message);
      this.server = null;
    });
    this.server.listen(this.port, '0.0.0.0', () => {
      this.startedAt = Date.now();
      console.log(`[web-remote] listening on ${this.urls().join(', ') || `port ${this.port}`}`);
    });
    this.heartbeat = setInterval(() => this._ping(), 20000);
    if (this.heartbeat.unref) this.heartbeat.unref();
    return this;
  }

  stop() {
    if (this.heartbeat) {
      clearInterval(this.heartbeat);
      this.heartbeat = null;
    }
    this.clients.forEach((res) => {
      try {
        res.end();
      } catch (e) {
        /* ignore */
      }
    });
    this.clients.clear();
    if (this.server) {
      try {
        this.server.close();
      } catch (e) {
        /* ignore */
      }
      this.server = null;
    }
    return this;
  }

  broadcast() {
    if (!this.clients.size) return;
    const payload = `data: ${JSON.stringify(this._publicState())}\n\n`;
    this.clients.forEach((res) => {
      try {
        res.write(payload);
      } catch (e) {
        this.clients.delete(res);
      }
    });
  }

  _ping() {
    this.clients.forEach((res) => {
      try {
        res.write(': ping\n\n');
      } catch (e) {
        this.clients.delete(res);
      }
    });
  }

  /** Trim the state down to what a remote needs. */
  _publicState() {
    const s = this.state || {};
    const scenes = (s.scenes || []).map((sc) => ({ id: sc.id, name: sc.name, layers: (sc.layers || []).length }));
    const playlist = s.playlist || {};
    const item = (playlist.items || [])[playlist.index || 0];
    return {
      activeSceneId: s.activeSceneId,
      previewSceneId: s.previewSceneId || null,
      blackout: !!s.blackout,
      freeze: !!s.freeze,
      lang: s.lang,
      scenes,
      macros: (s.macros || []).map((m) => ({ id: m.id, name: m.name })),
      outputs: (s.screens || []).map((o) => ({ id: o.id, name: o.name, enabled: !!o.enabled, brightness: o.brightness })),
      playlist: {
        playing: !!playlist.playing,
        index: playlist.index || 0,
        loop: playlist.loop !== false,
        length: (playlist.items || []).length,
        current: item ? { sceneId: item.sceneId, duration: item.duration } : null
      }
    };
  }

  _authorized(req, url) {
    if (!this.pin) return true;
    const given = req.headers['x-lumenwall-pin'] || url.searchParams.get('pin') || '';
    return String(given) === String(this.pin);
  }

  _handle(req, res) {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'content-type, x-lumenwall-pin');

    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
      res.writeHead(204);
      res.end();
      return;
    }

    if (pathname === '/' || pathname === '/index.html') {
      this._servePage(res);
      return;
    }

    if (pathname === '/api/state') {
      if (!this._authorized(req, url)) return this._deny(res);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(this._publicState()));
      return;
    }

    if (pathname === '/events') {
      if (!this._authorized(req, url)) return this._deny(res);
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-store',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no'
      });
      res.write(`retry: 3000\n\n`);
      res.write(`data: ${JSON.stringify(this._publicState())}\n\n`);
      this.clients.add(res);
      req.on('close', () => this.clients.delete(res));
      return;
    }

    // tally + status for hardware controllers (Stream Deck, Bitfocus-style tools, scripts)
    if (pathname === '/api/tally') {
      const st = this._publicState();
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({
        program: st.activeSceneId || null,
        preview: st.previewSceneId || null,
        blackout: !!st.blackout,
        freeze: !!st.freeze,
        recording: false,
        scenes: st.scenes,
        outputs: st.outputs
      }));
      return;
    }

    if (pathname === '/api/ping') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, name: 'LumenWall', pinRequired: !!this.pin }));
      return;
    }

    if (pathname === '/command' && req.method === 'POST') {
      if (!this._authorized(req, url)) return this._deny(res);
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
        if (body.length > 1e6) req.destroy();
      });
      req.on('end', () => {
        let command = null;
        try {
          command = JSON.parse(body || '{}');
        } catch (err) {
          command = null;
        }
        if (!command || !command.type) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'bad-command' }));
          return;
        }
        try {
          this.onCommand(command);
        } catch (err) {
          console.error('[web-remote] command failed', err.message);
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      });
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }

  _deny(res) {
    res.writeHead(401, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: false, error: 'pin-required' }));
  }

  _servePage(res) {
    fs.readFile(this.pagePath, 'utf8', (err, html) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('remote page missing');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(html);
    });
  }
}

module.exports = { WebRemote, lanAddresses };
