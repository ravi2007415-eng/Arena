// QR Code Model 2, fixed version 5-L, byte mode, mask 0. A single block
// holds 108 data and 26 parity codewords, enough for a 106-byte profile URL.
function multiply(a: number, b: number) {
  let product = 0;
  while (b) {
    if (b & 1) product ^= a;
    a = (a << 1) ^ (a & 128 ? 0x11d : 0);
    b >>= 1;
  }
  return product;
}

function parity(data: number[]) {
  let generator = [1];
  let root = 1;
  for (let i = 0; i < 26; i++) {
    generator = [...generator, 0].map((v, j) => v ^ multiply(generator[j - 1] ?? 0, root));
    root = multiply(root, 2);
  }
  const remainder = [...data, ...Array<number>(26).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const factor = remainder[i];
    generator.forEach((v, j) => { remainder[i + j] ^= multiply(v, factor); });
  }
  return remainder.slice(-26);
}

export function profileQR(url: string) {
  const bytes = new TextEncoder().encode(url);
  if (bytes.length > 106) return null;
  const data = [0x40 | (bytes.length >> 4)];
  let carry = bytes.length & 15;
  for (const byte of bytes) {
    data.push((carry << 4) | (byte >> 4));
    carry = byte & 15;
  }
  data.push(carry << 4);
  for (let i = 0; data.length < 108; i++) data.push(i % 2 ? 0x11 : 0xec);
  const words = data.concat(parity(data));
  const matrix = Array.from({ length: 37 }, () => Array<number>(37).fill(-1));
  for (let i = 0; i < 37; i++) matrix[i][6] = matrix[6][i] = 1 - i % 2;
  for (const [cx, cy] of [[3, 3], [33, 3], [3, 33], [30, 30]]) {
    const alignment = cx === 30;
    const r = alignment ? 2 : 4;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (!matrix[cy + dy] || matrix[cy + dy][cx + dx] === undefined) continue;
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      matrix[cy + dy][cx + dx] = Number(alignment ? d !== 1 : d !== 2 && d !== 4);
    }
  }
  // Format information, including its second copy and the fixed dark module.
  for (let i = 0; i < 15; i++) {
    const bit = (0x77c4 >> i) & 1;
    if (i < 8) {
      matrix[i < 6 ? i : i + 1][8] = bit;
      matrix[8][36 - i] = bit;
    } else {
      matrix[8][i === 8 ? 7 : 14 - i] = bit;
      matrix[22 + i][8] = bit;
    }
  }
  matrix[29][8] = 1;
  let index = 0;
  let up = true;
  for (let right = 36; right > 0; right -= 2) {
    if (right === 6) right--;
    for (let row = 0; row < 37; row++) {
      const y = up ? 36 - row : row;
      for (const x of [right, right - 1]) {
        if (matrix[y][x] !== -1) continue;
        const bit = ((words[index >> 3] ?? 0) >> (7 - index % 8)) & 1;
        matrix[y][x] = bit ^ Number((x + y) % 2 === 0);
        index++;
      }
    }
    up = !up;
  }
  return matrix;
}
