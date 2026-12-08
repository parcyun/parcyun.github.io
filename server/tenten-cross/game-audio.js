// Shared sounds extracted from Spell Drill. Both games use the same synth.
(function(){window.PSGameAudio={create(){
let audioCtx = null;
let soundOn = true;
function ensureAudio(){
  if(!audioCtx){
    try{ audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ audioCtx = null; }
  }
  if(audioCtx && audioCtx.state === 'suspended'){ audioCtx.resume(); }
}
function playCorrect(){
  if(!soundOn || !audioCtx) return;
  const now = audioCtx.currentTime;
  // C5 → E5 → G5 → C6 ascending arpeggio (쾌감 chord)
  const notes = [523.25, 659.25, 783.99, 1046.50];
  notes.forEach((freq, i)=>{
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc.connect(gain).connect(audioCtx.destination);
    const t = now + i * 0.05;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.18, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.start(t);
    osc.stop(t + 0.45);
  });
  // sparkle high note
  const sp = audioCtx.createOscillator();
  const sg = audioCtx.createGain();
  sp.type = 'sine';
  sp.frequency.setValueAtTime(1568, now + 0.20); // G6
  sp.frequency.exponentialRampToValueAtTime(2637, now + 0.45); // E7
  sp.connect(sg).connect(audioCtx.destination);
  sg.gain.setValueAtTime(0, now + 0.20);
  sg.gain.linearRampToValueAtTime(0.10, now + 0.22);
  sg.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
  sp.start(now + 0.20);
  sp.stop(now + 0.55);
}
function playWrong(){
  if(!soundOn || !audioCtx) return;
  const now = audioCtx.currentTime;
  // beep beep — two short low square pulses
  [0, 0.14].forEach(off=>{
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.value = 196; // G3
    osc.connect(gain).connect(audioCtx.destination);
    const t = now + off;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.12, t + 0.005);
    gain.gain.setValueAtTime(0.12, t + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
    osc.start(t);
    osc.stop(t + 0.12);
  });
}
function makeNoise(dur){
  const n = Math.floor(audioCtx.sampleRate * dur);
  const buf = audioCtx.createBuffer(1, n, audioCtx.sampleRate);
  const d = buf.getChannelData(0);
  for(let i=0;i<n;i++) d[i] = Math.random()*2 - 1;
  return buf;
}
// LIGHTNING — bright crack (highpassed noise) + low rumbling boom
function playLightning(){
  if(!soundOn || !audioCtx) return;
  const now = audioCtx.currentTime;
  const src = audioCtx.createBufferSource(); src.buffer = makeNoise(0.5);
  const hp = audioCtx.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=1100;
  const g = audioCtx.createGain();
  src.connect(hp).connect(g).connect(audioCtx.destination);
  g.gain.setValueAtTime(0.5, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
  src.start(now); src.stop(now + 0.5);
  const o = audioCtx.createOscillator(); const og = audioCtx.createGain();
  o.type='sine';
  o.frequency.setValueAtTime(130, now);
  o.frequency.exponentialRampToValueAtTime(42, now + 0.6);
  o.connect(og).connect(audioCtx.destination);
  og.gain.setValueAtTime(0.5, now);
  og.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
  o.start(now); o.stop(now + 0.75);
}
// FAST — quick upward whoosh (bandpass noise sweep) + zip tone
function playFast(){
  if(!soundOn || !audioCtx) return;
  const now = audioCtx.currentTime;
  const src = audioCtx.createBufferSource(); src.buffer = makeNoise(0.35);
  const bp = audioCtx.createBiquadFilter(); bp.type='bandpass'; bp.Q.value=1.2;
  bp.frequency.setValueAtTime(400, now);
  bp.frequency.exponentialRampToValueAtTime(3600, now + 0.3);
  const g = audioCtx.createGain();
  src.connect(bp).connect(g).connect(audioCtx.destination);
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(0.32, now + 0.05);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
  src.start(now); src.stop(now + 0.4);
  const o = audioCtx.createOscillator(); const og = audioCtx.createGain();
  o.type='sawtooth';
  o.frequency.setValueAtTime(320, now);
  o.frequency.exponentialRampToValueAtTime(1500, now + 0.18);
  o.connect(og).connect(audioCtx.destination);
  og.gain.setValueAtTime(0.11, now);
  og.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
  o.start(now); o.stop(now + 0.25);
}
function playJackpot(){if(!soundOn)return;ensureAudio();if(!audioCtx)return;const now=audioCtx.currentTime;for(let i=0;i<16;i++){const o=audioCtx.createOscillator(),g=audioCtx.createGain(),t=now+i*.045;o.type='triangle';o.frequency.value=[659.25,783.99,1046.5,1318.51][i%4];g.gain.setValueAtTime(.09,t);g.gain.exponentialRampToValueAtTime(.001,t+.12);o.connect(g).connect(audioCtx.destination);o.start(t);o.stop(t+.13);}[523.25,659.25,783.99,1046.5].forEach(f=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.09,now+.65);g.gain.exponentialRampToValueAtTime(.001,now+1);o.connect(g).connect(audioCtx.destination);o.start(now+.65);o.stop(now+1);});}
return {ensure:ensureAudio,setEnabled(v){soundOn=!!v;},correct(tag){ensureAudio();playCorrect();if(tag==='LIGHTNING')playLightning();else if(tag==='FAST')playFast();},wrong(){ensureAudio();playWrong();},jackpot:playJackpot,playCorrect,playWrong,playLightning,playFast};}};})();