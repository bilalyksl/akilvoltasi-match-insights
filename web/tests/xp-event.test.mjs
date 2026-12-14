import {test} from 'node:test';
import assert from 'node:assert/strict';
import {activeXPEvent} from '../src/lib/xpEvent.ts';
const event={id:'double',name:'Çifte Zafer',description:'',xp_multiplier:2,starts_at:'2026-09-11T10:00:00Z',ends_at:'2026-09-11T11:00:00Z',is_active:true};
test('XP announcement respects activation and exact start/end boundaries',()=>{
 assert.equal(activeXPEvent([event],Date.parse(event.starts_at)-1),undefined);
 assert.equal(activeXPEvent([event],Date.parse(event.starts_at)).id,'double');
 assert.equal(activeXPEvent([event],Date.parse(event.ends_at)),undefined);
 assert.equal(activeXPEvent([{...event,is_active:false}],Date.parse(event.starts_at)),undefined);
 assert.equal(activeXPEvent([{...event,xp_multiplier:1}],Date.parse(event.starts_at)),undefined);
});
test('overlapping XP events use server max multiplier instead of stacking',()=>{
 assert.equal(activeXPEvent([event,{...event,id:'triple',xp_multiplier:3}],Date.parse(event.starts_at)).xp_multiplier,3);
});
