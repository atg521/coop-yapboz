// Yalnız tarayıcı denemeleri için: YouTube IFrame API'nin yerine geçen SAHTE oynatıcı (gerçek YouTube değil).
// Aynı yöntemler (cueVideoById, playVideo, pauseVideo, seekTo, getCurrentTime, getPlayerState, destroy) ve
// olaylar (onReady, onStateChange, onError). Kimliği "gommeYok123" olan video gömülmeye izin vermez (150).
// window.__sesEngel doğruysa playVideo çalmaz (telefonda sesli oynatma engeli gibi).
(function () {
  class Player {
    constructor(el, o) {
      const f = document.createElement('iframe');
      f.width = o.width;
      f.height = o.height;
      f.title = 'sahte oynatıcı';
      f.srcdoc = '<body style="margin:0;background:#1d1d1d;color:#ddd;font:13px sans-serif;display:flex;align-items:center;justify-content:center;height:100vh">sahte oynatıcı</body>';
      (typeof el === 'string' ? document.getElementById(el) : el).replaceWith(f);
      this.f = f;
      this.o = o;
      this.d = -1;
      this.yer = 0;
      this.son = performance.now();
      window.__sahteOynatici = this;
      setTimeout(() => o.events.onReady && o.events.onReady({ target: this }), 50);
    }
    ilerle() {
      const t = performance.now();
      if (this.d === 1) this.yer += (t - this.son) / 1000;
      this.son = t;
    }
    dy(d) {
      this.ilerle();
      if (this.d === d) return;
      this.d = d;
      setTimeout(() => this.o.events.onStateChange && this.o.events.onStateChange({ data: d, target: this }), 0);
    }
    cueVideoById(a) {
      this.id = a.videoId;
      if (this.id === 'gommeYok123') {
        setTimeout(() => this.o.events.onError && this.o.events.onError({ data: 150, target: this }), 100);
        return;
      }
      this.yer = a.startSeconds || 0;
      this.son = performance.now();
      this.dy(5);
    }
    playVideo() {
      if (window.__sesEngel || this.id === 'gommeYok123') return;
      this.dy(1);
    }
    pauseVideo() {
      if (this.d === 1 || this.d === 3) this.dy(2);
    }
    seekTo(s) {
      this.ilerle();
      this.yer = s;
    }
    getCurrentTime() {
      this.ilerle();
      return this.yer;
    }
    getPlayerState() {
      this.ilerle();
      return this.d;
    }
    destroy() {
      this.f.remove();
      if (window.__sahteOynatici === this) window.__sahteOynatici = null;
    }
    // oyuncunun oynatıcıdaki kendi düğmeleri
    basOynat() {
      this.dy(1);
    }
    basDurdur() {
      this.dy(2);
    }
    sar(s) {
      this.seekTo(s);
      if (this.d === 1) {
        this.dy(3);
        setTimeout(() => this.dy(1), 200);
      }
    }
  }
  window.YT = { Player };
  setTimeout(() => window.onYouTubeIframeAPIReady && window.onYouTubeIframeAPIReady(), 0);
})();
