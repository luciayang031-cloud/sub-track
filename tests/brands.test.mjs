import {test} from 'node:test';
import assert from 'node:assert/strict';
import {brandKey} from '../src/app/brands.ts';
test('Lysn aliases, member labels and distinct Bubble apps',()=>{
  for(const name of ['LYSN','Lysn - Riku','lysn泡泡','泡泡','泡泡（陆）','DearU Bubble','bubble','리슨','SM 泡泡'])assert.equal(brandKey(name),'lysn');
  assert.equal(brandKey('bubble for JYPnation'),'bubbleforjypnation');
  assert.notEqual(brandKey('Bubble Tea'),'lysn');
});
test('recognize plan suffixes and aliases',()=>{
  for(const [name,key] of [['iCloud+ 200GB','icloud'],['Spotify Premium','spotify'],['ChatGPT Plus','chatgpt'],['B站大会员','bilibili'],['Apple Music','applemusic'],['网易云黑胶VIP','网易云音乐']])
    assert.equal(brandKey(name),key);
});
