import {useEffect,useRef} from 'react'
import {Application,Sprite,Texture} from 'pixi.js'
import {clock} from '../playback'
import {useLab,setGuess,finish} from '../store'
import {tableArt,ballArt,project,surface,rim,top,width,height} from './art'
import {draw} from './draw'

/** Pixi composites static felt, a dynamic annotation layer and the two balls. */
async function mount(host:HTMLDivElement,full:boolean,signal:AbortSignal){
 const app=new Application()
 await app.init({width,height:height(full),preference:'canvas',backgroundAlpha:0,autoStart:false})
 if(signal.aborted){app.destroy();return}
 host.append(app.canvas)
 function sprite(canvas:HTMLCanvasElement){
   const s=new Sprite(Texture.from(canvas))
   app.stage.addChild(s)
   return s
 }
 sprite(tableArt())
 const overlay=surface(width,height(full))
 const ink=sprite(overlay),c=overlay.getContext('2d')!
 const balls={cue:sprite(ballArt(false)),object:sprite(ballArt(true))}
 for(const b of Object.values(balls)){
   b.anchor.set(.5);b.scale.set(.5)
 }
 let dirty=true,last=performance.now(),id=0
 function render(){
   const now=performance.now(),dt=Math.min((now-last)/1000,.08)
   last=now
   if(useLab.getState().phase==='playing'&&clock.tick(dt))finish()
   if(dirty){
     const frame=draw(c,useLab.getState(),clock.time)
     ink.texture.source.update()
     for(const key of ['cue','object'] as const){
       const p=project(frame[key].p)
       balls[key].position.set(p.x,p.y);balls[key].visible=!frame[key].gone
     }
     app.render()
     dirty=false
   }
   id=requestAnimationFrame(render)
 }
 function invalidate(){dirty=true}
 const unsubscribe=useLab.subscribe(invalidate)
 clock.listeners.add(invalidate)
 render()
 signal.addEventListener('abort',()=>{
   cancelAnimationFrame(id);unsubscribe();clock.listeners.delete(invalidate)
   app.destroy(true,{children:true,texture:true,textureSource:true})
 })
}
export function Table(){
 const ref=useRef<HTMLDivElement>(null)
 const full=false
 useEffect(()=>{
   const controller=new AbortController()
   void mount(ref.current!,full,controller.signal)
   return ()=>controller.abort()
 },[full])
 function drag(e:React.PointerEvent<HTMLDivElement>){
   const box=e.currentTarget.getBoundingClientRect()
   const x=(e.clientX-box.left)*width/box.width
   const y=(e.clientY-box.top)*width/box.width
   if(e.type==='pointerdown'){
    if(y>top+90||useLab.getState().phase!=='ready')return
    e.currentTarget.setPointerCapture(e.pointerId)
   }
   if(e.currentTarget.hasPointerCapture(e.pointerId))setGuess((x-rim)/250)
 }
 return <div className="table" style={{aspectRatio:width/height(full)}} ref={ref} role="img" aria-label="Meja biliar, ketuk rail depan untuk memilih diamond" onPointerDown={drag} onPointerMove={drag}/>
}
