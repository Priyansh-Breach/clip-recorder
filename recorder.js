// Where phone.html is hosted. Must be https: phones only give camera access to secure pages.
const PHONE_URL = 'https://priyansh-breach.github.io/clip-recorder/phone.html';

// Looked up once: the floating elements leave this document while recording, so getElementById would miss them.
const el = Object.fromEntries([...document.querySelectorAll('[id]')].map(e => [e.id, e]));
const say = text => { el.status.textContent = text; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let peer, recorder, audioCtx, pip, timer, discard, live = [];

function showCam(stream) {
  el.cam.srcObject?.getTracks().forEach(t => t.stop());
  el.cam.srcObject = stream;
  el.bubble.hidden = !stream;
}

el.source.onchange = async e => {
  peer?.destroy();
  peer = null;
  el.pair.hidden = true;
  showCam(null);
  say('');
  try {
    if (e.target.value === 'local') showCam(await navigator.mediaDevices.getUserMedia({ video: true }));
    if (e.target.value === 'phone') pairPhone();
  } catch (err) { say('Camera: ' + err.message); }
};

// shortcut: public PeerJS broker and STUN only, so phone and computer should share a network;
// add a TURN server (Peer config.iceServers) if it must work across mobile data.
function pairPhone() {
  peer = new Peer();
  peer.on('open', id => {
    const url = PHONE_URL + '#' + id;
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    el.qr.innerHTML = qr.createSvgTag({ cellSize: 4 });
    el.link.textContent = url;
    el.pair.hidden = false;
  });
  peer.on('call', call => {
    call.answer(); // receive only
    call.on('stream', stream => { showCam(stream); el.pair.hidden = true; say('Phone connected.'); });
    call.on('close', () => { showCam(null); say('Phone disconnected.'); });
  });
  peer.on('error', err => say('Phone link: ' + err.message));
}

const finish = () => { if (recorder && recorder.state !== 'inactive') recorder.stop(); };

function teardown() {
  clearInterval(timer);
  live.forEach(t => t.stop());
  live = [];
  audioCtx?.close();
  audioCtx = null;
  pip?.close();
}

function onFloatClosed() {
  pip = null;
  el.bar.hidden = el.count.hidden = true;
  el.stage.append(el.float);
  el.cam.play().catch(() => {});
  finish(); // closing the floating window stops and keeps the recording
}

el.rec.onclick = async () => {
  try {
    // Float first: it needs this click, and the share dialog can outlast it.
    pip = await documentPictureInPicture.requestWindow({ width: 240, height: el.cam.srcObject ? 290 : 90 });
    pip.document.head.append(el.css.cloneNode(true));
    pip.document.body.append(el.float);
    pip.addEventListener('pagehide', onFloatClosed);
    el.cam.play().catch(() => {});

    const screen = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    live.push(...screen.getTracks());
    const mic = el.mic.checked ? await navigator.mediaDevices.getUserMedia({ audio: true }) : null;
    if (mic) live.push(...mic.getTracks());

    el.count.hidden = false;
    for (let n = 3; n > 0; n--) { el.count.textContent = n; await sleep(1000); }
    el.count.hidden = true;
    if (!pip) throw new Error('floating window was closed');

    // MediaRecorder keeps one audio track, so mix system audio and the mic into one.
    audioCtx = new AudioContext();
    const mix = audioCtx.createMediaStreamDestination();
    for (const s of [screen, mic]) if (s?.getAudioTracks().length) audioCtx.createMediaStreamSource(s).connect(mix);

    // shortcut: the whole recording stays in memory until stop; stream chunks to disk
    // (File System Access API) if recordings get longer than ~30 minutes.
    const chunks = [];
    let seconds = 0;
    discard = false;
    recorder = new MediaRecorder(new MediaStream([...screen.getVideoTracks(), ...mix.stream.getAudioTracks()]));
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = () => {
      const type = recorder.mimeType;
      recorder = null;
      teardown();
      if (discard) return say('Recording discarded.');
      URL.revokeObjectURL(el.save.href);
      el.save.href = el.result.src = URL.createObjectURL(new Blob(chunks, { type }));
      el.save.download = `clip-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.webm`;
      el.setup.hidden = true;
      el.done.hidden = false;
      // Bring this tab back to the front (only available when running as the extension).
      globalThis.chrome?.tabs?.getCurrent(tab => chrome.tabs.update(tab.id, { active: true }));
    };
    screen.getVideoTracks()[0].onended = finish; // Chrome's "Stop sharing" bar
    recorder.start(1000);
    el.time.textContent = '0:00';
    el.pause.textContent = '❚❚';
    el.bar.hidden = false;
    say('Recording…');
    timer = setInterval(() => {
      if (recorder?.state === 'recording') el.time.textContent = `${Math.floor(++seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    }, 1000);
  } catch (err) {
    recorder = null;
    teardown();
    say('Could not start: ' + err.message);
  }
};

el.stop.onclick = finish;
el.trash.onclick = () => { discard = true; finish(); };
el.pause.onclick = () => {
  const paused = recorder.state === 'paused';
  paused ? recorder.resume() : recorder.pause();
  el.pause.textContent = paused ? '❚❚' : '▶';
  el.pause.setAttribute('aria-label', paused ? 'Pause recording' : 'Resume recording');
};
el.again.onclick = () => { el.done.hidden = true; el.setup.hidden = false; say(''); };

// Closing the tab mid-recording would lose it.
addEventListener('beforeunload', e => { if (recorder) e.preventDefault(); });
