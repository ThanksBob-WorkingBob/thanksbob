// Le micro, bloc par bloc : 32 millisecondes de son à 16 kHz à chaque fois. Lu dans le fil du son (AudioWorklet), pour ne rien perdre pendant que l'écran travaille.
registerProcessor('micro', class extends AudioWorkletProcessor {
  bloc = new Float32Array(512); n = 0;
  process([entree]) {
    const s = entree[0]; if (!s) return true;
    for (let i = 0; i < s.length; i++) { this.bloc[this.n++] = s[i]; if (this.n === 512) { this.port.postMessage(this.bloc, [this.bloc.buffer]); this.bloc = new Float32Array(512); this.n = 0; } }
    return true;
  }
});
