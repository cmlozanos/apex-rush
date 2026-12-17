const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const words=require('../reading-words.js');
const {images}=require('../reading-images/manifest.json');
assert.equal(new Set(words.map(w=>w.id)).size,100);
for(const {word,id} of words){
  const image=images.find(item=>item.id===id);
  assert.equal(image.word,word);
  assert.equal(createHash('sha256').update(readFileSync(`reading-images/${id}.png`)).digest('hex'),image.sha256);
}
console.log('100 pictograms verified');
