/*
 * LumenWall - network pixel output
 * Sends raw RGB frames to LED processors.
 *   - DDP  (Distributed Display Protocol)  : simple, best for large pixel walls
 *   - Art-Net (ArtDMX)                    : DMX universes, 170 RGB pixels per universe
 * Experimental module: always double check against your processor's documentation.
 */
'use strict';
const dgram = require('dgram');

const ARTNET_PORT = 6454;
const DDP_PORT = 4048;
const ARTNET_HEADER = Buffer.from('Art-Net\0', 'ascii');

class NetworkOutput {
  constructor() {
    this.socket = dgram.createSocket({ type: 'udp4' });
    this.socket.on('error', (err) => console.error('[net] socket error', err));
    this.socket.bind(() => {
      try {
        this.socket.setBroadcast(true);
      } catch (e) {
        /* broadcast is optional */
      }
    });
    this.seq = 0;
    this.stats = { frames: 0, bytes: 0, lastAt: 0 };
  }

  static artnetUniverses(width, height) {
    const channels = width * height * 3;
    return Math.ceil(channels / 512) || 1;
  }

  /** Send one RGB frame (Buffer/Uint8Array length = width*height*3). */
  sendFrame(opts) {
    const {
      protocol = 'ddp',
      host,
      port,
      width,
      height,
      data,
      universe = 0
    } = opts || {};
    if (!host || !data || !width || !height) return false;
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
    const expected = width * height * 3;
    if (buf.length < expected) return false;

    this.seq = (this.seq + 1) % 65536;
    try {
      if (protocol === 'artnet') {
        this._sendArtNet(host, port || ARTNET_PORT, universe, buf, expected);
      } else {
        this._sendDDP(host, port || DDP_PORT, buf, expected);
      }
      this.stats.frames += 1;
      this.stats.bytes += expected;
      this.stats.lastAt = Date.now();
      return true;
    } catch (err) {
      console.error('[net] send failed', err.message);
      return false;
    }
  }

  _sendDDP(host, port, rgb, len) {
    // DDP header: flags, sequence, type, id, offset(4), length(2)
    const packet = Buffer.allocUnsafe(10 + len);
    packet[0] = 0x41; // version 1, push
    packet[1] = this.seq & 0xff;
    packet[2] = 0x01; // RGB, 8 bit
    packet[3] = 0x01; // display 1
    packet.writeUInt32BE(0, 4);
    packet.writeUInt16BE(len, 8);
    rgb.copy(packet, 10, 0, len);
    this.socket.send(packet, port, host);
  }

  _sendArtNet(host, port, startUniverse, rgb, totalChannels) {
    const universes = Math.ceil(totalChannels / 512);
    const maxPerPacket = 170 * 3;
    for (let u = 0; u < universes; u++) {
      const start = u * maxPerPacket;
      const sliceLen = Math.min(maxPerPacket, totalChannels - start);
      const packet = Buffer.alloc(18 + 512);
      ARTNET_HEADER.copy(packet, 0);
      packet.writeUInt16LE(0x5000, 8); // OpDmx
      packet.writeUInt16BE(14, 10); // protocol version
      packet[12] = this.seq & 0xff; // sequence
      packet[13] = 0; // physical
      packet.writeUInt16LE((startUniverse + u) & 0x7fff, 14); // sub-uni + universe
      packet.writeUInt16BE(512, 16); // length
      rgb.copy(packet, 18, start, start + sliceLen);
      this.socket.send(packet, port, host);
    }
  }
}

module.exports = { NetworkOutput, ARTNET_PORT, DDP_PORT };
