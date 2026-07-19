var x, y, z, INPUT, Comp, H, W, K, M, n, Block, i, j, T1, T2;

// Describe this function...
function Ch(x, y, z) {
  return ((((x & y) >>> 0) ^ ((((~x) >>> 0) & z) >>> 0)) >>> 0);
}

// Describe this function...
function Maj(x, y, z) {
  return ((((x & y) >>> 0) ^ ((((x & z) >>> 0) ^ ((y & z) >>> 0)) >>> 0)) >>> 0);
}

// Describe this function...
function E0(x) {
  return (((((x >>> 2) | (x << (32 - 2))) >>> 0) ^ (((((x >>> 13) | (x << (32 - 13))) >>> 0) ^ (((x >>> 22) | (x << (32 - 22))) >>> 0)) >>> 0)) >>> 0);
}

// Describe this function...
function E1(x) {
  return (((((x >>> 6) | (x << (32 - 6))) >>> 0) ^ (((((x >>> 11) | (x << (32 - 11))) >>> 0) ^ (((x >>> 25) | (x << (32 - 25))) >>> 0)) >>> 0)) >>> 0);
}

// Describe this function...
function ee0(x) {
  return (((((x >>> 7) | (x << (32 - 7))) >>> 0) ^ (((((x >>> 18) | (x << (32 - 18))) >>> 0) ^ (((x >>> 3)) >>> 0)) >>> 0)) >>> 0);
}

// Describe this function...
function ee1(x) {
  return (((((x >>> 17) | (x << (32 - 17))) >>> 0) ^ (((((x >>> 19) | (x << (32 - 19))) >>> 0) ^ (((x >>> 10)) >>> 0)) >>> 0)) >>> 0);
}

function listsRepeat(value, n) {
  var array = [];
  for (var i = 0; i < n; i++) {
    array[i] = value;
  }
  return array;
}


function sm3PadFast(m){
  var src = (m instanceof Uint8Array)
    ? m
    : (typeof m === 'string'
      ? new TextEncoder().encode(m)
      : (Array.isArray(m) ? Uint8Array.from(m) : Uint8Array.from([])));
  var byteLen = src.length;
  var l = byteLen * 8;
  var currBits = ((byteLen + 1) * 8) % 512;
  var zeroBits = (currBits <= 448) ? (448 - currBits) : (512 - (currBits - 448));
  var outLen = byteLen + 1 + (zeroBits / 8) + 8;
  var out = new Uint8Array(outLen);
  out.set(src);
  out[byteLen] = 0x80;
  var hi = Math.floor(l / 4294967296);
  var lo = l >>> 0;
  out[outLen - 8] = (hi >>> 24) & 0xFF;
  out[outLen - 7] = (hi >>> 16) & 0xFF;
  out[outLen - 6] = (hi >>> 8) & 0xFF;
  out[outLen - 5] = hi & 0xFF;
  out[outLen - 4] = (lo >>> 24) & 0xFF;
  out[outLen - 3] = (lo >>> 16) & 0xFF;
  out[outLen - 2] = (lo >>> 8) & 0xFF;
  out[outLen - 1] = lo & 0xFF;
  return out;
}



function hexNibbleFast(code){
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 65 && code <= 70) return code - 55;
  if (code >= 97 && code <= 102) return code - 87;
  return -1;
}
function hexToBytesFast(hex){
  if (hex instanceof Uint8Array) return hex;
  hex = String(hex).replace(/\s+/g, '');
  if (hex.length % 2 !== 0) throw new Error('hex length must be even');
  var out = new Uint8Array(hex.length / 2);
  for (var i = 0; i < out.length; i++) {
    var hi = hexNibbleFast(hex.charCodeAt(i * 2));
    var lo = hexNibbleFast(hex.charCodeAt(i * 2 + 1));
    if (hi < 0 || lo < 0) throw new Error('invalid hex at position ' + (i * 2));
    out[i] = (hi << 4) | lo;
  }
  return out;
}



function cryptoCountBlocksFast(data, unitBits){
  unitBits = Number(unitBits);
  if (!Number.isInteger(unitBits) || unitBits <= 0) {
    throw new Error('unitBits must be a positive integer');
  }
  var bitLen;
  if (typeof data === 'number') {
    bitLen = Number(data);
  } else if (typeof data === 'bigint') {
    bitLen = Number(data);
  } else if (data instanceof Uint8Array || Array.isArray(data)) {
    bitLen = data.length * 8;
  } else if (typeof data === 'string') {
    bitLen = data.length * 8;
  } else if (data && typeof data.length === 'number') {
    bitLen = Number(data.length) * 8;
  } else {
    throw new Error('unsupported data type for cryptoCountBlocksFast');
  }
  if (!Number.isFinite(bitLen) || bitLen < 0) {
    throw new Error('bit length must be a non-negative finite number');
  }
  return Math.ceil(bitLen / unitBits);
}


