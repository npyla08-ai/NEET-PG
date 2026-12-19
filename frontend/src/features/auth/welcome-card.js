// Shared by the PG Notebook login page and its standalone preview.
class PGWelcomeCard extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>
        :host { display:block; color:var(--ink,#203349); font:400 15px/1.5 system-ui,sans-serif; }
        [hidden] { display:none !important; }
        button, summary { font:inherit; cursor:pointer; }
        :focus-visible { outline:3px solid #09847d; outline-offset:3px; }
        .launcher { margin:8px; padding:8px 12px; background:var(--surface,#fff); color:var(--ink,#203349); border:1px solid var(--border,#becfce); border-radius:8px; }
        aside { box-sizing:border-box; position:fixed; z-index:1100; right:max(18px,env(safe-area-inset-right)); bottom:max(18px,env(safe-area-inset-bottom));
          width:min(360px,calc(100vw - 24px)); max-height:82vh; max-height:82dvh; overflow:auto; border:1px solid #9aafae; border-radius:17px; background:var(--surface,#fff); text-align:left; box-shadow:0 14px 48px #082f3a38; }
        .film { position:relative; background:#142226; color:#fff; overflow:hidden; }
        .bar { display:flex; align-items:center; justify-content:space-between; padding:4px 8px 4px 16px; background:#163332; }
        .bar h2 { margin:0; font:600 15px/1.3 system-ui,sans-serif; letter-spacing:.02em; }
        .close { width:36px; height:36px; color:#e0f6ef; background:transparent; border:0; border-radius:50%; font-size:24px; line-height:1; }
        .close:focus-visible { outline-color:white; outline-offset:-3px; }
        svg { display:block; width:100%; height:auto; }
        .pointer { stroke:#d6ff80; stroke-width:3; fill:none; stroke-linejoin:round; stroke-linecap:round; filter:drop-shadow(0 1px 2px #182825); }
        .outline { fill:#bbf66e26; stroke:#daff8e; stroke-width:2.5; }
        @keyframes trace { from { stroke-dasharray:1; stroke-dashoffset:1; } to { stroke-dasharray:1; stroke-dashoffset:0; } }
        @media (prefers-reduced-motion:no-preference) { .outline { animation:trace .8s ease-out; } }
        .body { padding:16px 19px 12px; }
        h3 { color:var(--heading,#173632); font:600 24px/1.12 Georgia,serif; margin:0 0 12px; }
        p { margin:0 0 12px; }
        .action { width:100%; border:0; border-radius:7px; background:#165952; color:#fff; padding:10px 14px; font-weight:650; }
        details { margin-top:10px; }
        summary { width:fit-content; padding:4px 0; font-size:13px; color:var(--muted,#425c5a); }
        details p { margin:8px 0; font-size:14px; }
        details a { color:var(--accent,#0c7278); font-size:12px; }
        @media(max-width:560px) { aside { right:12px; bottom:max(10px,env(safe-area-inset-bottom)); } }
        @media print { :host { display:none; } }
      </style>
      <button type="button" class="launcher" aria-controls="challenge" aria-expanded="false">Try the X-ray challenge</button>
      <aside id="challenge" aria-labelledby="title" hidden>
        <div class="film">
          <div class="bar"><h2 id="title">Guess the X-ray</h2><button type="button" class="close" aria-label="Close X-ray challenge">×</button></div>
          <svg viewBox="110 304 480 318" role="img" aria-label="Wrist X-ray. An arrow points to a bone on the thumb side of the wrist, just above the radius.">
            <image width="716" height="626"/>
            <path class="pointer" d="M178 513H288 M278 506l10 7-10 7"/>
            <path class="outline" pathLength="1" hidden d="M273 510 Q275 492 294 482 Q313 469 331 471 Q336 474 331 490 Q329 515 340 531 L355 552 Q338 558 312 545 Q300 541 293 526 Q271 527 273 510Z"/>
          </svg>
        </div>
        <div class="body">
          <div aria-live="polite">
            <h3 class="prompt">Which wrist bone is marked?</h3>
            <div class="answer" hidden><h3>Scaphoid</h3><p>Follow the thumb down to the wrist. The outlined bone sits in the first row of carpal bones, beside the radius.</p></div>
          </div>
          <button type="button" class="action">Reveal answer</button>
          <details><summary>Made by Nikhil &amp; Charan</summary>
            <p>We’re AI-native developers interning at AI Karyashala. We built PG Notebook so medical students can explore anatomy through interactive animations after class.</p>
            <a href="https://commons.wikimedia.org/wiki/File:Handwurzel_und_Mittelhand_19j_weiblich.png" target="_blank" rel="noopener">Radiograph by Hellerhoff</a> (cropped and annotated) ·
            <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>
          </details>
        </div>
      </aside>
    `;
    const card = root.querySelector('aside');
    const launcher = root.querySelector('.launcher');
    const action = root.querySelector('.action');
    const answer = root.querySelector('.answer');
    const key = 'pg-notebook.xray.dismissed';
    root.querySelector('image').setAttribute('href', this.getAttribute('image-src') || './wrist.png');

    function showAnswer(shown) {
      root.querySelector('.prompt').hidden = shown;
      root.querySelector('.outline').toggleAttribute('hidden', !shown);
      root.querySelector('.pointer').toggleAttribute('hidden', shown);
      answer.hidden = !shown;
      action.textContent = shown ? 'Explore anatomy →' : 'Reveal answer';
    }
    function setOpen(open) {
      card.hidden = !open;
      launcher.setAttribute('aria-expanded', String(open));
    }
    function dismiss() {
      try { localStorage.setItem(key, '1'); } catch { /* Dismiss for this visit. */ }
      setOpen(false);
      launcher.focus({ preventScroll:true });
    }

    let dismissed = false;
    try { dismissed = localStorage.getItem(key) === '1'; } catch { /* Storage is optional. */ }
    setOpen(!dismissed);
    launcher.addEventListener('click', () => {
      showAnswer(false);
      root.querySelector('details').open = false;
      setOpen(true);
      action.focus();
    });
    root.querySelector('.close').addEventListener('click', dismiss);
    card.addEventListener('keydown', event => {
      if (event.key === 'Escape') dismiss();
    });
    action.addEventListener('click', () => {
      if (answer.hidden) {
        showAnswer(true);
        return;
      }
      dismiss();
      if (this.dispatchEvent(new Event('exploreanatomy', { cancelable:true }))) {
        location.assign('https://nikhilpyla.tech/NEET-PG/#/anatomy');
      }
    });
  }
}
customElements.define('pg-team-welcome', PGWelcomeCard);
