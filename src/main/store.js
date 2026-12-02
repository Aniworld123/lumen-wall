/* LumenWall - persistent state storage */
'use strict';
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

let filePath = null;

function getPath() {
  if (!filePath) {
    filePath = path.join(app.getPath('userData'), 'lumenwall-state.json');
  }
  return filePath;
}

function read() {
  try {
    const raw = fs.readFileSync(getPath(), 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    return null;
  }
}

let pending = null;
function write(state) {
  // debounce so rapid slider moves do not hammer the disk
  pending = state;
  if (write._t) clearTimeout(write._t);
  write._t = setTimeout(flush, 400);
  return true;
}

function flush() {
  if (!pending) return false;
  try {
    const target = getPath();
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const tmp = target + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(pending, null, 2), 'utf8');
    fs.renameSync(tmp, target);
    pending = null;
    return true;
  } catch (err) {
    console.error('[store] write failed', err);
    return false;
  }
}

function location() {
  return getPath();
}

module.exports = { read, write, flush, location };
