import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from './sim.js'
import {createApproach} from './approach.js'

function setup(){
 const g=createGame(),check=createApproach(g)
 // Solo el centro cívico puede aportar visión en este escenario.
 const saved=g.save()
 saved.entities=saved.entities.filter(e=>e.team!==0||e.type==='hq')
 assert.ok(g.load(saved))
 const hq=g.entities.find(e=>!e.team&&e.type==='hq')
 const enemy=g.entities.find(e=>e.team===1&&e.type==='tank')
 const at=d=>Object.assign(enemy,{x:hq.x+d,z:hq.z})
 return {g,hq,enemy,at,detect:()=>check(hq)}
}

test('La prealerta anticipa el tiro y no parpadea al cruzar el perímetro',()=>{
 const {g,hq,at,detect}=setup()
 assert.equal(detect(),false)
 at(20)
 assert.equal(detect(),false)
 at(18)
 assert.equal(detect(),true)
 assert.equal(hq.hp,hq.maxHp)
 at(20)
 assert.equal(detect(),true)
 at(22)
 assert.equal(detect(),false)
 at(20)
 assert.equal(detect(),false)
 at(15)
 assert.equal(detect(),true)
 hq.hp=0
 assert.equal(detect(),false)
 hq.hp=hq.maxHp
 g.winner=0
 assert.equal(detect(),false)
})

test('La tregua, la pérdida de visión y la baja cancelan el contacto de inmediato',()=>{
 const {g,enemy,at,detect}=setup()
 at(12)
 assert.equal(detect(),true)
 assert.equal(g.diplomacy(1,'truce'),undefined)
 assert.equal(detect(),false)
 g.time=g.teams[1].truceUntil
 assert.equal(detect(),true)
 g.clouds.push({x:enemy.x,z:enemy.z,start:g.time-2,until:g.time+5,r:4})
 assert.equal(g.concealed(enemy),true)
 assert.equal(detect(),false)
 g.clouds.length=0
 assert.equal(detect(),true)
 enemy.hp=0
 assert.equal(detect(),false)
})

test('El aviso respeta el tipo de unidad, el alcance y la visibilidad en neblina',()=>{
 const {g,enemy,at,detect}=setup()
 at(10)
 for(const type of ['worker','architect','engineer','geologist','plane','boat','mine','turret']){
  enemy.type=type
  assert.equal(detect(),false,type)
 }
 Object.assign(enemy,{type:'para',rockets:0})
 assert.equal(detect(),false)
 Object.assign(enemy,{type:'heli',team:0})
 assert.equal(detect(),false)
 enemy.team=1
 at(21)
 g.weather.fog=1
 assert.equal(g.concealed(enemy),true)
 assert.equal(detect(),false)
 g.weather.fog=0
 assert.equal(detect(),true)
})
