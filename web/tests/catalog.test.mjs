import assert from 'node:assert/strict'
import test from 'node:test'
import { localizeCatalogText } from '../src/lib/catalogLocale.js'

test('sabotage, packs and group goals use localized display text',()=>{
  for(const [tr,en] of [['Dondur','Freeze'],['Sis','Fog'],['Sabotaj Paketi','Sabotage Package'],['1.000 Altın','1,000 Gold'],['Birlikte 30','30 Together']]) {
    assert.equal(localizeCatalogText(tr,'en'),en);
    assert.equal(localizeCatalogText(tr,'tr'),tr);
  }
});
