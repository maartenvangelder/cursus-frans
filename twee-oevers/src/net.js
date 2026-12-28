// A direct connection between two devices (WebRTC). There is no game server: the players pass each other
// an invitation and an answer through their own chat app. Everything that comes in is untrusted.
const MAX_CODE = 6000, MAX_SDP = 20000, MAX_MESSAGE = 60000, MAX_PER_SECOND = 40;
const ICE = [{ urls: 'stun:stun.cloudflare.com:3478' }];

async function through(stream, bytes, limit) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader(), parts = []; let size = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > limit) { reader.cancel(); throw new Error('te groot'); } parts.push(value); }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
export async function encode(description) {
  const bytes = await through(new CompressionStream('deflate-raw'), new TextEncoder().encode(JSON.stringify([description.type, description.sdp])), MAX_SDP);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
// Accepts a bare code or a whole link with the code behind the last "=".
export async function decode(text, type) {
  const code = String(text).trim().split('=').filter(Boolean).pop() || '';
  if (!/^[\w-]{40,}$/.test(code) || code.length > MAX_CODE) throw new Error('Dit is geen geldige code');
  let out;
  try { out = JSON.parse(new TextDecoder().decode(await through(new DecompressionStream('deflate-raw'), Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), MAX_SDP))); } catch { throw new Error('De code is niet compleet. Kopieer hem nog een keer helemaal'); }
  if (!Array.isArray(out) || typeof out[1] !== 'string') throw new Error('Dit is geen geldige code');
  if (out[0] !== type) throw new Error(type === 'answer' ? 'Dit is de uitnodiging. Je hebt het antwoord van je medespeler nodig' : 'Dit is geen uitnodiging');
  return { type, sdp: out[1] };
}
const gathered = (pc) => new Promise((ok) => {
  if (pc.iceGatheringState === 'complete') return ok();
  setTimeout(ok, 4000);
  pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && ok());
});

export class Link {
  constructor({ onOpen, onMessage, onLost, onBack }) {
    Object.assign(this, { onOpen, onMessage, onLost, onBack, open: false, lost: false, last: 0, count: 0, second: 0 });
    this.pc = new RTCPeerConnection({ iceServers: ICE });
    this.pc.addEventListener('connectionstatechange', () => { if (this.pc.connectionState === 'failed') this.drop(); });
    this.watch = setInterval(() => { if (this.open && !this.lost && Date.now() - this.last > 8000) this.drop(); }, 1000);
  }
  drop() { if (!this.lost && !this.closed) { this.lost = true; this.onLost?.(); } }
  use(channel) {
    this.channel = channel;
    channel.addEventListener('open', () => { this.open = true; this.last = Date.now(); this.onOpen?.(); });
    channel.addEventListener('close', () => this.drop());
    channel.addEventListener('message', ({ data }) => {
      const now = Date.now(), second = Math.floor(now / 1000);
      if (second !== this.second) { this.second = second; this.count = 0; }
      if (typeof data !== 'string' || data.length > MAX_MESSAGE || ++this.count > MAX_PER_SECOND) return;
      this.last = now;
      if (this.lost && this.channel.readyState === 'open') { this.lost = false; this.onBack?.(); }
      let m; try { m = JSON.parse(data); } catch { return; }
      if (m && typeof m === 'object') this.onMessage?.(m);
    });
  }
  async invite() { this.use(this.pc.createDataChannel('game')); await this.pc.setLocalDescription(await this.pc.createOffer()); await gathered(this.pc); return encode(this.pc.localDescription); }
  async accept(text) { await this.pc.setRemoteDescription(await decode(text, 'answer')); }
  async answer(text) {
    this.pc.addEventListener('datachannel', (e) => this.use(e.channel), { once: true });
    await this.pc.setRemoteDescription(await decode(text, 'offer'));
    await this.pc.setLocalDescription(await this.pc.createAnswer()); await gathered(this.pc);
    return encode(this.pc.localDescription);
  }
  send(message) { if (this.channel?.readyState === 'open' && this.channel.bufferedAmount < 500000) this.channel.send(JSON.stringify(message)); }
  close() { this.closed = true; clearInterval(this.watch); this.pc.close(); }
}