// Describe this function...
function Sha256(INPUT) {
  Comp = listsRepeat(0, 8);
  W = listsRepeat(0, 64);
  H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  M = sm3PadFast(hexToBytesFast(INPUT));
  n = cryptoCountBlocksFast(M, 512);
  Block = listsRepeat(0, n);

  // 加速均匀划分五（热路径早返回 + 编译期特化）
  {
    const __mc_partition_input__ = M;
    const __mc_partition_block_count__ = Number(n);
    const __mc_partition_word_bytes__ = Number(64);
    if (!Number.isInteger(__mc_partition_block_count__) || __mc_partition_block_count__ <= 0) {
      throw new Error('partition count must be a positive integer');
    }
    if (!Number.isInteger(__mc_partition_word_bytes__) || __mc_partition_word_bytes__ <= 0) {
      throw new Error('word width must be a positive integer');
    }
    const __mc_partition_target_len__ = __mc_partition_block_count__ * __mc_partition_word_bytes__;

    // SHA-256 常用路径优先：输入本来就是目标长度的 Uint8Array 时，直接完成划分并跳过兼容处理。
    if (__mc_partition_input__ instanceof Uint8Array && __mc_partition_input__.length === __mc_partition_target_len__) {

      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * 64;
        Block[__mc_partition_block_index__] = __mc_partition_input__.subarray(
          __mc_partition_start_offset__,
          __mc_partition_start_offset__ + 64
        );
      }
    } else {
      let __mc_partition_bytes__;

      if (__mc_partition_input__ instanceof Uint8Array) {
        __mc_partition_bytes__ = __mc_partition_input__;
      } else if (Array.isArray(__mc_partition_input__)) {
        __mc_partition_bytes__ = Uint8Array.from(__mc_partition_input__);
      } else if (typeof __mc_partition_input__ === 'string') {
        __mc_partition_bytes__ = new TextEncoder().encode(__mc_partition_input__);
      } else if (typeof __mc_partition_input__ === 'number' || typeof __mc_partition_input__ === 'bigint') {
        let __mc_partition_numeric_value__ = BigInt(__mc_partition_input__ || 0);
        if (__mc_partition_numeric_value__ < 0n) {
          throw new Error('dataIn must be non-negative');
        }
        __mc_partition_bytes__ = new Uint8Array(__mc_partition_target_len__);
        for (let __mc_partition_fill_index__ = __mc_partition_target_len__ - 1; __mc_partition_fill_index__ >= 0; __mc_partition_fill_index__--) {
          __mc_partition_bytes__[__mc_partition_fill_index__] = Number(__mc_partition_numeric_value__ & 0xFFn);
          __mc_partition_numeric_value__ >>= 8n;
        }
        if (__mc_partition_numeric_value__ !== 0n) {
          throw new Error('numeric data exceeds target length');
        }
      } else {
        throw new Error('unsupported dataIn type for fast partition');
      }

      if (__mc_partition_bytes__.length > __mc_partition_target_len__) {
        throw new Error('data length exceeds target length');
      }
      if (__mc_partition_bytes__.length < __mc_partition_target_len__) {
        const __mc_partition_padded_bytes__ = new Uint8Array(__mc_partition_target_len__);
        __mc_partition_padded_bytes__.set(__mc_partition_bytes__, __mc_partition_target_len__ - __mc_partition_bytes__.length);
        __mc_partition_bytes__ = __mc_partition_padded_bytes__;
      }

      for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < __mc_partition_block_count__; __mc_partition_block_index__++) {
        const __mc_partition_start_offset__ = __mc_partition_block_index__ * 64;
        Block[__mc_partition_block_index__] = __mc_partition_bytes__.subarray(
          __mc_partition_start_offset__,
          __mc_partition_start_offset__ + 64
        );
      }
    }
  }
  var i_end = n-1;
  var i_inc = 1;
  if (0 > i_end) {
    i_inc = -i_inc;
  }
  for (i = 0; i_inc >= 0 ? i <= i_end : i >= i_end; i += i_inc) {

    // 加速均匀划分五（热路径早返回 + 编译期特化）
    {
      const __mc_partition_input__ = Block[i];
      const __mc_partition_block_count__ = Number(16);
      const __mc_partition_word_bytes__ = Number(4);
      if (!Number.isInteger(__mc_partition_block_count__) || __mc_partition_block_count__ <= 0) {
        throw new Error('partition count must be a positive integer');
      }
      if (!Number.isInteger(__mc_partition_word_bytes__) || __mc_partition_word_bytes__ <= 0) {
        throw new Error('word width must be a positive integer');
      }
      const __mc_partition_target_len__ = __mc_partition_block_count__ * __mc_partition_word_bytes__;

      // SHA-256 常用路径优先：输入本来就是目标长度的 Uint8Array 时，直接完成划分并跳过兼容处理。
      if (__mc_partition_input__ instanceof Uint8Array && __mc_partition_input__.length === __mc_partition_target_len__) {

        for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < 16; __mc_partition_block_index__++) {
          const __mc_partition_start_offset__ = __mc_partition_block_index__ * 4;
          W[__mc_partition_block_index__] = (
            (__mc_partition_input__[__mc_partition_start_offset__] << 24) |
            (__mc_partition_input__[__mc_partition_start_offset__ + 1] << 16) |
            (__mc_partition_input__[__mc_partition_start_offset__ + 2] << 8) |
            (__mc_partition_input__[__mc_partition_start_offset__ + 3])
          ) >>> 0;
        }
      } else {
        let __mc_partition_bytes__;

        if (__mc_partition_input__ instanceof Uint8Array) {
          __mc_partition_bytes__ = __mc_partition_input__;
        } else if (Array.isArray(__mc_partition_input__)) {
          __mc_partition_bytes__ = Uint8Array.from(__mc_partition_input__);
        } else if (typeof __mc_partition_input__ === 'string') {
          __mc_partition_bytes__ = new TextEncoder().encode(__mc_partition_input__);
        } else if (typeof __mc_partition_input__ === 'number' || typeof __mc_partition_input__ === 'bigint') {
          let __mc_partition_numeric_value__ = BigInt(__mc_partition_input__ || 0);
          if (__mc_partition_numeric_value__ < 0n) {
            throw new Error('dataIn must be non-negative');
          }
          __mc_partition_bytes__ = new Uint8Array(__mc_partition_target_len__);
          for (let __mc_partition_fill_index__ = __mc_partition_target_len__ - 1; __mc_partition_fill_index__ >= 0; __mc_partition_fill_index__--) {
            __mc_partition_bytes__[__mc_partition_fill_index__] = Number(__mc_partition_numeric_value__ & 0xFFn);
            __mc_partition_numeric_value__ >>= 8n;
          }
          if (__mc_partition_numeric_value__ !== 0n) {
            throw new Error('numeric data exceeds target length');
          }
        } else {
          throw new Error('unsupported dataIn type for fast partition');
        }

        if (__mc_partition_bytes__.length > __mc_partition_target_len__) {
          throw new Error('data length exceeds target length');
        }
        if (__mc_partition_bytes__.length < __mc_partition_target_len__) {
          const __mc_partition_padded_bytes__ = new Uint8Array(__mc_partition_target_len__);
          __mc_partition_padded_bytes__.set(__mc_partition_bytes__, __mc_partition_target_len__ - __mc_partition_bytes__.length);
          __mc_partition_bytes__ = __mc_partition_padded_bytes__;
        }

        for (let __mc_partition_block_index__ = 0; __mc_partition_block_index__ < 16; __mc_partition_block_index__++) {
          const __mc_partition_start_offset__ = __mc_partition_block_index__ * 4;
          W[__mc_partition_block_index__] = (
            (__mc_partition_bytes__[__mc_partition_start_offset__] << 24) |
            (__mc_partition_bytes__[__mc_partition_start_offset__ + 1] << 16) |
            (__mc_partition_bytes__[__mc_partition_start_offset__ + 2] << 8) |
            (__mc_partition_bytes__[__mc_partition_start_offset__ + 3])
          ) >>> 0;
        }
      }
    }
    for (j = 16; j <= 63; j++) {
      W[j] = (((ee1(W[j-2]) + W[j-7] + ee0(W[j-15]) + W[j-16]) | 0) >>> 0);
    }
    // 迭代循环
    for (let j = 0; j < 8; j++) {
      Comp[j] = H[j];
    }
    // 迭代循环
    for (let j = 0; j < 64; j++) {
      T1 = (((Comp[7] + E1(Comp[4]) + Ch(Comp[4], Comp[5], Comp[6]) + K[j] + W[j]) | 0) >>> 0);
      T2 = (((E0(Comp[0]) + Maj(Comp[0], Comp[1], Comp[2])) | 0) >>> 0);
      Comp[7] = Comp[6];
      Comp[6] = Comp[5];
      Comp[5] = Comp[4];
      Comp[4] = (((Comp[3] + T1) | 0) >>> 0);
      Comp[3] = Comp[2];
      Comp[2] = Comp[1];
      Comp[1] = Comp[0];
      Comp[0] = (((T1 + T2) | 0) >>> 0);
    }
    // 迭代循环
    for (let j = 0; j < 8; j++) {
      H[j] = (((H[j] + Comp[j]) | 0) >>> 0);
    }
  }
  return H;
}