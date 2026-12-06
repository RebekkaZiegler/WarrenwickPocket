const assert = require('assert'); const G = require('../js/goods.js');
const r = G.STATIONS.weaver.recipes.find((x) => x.id === 'wax');
assert(r && r.from.honeycomb === 3 && r.to.wax === 1, 'wax recipe');
assert(/weaver/i.test((G.SOURCE && G.SOURCE.wax) || ''), 'source text');
assert(!/No use yet/.test((G.SOURCE && G.SOURCE.honeycomb) || ''), 'honeycomb has a use');
console.log('RESULT: PASS (honeycomb -> wax at the weaver)');
