// 图片压缩/格式转换核心逻辑（纯函数，可在 Node 自测）
(function (root) {
  'use strict';

  var FORMATS = {
    jpeg: { mime: 'image/jpeg', ext: 'jpg', label: 'JPG', lossy: true },
    png: { mime: 'image/png', ext: 'png', label: 'PNG', lossy: false },
    webp: { mime: 'image/webp', ext: 'webp', label: 'WebP', lossy: true }
  };

  function formatBytes(n) {
    if (!isFinite(n) || n < 0) return '-';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1024 / 1024).toFixed(2) + ' MB';
  }

  // 按最大边长等比缩放；maxSide 为 0/空表示不缩放；不放大
  function targetDims(w, h, maxSide) {
    w = Math.round(w); h = Math.round(h);
    if (!maxSide || maxSide <= 0) return { width: w, height: h };
    var longest = Math.max(w, h);
    if (longest <= maxSide) return { width: w, height: h };
    var s = maxSide / longest;
    return { width: Math.max(1, Math.round(w * s)), height: Math.max(1, Math.round(h * s)) };
  }

  function outputName(originalName, formatKey) {
    var fmt = FORMATS[formatKey] || FORMATS.jpeg;
    var base = String(originalName || 'image').replace(/\.[^.]+$/, '');
    if (!base) base = 'image';
    return base + '-compressed.' + fmt.ext;
  }

  function savingsPct(before, after) {
    if (!before || before <= 0) return 0;
    return Math.round((1 - after / before) * 100);
  }

  // 目标体积模式下下一轮质量（二分）：返回 null 表示已收敛
  function nextQuality(lo, hi, size, targetBytes) {
    if (hi - lo <= 0.02) return null;
    var mid = (lo + hi) / 2;
    if (size > targetBytes) return { lo: lo, hi: mid, quality: (lo + mid) / 2 };
    return { lo: mid, hi: hi, quality: (mid + hi) / 2 };
  }

  // ZIP（store 无压缩）打包，files: [{name, data:Uint8Array}]
  var CRC_TABLE = null;
  function crc32(bytes) {
    if (!CRC_TABLE) {
      CRC_TABLE = new Int32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        CRC_TABLE[n] = c;
      }
    }
    var crc = -1;
    for (var i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ bytes[i]) & 0xFF];
    return (crc ^ -1) >>> 0;
  }

  function buildZip(files) {
    var enc = new TextEncoder();
    var chunks = [], central = [], offset = 0;
    files.forEach(function (f) {
      var nameBytes = enc.encode(f.name);
      var crc = crc32(f.data);
      var local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x0800, true); // UTF-8 文件名
      local.setUint16(8, 0, true);      // store
      local.setUint32(14, crc, true);
      local.setUint32(18, f.data.length, true);
      local.setUint32(22, f.data.length, true);
      local.setUint16(26, nameBytes.length, true);
      chunks.push(new Uint8Array(local.buffer), nameBytes, f.data);

      var cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true);
      cen.setUint16(4, 20, true);
      cen.setUint16(6, 20, true);
      cen.setUint16(8, 0x0800, true);
      cen.setUint16(10, 0, true);
      cen.setUint32(16, crc, true);
      cen.setUint32(20, f.data.length, true);
      cen.setUint32(24, f.data.length, true);
      cen.setUint16(28, nameBytes.length, true);
      cen.setUint32(42, offset, true);
      central.push(new Uint8Array(cen.buffer), nameBytes);
      offset += 30 + nameBytes.length + f.data.length;
    });
    var centralSize = central.reduce(function (s, c) { return s + c.length; }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);
    return new Blob(chunks.concat(central, [new Uint8Array(end.buffer)]), { type: 'application/zip' });
  }

  var api = { FORMATS: FORMATS, formatBytes: formatBytes, targetDims: targetDims,
    outputName: outputName, savingsPct: savingsPct, nextQuality: nextQuality,
    crc32: crc32, buildZip: buildZip };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ImageCompressCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
