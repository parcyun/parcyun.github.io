export function createMusicPlayer(audio){let tracks=[],order=[],index=0,enabled=true,active=false,loading,switching=false;audio.volume=.18;audio.loop=false;
 const ready=()=>loading??=fetch(new URL('./audio/playlist.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('음악 목록을 불러오지 못했습니다.');return r.json();}).then(data=>{tracks=data.tracks;order=tracks.map((t,i)=>i);for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}load();}).catch(()=>{});
 function load(){const track=tracks[order[index]];if(!track)return;switching=true;const src=new URL(track.src,new URL('./audio/',import.meta.url)).href;audio.onloadedmetadata=()=>{if(audio.currentSrc!==src)return;audio.currentTime=track.loopStart||0;switching=false;};audio.src=src;audio.dataset.track=track.title;audio.dataset.playlistCount=String(tracks.length);
 // With preload="none", playback must request the next file before metadata can arrive.
 if(enabled&&active)audio.play().catch(()=>{});}
 function next(){if(!tracks.length||switching)return;index=(index+1)%order.length;load();}
 audio.addEventListener('ended',()=>{if(audio.ended)next();});audio.addEventListener('timeupdate',()=>{const track=tracks[order[index]];if(track?.loopEnd&&audio.currentTime>=track.loopEnd)next();});ready();return{start(){active=true;ready().then(()=>{if(enabled&&active)audio.play().catch(()=>{});});},pause(){active=false;audio.pause();},setEnabled(value){enabled=value;if(!value)audio.pause();else if(active)audio.play().catch(()=>{});},next};
}
