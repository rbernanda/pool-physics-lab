import {create} from 'zustand'
import {modelVersion,type Result} from './physics/model'
import {contacts,guided,initial,validate,type Layout} from './scenarios'
import {flip,grade} from './scoring'
import {loadAttempts,recordAttempt,type Attempt} from './progress'
import {clock,lessonEnd} from './playback'

type Phase='ready'|'playing'|'paused'|'done'
type State={
 layout:Layout;shot:Result;baseline?:Result;guess:number;phase:Phase;revealed:boolean
 attempts:Attempt[];error?:string;speed:number;inspect?:number
}
export const useLab=create<State>(()=>({
 layout:initial,shot:guided(initial),guess:2,phase:'ready',revealed:false,
 attempts:loadAttempts(),speed:1
}))
const set=useLab.setState,get=useLab.getState
export function setGuess(value:number){
 if(get().phase==='ready')set({guess:Math.round(Math.max(0,Math.min(4,value))*10)/10})
}
export function changeLayout(layout:Layout){
 const shot=guided(layout)
 clock.end=0;clock.seek(0)
 set({layout,shot,phase:'ready',revealed:false,guess:2,baseline:undefined,inspect:undefined,error:validate(shot,layout)})
}
export function nextLayout(){
 const {layout:l}=get()
 const mirror=!l.mirror
 changeLayout({index:mirror?l.index:(l.index+1)%5,mirror,side:mirror?'left':'right'})
}
export function changeSpeed(speed:number){set({speed});clock.speed=speed}
export function play(){
 const {shot,phase,error}=get()
 if(error)return
 clock.end=lessonEnd(shot)
 if(phase!=='paused'||clock.time>=clock.end)clock.seek(0)
 set({phase:'playing',inspect:undefined})
 if(phase==='ready'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)finish()
}
export function finish(){
 const {shot,layout,guess,revealed,attempts,baseline}=get()
 clock.seek(clock.end)
 const g=grade(shot,layout,guess)
 const updated=!revealed&&!baseline&&g.result!==undefined?
 recordAttempt(attempts,{schemaVersion:1,id:Date.now()+'-'+attempts.length,scenarioId:layout.index+'-'+(layout.mirror?'R':'L'),modelVersion,spin:layout.side,guess,result:g.result,timestamp:Date.now()}):attempts
 set({phase:'done',revealed:true,attempts:updated,inspect:shot.events.indexOf(contacts(shot)[0])})
}
export function pause(){set({phase:'paused'})}
export function scrub(t:number,inspect?:number){
 clock.seek(t)
 if(clock.time===clock.end)finish()
 else set({phase:'paused',inspect})
}
export function compare(){
 const {layout,shot,revealed}=get()
 if(!revealed)return
 const other:Layout={...layout,side:flip(layout.side)}
 const result=guided(other)
 const error=validate(result,other)
 if(error){set({error});return}
 set({layout:other,shot:result,baseline:shot,phase:'ready'})
 play()
}
