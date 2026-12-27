import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeBarcodeFromImageData, __internal } from '../public/barcode-decoder.js';

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

function renderEan13Image(code, moduleWidth = 3, height = 60) {
  const first = Number(code[0]);
  const pattern = PARITY[first];
  let bits = '000000000' + '101';
  for (let i = 1; i <= 6; i++) {
    const d = Number(code[i]);
    bits += pattern[i - 1] === 'L' ? L[d] : G[d];
  }
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += R[Number(code[i])];
  bits += '101' + '000000000';

  const width = bits.length * moduleWidth;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const bit = bits[Math.floor(x / moduleWidth)] === '1';
      const val = bit ? 20 : 240;
      const idx = (y * width + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  return { data, width, height };
}

function renderEan8Image(code, moduleWidth = 3, height = 60) {
  let bits = '000000000' + '101';
  for (let i = 0; i < 4; i++) bits += L[Number(code[i])];
  bits += '01010';
  for (let i = 4; i < 8; i++) bits += R[Number(code[i])];
  bits += '101' + '000000000';

  const width = bits.length * moduleWidth;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const bit = bits[Math.floor(x / moduleWidth)] === '1';
      const val = bit ? 15 : 245;
      const idx = (y * width + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  return { data, width, height };
}

test('verifyEanChecksum validates EAN-13 and EAN-8 checksums', () => {
  assert.equal(__internal.verifyEanChecksum('3017620422003'), true);
  assert.equal(__internal.verifyEanChecksum('6260123456788'), false);
  assert.equal(__internal.verifyEanChecksum('96385074'), true);
  assert.equal(__internal.verifyEanChecksum('96385075'), false);
});

test('decodeBarcodeFromImageData decodes synthetic EAN-13 and EAN-8 barcodes offline', () => {
  assert.equal(decodeBarcodeFromImageData(renderEan13Image('3017620422003', 3)), '3017620422003');
  assert.equal(decodeBarcodeFromImageData(renderEan13Image('4006381333931', 2)), '4006381333931');
  assert.equal(decodeBarcodeFromImageData(renderEan8Image('96385074', 3)), '96385074');
});
