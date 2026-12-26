// 26 Dec 2026: the real PVD file starts with a UTF-8 BOM – the header must still be found.
import assert from 'node:assert';
import { parsePvd } from '../../netlify/functions/lib/pvd.mjs';
const head = ['Nosaukums', 'UznemumaRegistracijasNr', 'ObjektaNosaukums', 'ObjektaPvdNr', 'ObjektaAdrese', 'DarbibasVeidaNosaukums'].join('\t');
const row = ['Test SIA', '40003000000', 'Ražotne', '123', 'Rīga, LV-1000', 'Augļu, dārzeņu un pārējo augu izcelsmes produktu ražošana'].join('\t');
assert.doesNotThrow(() => parsePvd('\uFEFF' + head + '\n' + row + '\n'));
console.log('pvdbom ok');
