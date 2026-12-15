/* Picks stay in their own section when changing viewport or navigating. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Window} from 'happy-dom';
const source=file=>fs.readFileSync(file,'utf8');
const w=new Window({url:'https://camsports.github.io/',settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
const d=w.document;d.body.innerHTML=source('index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
let mobile=true;const listeners=[];
w.matchMedia=()=>({get matches(){return mobile;},addEventListener(type,fn){listeners.push(fn);}});
d.body.classList.add('ae-is-home');
w.eval(source('assets/ae-home-weekly-layout.js'));
w.eval(source('assets/cam-home-jornada.js'));
d.dispatchEvent(new w.Event('DOMContentLoaded'));
const settle=()=>new Promise(resolve=>setTimeout(resolve,15));
await settle();
function checkHome() {
  assert.equal(d.querySelector('#camHomePicks,#cpWeekly,#camHomeBestPlates,#camHomeJornada .cam-hj-editor'),null);
  assert.ok(d.querySelector('#footballTakes #picksFeatured'),'the full Pick stays in Picks');
  assert.equal(d.querySelector('.cam-hj-ranking,[data-row=rankings]'),null);
}
checkHome();
assert.ok(d.querySelector('#aeHomeTrendingMobileFooter .editorial-trending'));
d.body.classList.remove('ae-is-home');d.body.classList.add('ae-is-nfl');await settle();
assert.ok(d.getElementById('aeHomeTrendingMobileFooter').hidden);
d.body.classList.remove('ae-is-nfl');d.body.classList.add('ae-is-home');await settle();
checkHome();
mobile=false;listeners.forEach(fn=>fn());await settle();
checkHome();
assert.ok(d.querySelector('#aeHomeSidebarFeatures .editorial-trending'));
// Dragging a Take scrolls without opening it. A subsequent tap works.
const list=d.getElementById('aeHomeTakesPositiveList'),link=d.createElement('a');link.href='#take';list.replaceChildren(link);
Object.defineProperties(list,{scrollWidth:{value:800},clientWidth:{value:360}});
let opens=0;link.addEventListener('click',()=>opens++);
const pointer=(type,x)=>{const e=new w.Event(type,{bubbles:true,cancelable:true});Object.assign(e,{pointerType:'mouse',button:0,pointerId:1,clientX:x});list.dispatchEvent(e);};
list.scrollLeft=100;pointer('pointerdown',150);pointer('pointermove',110);pointer('pointerup',110);link.click();
assert.equal(list.scrollLeft,140);assert.equal(opens,0);
pointer('pointerdown',110);pointer('pointerup',110);link.click();assert.equal(opens,1);
await w.happyDOM.close();
console.log('PASS: no Picks on Home, full Pick preserved, routing and dragging Takes.');
