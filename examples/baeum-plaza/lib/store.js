// data/ 폴더의 JSON 파일 읽고 쓰기. 쓸 때는 임시 파일에 쓴 뒤 이름을 바꾼다(중간에 꺼져도 파일이 깨지지 않게).
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DATA = process.env.DATA_DIR || path.join(ROOT, 'data');
const SEED = path.join(ROOT, 'seed');
const cache = new Map();

fs.mkdirSync(DATA, { recursive: true });

function file(name) { return path.join(DATA, name); }

function read(name, fallback) {
  if (cache.has(name)) return cache.get(name);
  let value = fallback;
  try { value = JSON.parse(fs.readFileSync(file(name), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  cache.set(name, value);
  return value;
}

function write(name, value) {
  const tmp = file(name) + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file(name));
  cache.set(name, value);
}

function exists(name) { return fs.existsSync(file(name)); }

// seed/의 파일을 data/로 가져온다. 파일마다 data/에 없을 때만(뒤 단계에서 더한 seed 파일도 들어오게).
function seed(name, transform) {
  if (exists(name)) return false;
  const src = path.join(SEED, name);
  if (!fs.existsSync(src)) return false;
  let value = JSON.parse(fs.readFileSync(src, 'utf8').replace(/^﻿/, ''));
  if (transform) value = transform(value);
  write(name, value);
  console.log('seed → data:', name);
  return true;
}

function newId(prefix) { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

module.exports = { read, write, exists, seed, newId, DATA };
