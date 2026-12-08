/* Small script for every page – no framework needed */
{
  // Mobile menu
  const header = document.querySelector('.site-header');
  const menuButton = document.querySelector('.menu-btn');
  if (menuButton && header) {
    menuButton.addEventListener('click', () => {
      const open = header.classList.toggle('open');
      menuButton.setAttribute('aria-expanded', open);
      menuButton.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && header.classList.contains('open')) {
        header.classList.remove('open');
        menuButton.setAttribute('aria-expanded', false);
        menuButton.setAttribute('aria-label', 'Menü öffnen');
        menuButton.focus();
      }
    });
  }

  // Border below the header once the page is scrolled
  const updateScrolled = () => header && header.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', updateScrolled, { passive: true });
  updateScrolled();

  // Images: if a file is missing, the placeholder with the file name stays visible
  for (const img of document.querySelectorAll('.image img')) {
    const remove = () => img.remove();
    if (img.complete && img.naturalWidth === 0) remove();
    else img.addEventListener('error', remove);
  }

  // Contact form: sent to our own Node server via fetch (/api/contact).
  // Without JavaScript it still works through the regular form action /contact/send.
  const form = document.querySelector('#contact-form');
  if (form) {
    const status = document.querySelector('#form-status');
    const submitButton = form.querySelector('button[type="submit"]');
    const ERROR_MESSAGE =
      'Das hat leider nicht geklappt. Bitte versuche es später noch einmal oder schreib mir direkt an hello@kristinavogel.com.';
    const showStatus = (text) => {
      status.hidden = false;
      status.textContent = text;
    };
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      submitButton.disabled = true;
      showStatus('Wird gesendet …');
      try {
        const response = await fetch('/api/contact', {
          method: 'POST',
          body: new FormData(form),
          headers: { Accept: 'application/json' },
        });
        const result = await response.json().catch(() => ({}));
        if (response.ok && result.ok) form.reset();
        showStatus(result.message || ERROR_MESSAGE);
      } catch {
        showStatus(ERROR_MESSAGE);
      } finally {
        submitButton.disabled = false;
      }
    });
  }
}

