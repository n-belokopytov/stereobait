'use strict';
const $=sel=>document.querySelector(sel);
const $$=sel=>Array.from(document.querySelectorAll(sel));
const audio=$('#sound'), video=$('video'), play=$('#toggle'), title=$('#track-title');
const rows=$$('[data-track]'), seek=$('#seek'), volume=$('#volume'), mute=$('#mute');
const wave=$('canvas'), ctx=wave.getContext('2d');
const music=$('#music');
const queue=$('#queue'), list=$('#tracks'), menu=$('#menu'), nav=$('nav');
let track=0, pendingSeek=null, lastVolume=.8;

function drawWave(){
  const ratio=Math.min(2,window.devicePixelRatio || 1);
  const w=wave.clientWidth,h=wave.clientHeight;
  if(!w||!h) return;
  if(wave.width!==Math.round(w*ratio)||wave.height!==Math.round(h*ratio)){
    wave.width=Math.round(w*ratio);wave.height=Math.round(h*ratio);
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  const point=Number(seek.value)/30*w;
  const n=Math.max(1,Math.floor(w/4.7));
  const data=peaks[track];
  for(let i=0;i<n;i++){
    const a=Math.floor(i*data.length/n), b=Math.max(a+1,Math.floor((i+1)*data.length/n));
    const level=data.slice(a,b).reduce((total,j)=>total+j,0)/(b-a);
    const x=i*w/n, size=Math.max(3,level/100*(h-5));
    ctx.fillStyle=x<point?'#ff165f':'#86858c';
    ctx.fillRect(x,(h-size)/2,Math.max(1.7,w/n-2),size);
  }
}
new ResizeObserver(drawWave).observe(wave);
function progress(time){
  const pos=Math.max(0,Math.min(30,time||0));
  seek.value=pos;
  const text='0:'+String(Math.floor(pos)).padStart(2,'0');
  $('#elapsed').textContent=text;
  seek.setAttribute('aria-valuetext',text+' of 0:30');
  drawWave();
}
function followPlayer(){
  const above=music.getBoundingClientRect().top + $('#dock').offsetHeight < $('header').offsetHeight;
  music.classList.toggle('is-away',above && (!audio.paused || audio.currentTime>0));
}
window.addEventListener('scroll',followPlayer,{passive:true});
window.addEventListener('resize',followPlayer);
function updateButtons(){
  followPlayer();
  const playing=!audio.paused;
  play.classList.toggle('playing',playing);
  play.setAttribute('aria-label',playing?'Pause preview':'Play preview');
  rows.forEach((row,i)=>{
    const current=i===track;
    row.classList.toggle('active',current);
    row.classList.toggle('playing',current&&playing);
    row.setAttribute('aria-current',String(current));
    row.setAttribute('aria-label',(current&&playing?'Pause':'Play')+' preview of '+row.querySelector('.name').textContent);
  });
}
function start(){
  $('#audio-error').hidden=true;
  video.pause();
  audio.play().catch(err=>{if(err.name!=='AbortError')$('#audio-error').hidden=false;updateButtons()});
}
function change(i){
  track=(i+rows.length)%rows.length;
  pendingSeek=null;
  audio.src='assets/audio/'+(track+1)+'.mp3';
  title.textContent=rows[track].querySelector('.name').textContent;
  progress(0);updateButtons();start();
}
function toggle(){if(audio.paused)start();else audio.pause()}
play.onclick=toggle;
$('#prev').onclick=()=>change(track-1);
$('#next').onclick=()=>change(track+1);
rows.forEach((row,i)=>row.onclick=()=>i===track?toggle():change(i));
audio.onplay=audio.onpause=updateButtons;
audio.onended=()=>{if(track<rows.length-1)change(track+1);else{audio.currentTime=0;updateButtons()}};
audio.ontimeupdate=()=>{if(pendingSeek===null)progress(audio.currentTime)};
audio.onloadedmetadata=()=>{if(pendingSeek!==null){audio.currentTime=pendingSeek;pendingSeek=null}};
seek.oninput=()=>{
  const seconds=Math.min(Number(seek.value),29.95);
  if(audio.readyState)audio.currentTime=seconds;
  else {pendingSeek=seconds;audio.preload='auto';if(!audio.networkState || audio.networkState===1)audio.load()}
  progress(seconds);
};
function setVolume(v){
  audio.volume=v;audio.muted=v===0;
  if(v>0)lastVolume=v;
  volume.value=v;
  volume.style.setProperty('--vol',v*100+'%');
  mute.classList.toggle('silent',v===0);
  mute.setAttribute('aria-label',v===0?'Unmute':'Mute');
}
volume.oninput=()=>setVolume(Number(volume.value));
mute.onclick=()=>setVolume(Number(volume.value)?0:lastVolume);
setVolume(lastVolume);updateButtons();progress(0);
function tracks(open){
  list.hidden=!open;
  queue.setAttribute('aria-expanded',String(open));
  queue.setAttribute('aria-label',open?'Hide tracklist':'Show tracklist');
  if(open)$('#music').scrollIntoView({block:'start'});
}
queue.onclick=()=>tracks(music.classList.contains('is-away')||list.hidden);
function showMenu(open){
  menu.setAttribute('aria-expanded',String(open));
  nav.classList.toggle('open',open);
}
menu.onclick=()=>showMenu(!nav.classList.contains('open'));
document.addEventListener('keydown',e=>{if(e.key==='Escape')showMenu(false)});
function modal(id){
  const current=$('dialog[open]');
  if(current)current.close();
  const dialog=$(id);
  dialog.showModal();
  dialog.scrollTop=0;
}
document.addEventListener('click',e=>{
  if(!e.target.closest('#menu'))showMenu(false);
  const target=e.target.closest('button,a,dialog');
  if(!target)return;
  if(target.matches('dialog')){
    const r=target.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)target.close();
    return;
  }
  if(target.matches('[data-close]'))target.closest('dialog').close();
  if(target.matches('[data-stream]'))modal('#stream');
  if(target.matches('[data-art]'))modal('#picture');
  if(target.matches('.services a, a[target="_blank"]'))audio.pause();
  if(target.matches('[href="#music"],[data-preview]')){
    if(target.hasAttribute('data-preview'))$('#stream').close();
    tracks(true);
  }
  if(target.hasAttribute('data-story')){
    const template=$('#story-'+target.dataset.story);
    $('#copy').replaceChildren(template.content.cloneNode(true));modal('#story');
  }
  if(target.hasAttribute('data-video')){
    audio.pause();
    const key=target.dataset.video;
    $('#film-title').textContent=key==='we-stereobait'?'We, StereoBait · Lyric video':'Dapper Comrade · Visualizer';
    video.poster='assets/'+key+'.webp';
    video.src='assets/'+key+'.mp4';
    modal('#watch');
    video.play().catch(()=>{});
  }
});
$('#watch').addEventListener('close',()=>{video.pause();video.removeAttribute('src');video.load()});
if(location.hash==='#music')tracks(true);

