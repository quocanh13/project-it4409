import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { spawn } from 'node:child_process'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
async function until(fn, label) {
    for (let attempt=0; attempt<120; attempt++) { const result=await fn(); if(result)return result; await wait(150) }
    throw Error(label)
}
const profile = await mkdtemp(join(tmpdir(),'it4409-follow-'))
const server = await createServer({
    configFile:'vite/config.dev.mjs', server:{host:'127.0.0.1',port:8097,strictPort:true,watch:null},
    plugins:[{name:'qa-cursor-follow',configureServer(server){
        server.middlewares.use('/__qa',(_,res)=>{
            res.setHeader('Content-Type','text/html')
            res.end('<!doctype html><meta charset="utf-8"><link rel="icon" href="/favicon.png"><link rel="stylesheet" href="/style.css"><div id="app"><div id="game-container"></div></div><script type="module">import start from "/src/game/main.ts";window.game=start("game-container")</script>')
        })
    }}],
})
await server.listen()
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',[
    '--headless=new','--remote-debugging-port=9349','--user-data-dir='+profile,'--no-first-run','--use-angle=swiftshader','--enable-unsafe-swiftshader','about:blank'
],{windowsHide:true,stdio:'ignore'})
let ws, send
try {
    const page=await until(async()=>{try{return (await (await fetch('http://127.0.0.1:9349/json/list')).json()).find(t=>t.type==='page')}catch{return null}},'Edge')
    ws=new WebSocket(page.webSocketDebuggerUrl)
    await new Promise((r,j)=>{ws.addEventListener('open',r);ws.addEventListener('error',j)})
    let sequence=0
    const reqs=new Map(), errors=[]
    ws.addEventListener('message', ({data})=>{
        const response=JSON.parse(data)
        if(response.method==='Runtime.exceptionThrown')errors.push(response.params.exceptionDetails.exception?.description ?? response.params.exceptionDetails.text)
        const req=reqs.get(response.id)
        if(req){reqs.delete(response.id);response.error?req.reject(Error(JSON.stringify(response.error))):req.resolve(response.result)}
    })
    send=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;reqs.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
    const act=async expression=>{
        const r=await send('Runtime.evaluate',{expression,returnByValue:true})
        if(r.exceptionDetails) throw Error(JSON.stringify(r.exceptionDetails))
        return r.result.value
    }
    const pointer=(type,x,y,buttons=0,button='none')=>send('Input.dispatchMouseEvent',{type,x,y,buttons,button,clickCount:1})
    const move=async(x,y,buttons=0)=>{await pointer('mouseMoved',x,y,buttons);await wait(150)}
    const scroll=()=>act('[camera.scrollX,camera.scrollY]')
    const near=(a,b)=>assert(a.every((v,i)=>Math.abs(v-b[i])<0.01),JSON.stringify({actual:a,expected:b}))
    await send('Runtime.enable');await send('Page.enable')
    await send('Emulation.setDeviceMetricsOverride',{width:1000,height:680,deviceScaleFactor:1,mobile:false})
    await send('Page.navigate',{url:'http://127.0.0.1:8097/__qa?map=highlands'})
    await until(async()=>{if(errors.length)throw Error(errors.join('\n'));return act('Boolean(window.game&&document.querySelector(".minimap"))')},'HUD')
    await act('window.scene=game.scene.getScene("GameScene");window.camera=scene.cameras.main;true')
    const getExpected=(x,y)=>act(`[camera.clampX(-Infinity)+(camera.clampX(Infinity)-camera.clampX(-Infinity))*${x}/innerWidth,camera.clampY(-Infinity)+(camera.clampY(Infinity)-camera.clampY(-Infinity))*${y}/innerHeight]`)
    for(const [x,y] of [[250,200],[500,340],[750,520],[999,200],[1,200]]) {
        await move(x,y)
        near(await scroll(),await getExpected(x,y))
    }
    await move(500,340)
    const still=await scroll()
    await wait(250)
    near(await scroll(),still)
    await pointer('mousePressed',500,340,1,'left')
    await move(800,500,1)
    near(await scroll(),still)
    await pointer('mouseReleased',800,500,0,'left')
    const minimap=await act('Array.from(document.querySelector(".minimap canvas").getClientRects(),r=>[r.x+r.width/2,r.y+r.height/2])[0]')
    await move(...minimap)
    near(await scroll(),still)
    const [x,y]=await act(`(()=>{const u=scene.gamePhysics.getFaction(1).units.getChildren()[0],c=camera;
        const axis=(v,min,max,size,display)=> (v-min-(size-display)/2)/(max-min+display)*size;
        return [axis(u.x,c.clampX(-Infinity),c.clampX(Infinity),c.width,c.displayWidth),axis(u.y,c.clampY(-Infinity),c.clampY(Infinity),c.height,c.displayHeight)];})()`)
    await move(x,y)
    await pointer('mousePressed',x,y,1,'left');await pointer('mouseReleased',x,y,0,'left');await wait(160)
    assert.equal(await act('document.querySelector(".selection-title").textContent'),'Dân làng')
    await act('scene.setZoom(scene.getOverviewZoom());camera.centerOn(960,640);true');await wait(160)
    const overview=await scroll()
    await move(750,490)
    near(await scroll(),overview)
    assert.deepEqual(errors,[])
    console.log('Passed: proportional camera tracking throughout canvas, stable hover, drag lock, HUD boundary, unit selection and overview')
} finally {
    if(send&&ws.readyState===WebSocket.OPEN){await Promise.race([send('Browser.close').catch(()=>{}), wait(1000)]);ws.close()}
    await server.close()
    if(edge.exitCode===null)await Promise.race([new Promise(r=>edge.once('exit',r)),wait(2000)])
    if(edge.exitCode===null)edge.kill()
    const path=await realpath(profile).catch(()=>null)
    if(path&&dirname(path)===await realpath(tmpdir()))await rm(path,{recursive:true,force:true}).catch(()=>{})
}