/* My path: stations change while scrolling, the galaxy zooms along */
{
  const journey = document.querySelector('.journey');
  if (journey) {
    journey.classList.add('journey-active');
    const n = +getComputedStyle(journey).getPropertyValue('--n') || 6;
    const stations = journey.querySelectorAll('.journey-station');
    let active = -1;
    let target = 0; // scroll progress 0…1, the galaxy follows smoothly
    const show = (i) => {
      if (i === active) return;
      active = i;
      stations.forEach((station, k) => {
        station.classList.toggle('active', k === i);
        // Links in hidden stations are not reachable by keyboard (screen readers still read every station)
        station.querySelectorAll('a').forEach((link) => {
          if (k === i) link.removeAttribute('tabindex');
          else link.setAttribute('tabindex', '-1');
        });
      });
    };
    const updateProgress = () => {
      const rect = journey.getBoundingClientRect();
      const distance = rect.height - window.innerHeight;
      const progress = Math.min(1, Math.max(0, -rect.top / (distance || 1)));
      target = progress;
      show(Math.min(n - 1, Math.floor(progress * n)));
    };
    const jumpTo = (i) => {
      const rect = journey.getBoundingClientRect();
      const distance = rect.height - window.innerHeight;
      window.scrollTo({ top: window.scrollY + rect.top + distance * ((i + 0.5) / n), behavior: 'smooth' });
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
    updateProgress();

    /* The galaxy as an illustration, seen slightly from the front at an angle.
       It rotates while scrolling; the star of the active station comes to the front,
       grows and glows pink. The other stations remain visible as small stars. */
    const svg = journey.querySelector('.journey-galaxy');
    if (svg) {
      const NS = 'http://www.w3.org/2000/svg';
      const el = (name, attrs, parent) => {
        const node = document.createElementNS(NS, name);
        for (const key in attrs) node.setAttribute(key, attrs[key]);
        parent && parent.appendChild(node);
        return node;
      };
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const arms = svg.querySelector('.g-arms');
      const starGroup = svg.querySelector('.g-stars');
      const CX = 200, CY = 196, TILT = 0.56, S = 1.0; // TILT: how obliquely we look at the disc
      const spiral = (r, arm) => arm * Math.PI + 3.3 * Math.log(r / 14);

      // Disc and core
      const disc = el('ellipse', { fill: 'url(#disc)' }, arms);
      const lines = [0, 1].map(() =>
        el('path', { fill: 'none', stroke: '#94abf9', 'stroke-width': 1.2, 'stroke-opacity': 0.45, 'stroke-linecap': 'round' }, arms),
      );
      const STATION_RADII = [150, 128, 105, 83, 61, 39];
      const dots = [];
      for (let arm = 0; arm < 2; arm++) {
        for (let r = 22; r <= 158; r += 13) {
          if (STATION_RADII.some((s, i) => i % 2 === arm && Math.abs(s - r) < 8)) continue;
          dots.push({ r, w: spiral(r, arm), e: el('circle', { fill: (r / 13) % 2 < 1 ? '#94abf9' : '#b9c6fb' }, arms) });
        }
      }
      const coreGlow = el('circle', { fill: 'url(#core-glow)' }, arms);
      const core = el('circle', { fill: '#f598ff' }, arms);

      // Station stars (same shape as the logo star)
      const SHAPE = 'M0 -13C.8 -5 5 -.8 13 0C5 .8 .8 5 0 13C-.8 5 -5 .8 -13 0C-5 -.8 -.8 -5 0 -13Z';
      const stars = STATION_RADII.slice(0, n).map((r, i) => {
        const g = el('g', { class: 'station-star' }, starGroup);
        el('circle', { class: 'star-halo', r: 30, fill: 'url(#halo)' }, g);
        el('circle', { r: 18, fill: 'transparent' }, g);
        el('path', { class: 'star-shape', d: SHAPE }, g);
        g.addEventListener('click', () => jumpTo(i));
        return { r, w: spiral(r, i % 2) + 0.12, g };
      });

      // Rotation angle per station: its star is then at the front (bottom of the ellipse)
      const FRONT = Math.PI / 2 + 0.25;
      const angles = [];
      let previous = null;
      for (const star of stars) {
        let d = FRONT - star.w;
        if (previous !== null) {
          while (d > previous) d -= 2 * Math.PI;
          while (previous - d > 2 * Math.PI) d += 2 * Math.PI;
        }
        angles.push(d);
        previous = d;
      }
      const pose = () => {
        const f = Math.max(0, Math.min(n - 1, target * n - 0.5));
        const k = Math.floor(f), k2 = Math.min(n - 1, k + 1), u = f - k, w = u * u * (3 - 2 * u);
        return { rotation: angles[k] + (angles[k2] - angles[k]) * w, f };
      };
      let current = null;
      let running = false;
      let lastActive = -1;
      const draw = ({ rotation, f }) => {
        const zoom = S * (1 + 0.22 * (f / Math.max(1, n - 1))); // a little closer with every station
        const project = (r, w) => {
          const a = w + rotation, x = Math.cos(a) * r, y = Math.sin(a) * r;
          const depth = (Math.sin(a) + 1) / 2; // 0 = back, 1 = front
          const p = 0.82 + 0.36 * depth; // perspective: larger at the front
          return { x: CX + x * zoom * p, y: CY + y * TILT * zoom * p, depth, p };
        };
        disc.setAttribute('cx', CX);
        disc.setAttribute('cy', CY + 6);
        disc.setAttribute('rx', 178 * zoom);
        disc.setAttribute('ry', 178 * TILT * zoom * 1.1);
        lines.forEach((line, arm) => {
          let d = '';
          for (let r = 14; r <= 162; r += 3) {
            const q = project(r, spiral(r, arm));
            d += (d ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1);
          }
          line.setAttribute('d', d);
        });
        for (const dot of dots) {
          const o = project(dot.r, dot.w);
          dot.e.setAttribute('cx', o.x.toFixed(1));
          dot.e.setAttribute('cy', o.y.toFixed(1));
          dot.e.setAttribute('r', ((4.2 - dot.r / 60) * o.p).toFixed(2));
          dot.e.setAttribute('opacity', (0.35 + 0.5 * o.depth).toFixed(2));
        }
        coreGlow.setAttribute('cx', CX);
        coreGlow.setAttribute('cy', CY);
        coreGlow.setAttribute('r', 46 * zoom);
        core.setAttribute('cx', CX);
        core.setAttribute('cy', CY);
        core.setAttribute('r', 10 * zoom);
        stars.forEach((star, i) => {
          const o = project(star.r, star.w);
          const near = Math.max(0, 1 - Math.abs(f - i)); // 1 = active station
          const s = 0.5 + 0.25 * o.depth + 0.95 * near;
          star.g.setAttribute('transform', `translate(${o.x.toFixed(1)} ${o.y.toFixed(1)}) scale(${s.toFixed(3)})`);
          star.g.setAttribute('opacity', (0.55 + 0.45 * Math.max(o.depth, near)).toFixed(2));
        });
        if (active !== lastActive && stars[active]) {
          // the active star is drawn on top
          lastActive = active;
          stars.forEach((star, k) => star.g.classList.toggle('active', k === active));
          starGroup.appendChild(stars[active].g);
        }
      };
      const step = () => {
        const goal = pose();
        if (current === null || reducedMotion) current = goal;
        else current = { rotation: current.rotation + (goal.rotation - current.rotation) * 0.1, f: current.f + (goal.f - current.f) * 0.1 };
        draw(current);
        if (Math.abs(goal.rotation - current.rotation) > 0.001 || Math.abs(goal.f - current.f) > 0.001) requestAnimationFrame(step);
        else running = false;
      };
      const start = () => {
        if (!running) {
          running = true;
          requestAnimationFrame(step);
        }
      };
      window.addEventListener('scroll', start, { passive: true });
      window.addEventListener('resize', start);
      current = pose();
      draw(current);
    }
  }
}
