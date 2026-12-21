(function () {
  "use strict";

  const root = document.getElementById("visitor-tracker");
  const toggleBtn = document.getElementById("visitor-toggle");
  const panel = document.getElementById("visitor-panel");
  const summaryEl = document.getElementById("visitor-summary");
  const canvas = document.getElementById("visitor-globe-canvas");
  const tooltipEl = document.getElementById("visitor-tooltip");

  if (!root || !toggleBtn || !panel || !canvas) return;

  const HOME = { name: "Singapore (NTU)", lon: 103.8198, lat: 1.3521, home: true };

  // Recognizable simplified world continent polygons [lon, lat]
  const CONTINENTS = [
    // North America
    [[-166,62],[-148,70],[-125,70],[-105,68],[-92,62],[-80,62],[-65,53],[-55,47],[-67,44],[-76,35],[-81,25],[-88,21],[-97,18],[-84,9],[-79,8],[-88,14],[-105,20],[-117,32],[-124,42],[-130,54],[-150,60],[-166,62]],
    // Greenland
    [[-52,60],[-42,60],[-20,70],[-22,82],[-48,82],[-60,74],[-52,60]],
    // South America
    [[-80,9],[-72,11],[-60,8],[-50,0],[-35,-6],[-38,-15],[-42,-23],[-53,-34],[-65,-42],[-68,-54],[-74,-52],[-72,-35],[-71,-18],[-81,-5],[-80,9]],
    // Europe
    [[-10,36],[-9,43],[-2,43],[2,51],[8,54],[10,58],[5,61],[15,68],[28,70],[40,66],[48,55],[40,46],[28,41],[22,37],[16,40],[12,44],[5,43],[-5,36],[-10,36]],
    // UK & Ireland
    [[-6,50],[2,51],[1,56],[-5,58],[-6,50]],
    // Africa
    [[-17,15],[-12,28],[-5,35],[10,37],[25,31],[33,31],[43,12],[51,11],[41,-2],[40,-15],[33,-26],[20,-35],[15,-26],[12,-12],[9,4],[-8,5],[-17,15]],
    // Asia
    [[28,41],[40,46],[52,46],[62,55],[75,68],[105,74],[140,70],[168,65],[162,56],[142,54],[136,42],[128,35],[122,31],[120,23],[109,20],[105,10],[100,13],[96,17],[88,22],[78,8],[72,21],[62,25],[50,29],[44,13],[35,30],[28,37],[28,41]],
    // Japan
    [[130,31],[136,34],[141,38],[145,44],[140,42],[135,36],[130,31]],
    // Maritime SE Asia
    [[96,5],[104,-6],[115,-8],[125,-8],[120,-2],[106,0],[96,5]],
    // Australia
    [[114,-22],[123,-17],[131,-12],[136,-12],[143,-11],[153,-26],[150,-37],[138,-35],[128,-32],[115,-34],[114,-22]],
    // New Zealand
    [[167,-46],[174,-41],[178,-37],[173,-35],[167,-46]]
  ];

  // Default research-hub arcs shown when no persistent Worker API is connected yet
  const DEFAULT_CITIES = [
    { name: "Beijing", lon: 116.4, lat: 39.9 },
    { name: "Shanghai", lon: 121.5, lat: 31.2 },
    { name: "Jinan", lon: 117.0, lat: 36.65 },
    { name: "Hong Kong", lon: 114.17, lat: 22.32 },
    { name: "Tokyo", lon: 139.69, lat: 35.69 },
    { name: "Seoul", lon: 126.98, lat: 37.57 },
    { name: "Sydney", lon: 151.21, lat: -33.87 },
    { name: "London", lon: -0.13, lat: 51.51 },
    { name: "Zurich", lon: 8.54, lat: 47.37 },
    { name: "San Francisco", lon: -122.42, lat: 37.77 },
    { name: "Boston", lon: -71.06, lat: 42.36 },
    { name: "New York", lon: -74.01, lat: 40.71 }
  ];

  const PALETTE = ["#fb923c", "#f59e0b", "#38bdf8", "#34d399", "#f472b6", "#a78bfa"];

  function pointInPoly(lon, lat, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1];
      const xj = poly[j][0], yj = poly[j][1];
      const intersect = ((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / (yj - yi + 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function isLand(lon, lat) {
    for (let i = 0; i < CONTINENTS.length; i++) {
      if (pointInPoly(lon, lat, CONTINENTS[i])) return true;
    }
    return false;
  }

  // Precompute land dots once
  const LAND_DOTS = [];
  for (let lat = -58; lat <= 78; lat += 3.8) {
    const step = 3.8 / Math.max(0.28, Math.cos(lat * Math.PI / 180));
    for (let lon = -176; lon <= 178; lon += step) {
      if (isLand(lon, lat)) LAND_DOTS.push([lon, lat]);
    }
  }

  function isDarkMode() {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "dark") return true;
    if (attr === "light") return false;
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  function project(lon, lat, rotLon, rotLat, R, cx, cy) {
    const lam = (lon - rotLon) * Math.PI / 180;
    const phi = lat * Math.PI / 180;
    const phi0 = rotLat * Math.PI / 180;
    const x = Math.cos(phi) * Math.sin(lam);
    const y = Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * Math.cos(phi) * Math.cos(lam);
    const z = Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * Math.cos(phi) * Math.cos(lam);
    return { x: cx + x * R, y: cy - y * R, z };
  }

  // Draw a cute tiny origami paper plane pointing along angle `rad`
  function drawPaperPlane(ctx, x, y, rad, color, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rad);

    // Outer white soft border so plane stays super crisp over dots
    ctx.beginPath();
    ctx.moveTo(size * 1.35, 0);
    ctx.lineTo(-size * 0.95, -size * 0.85);
    ctx.lineTo(-size * 0.45, 0);
    ctx.lineTo(-size * 0.95, size * 0.85);
    ctx.closePath();
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.fill();

    // Main pastel wing fill
    ctx.beginPath();
    ctx.moveTo(size * 1.25, 0);
    ctx.lineTo(-size * 0.85, -size * 0.75);
    ctx.lineTo(-size * 0.4, 0);
    ctx.lineTo(-size * 0.85, size * 0.75);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    // Subtle fold crease
    ctx.beginPath();
    ctx.moveTo(size * 1.2, 0);
    ctx.lineTo(-size * 0.4, 0);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
    ctx.lineWidth = 0.85;
    ctx.stroke();

    ctx.restore();
  }

  let cities = DEFAULT_CITIES.slice();
  let visitorCity = null;
  let rotLon = 95;
  let rotLat = 20;
  let dragging = false;
  let lastX = 0, lastY = 0;
  let animId = null;
  let t = 0.35;
  let projectedPins = [];
  let dataLoaded = false;

  const SIZE = 280;
  const ctx = canvas.getContext("2d");

  function setupCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    canvas.style.width = SIZE + "px";
    canvas.style.height = SIZE + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function render() {
    const dark = isDarkMode();
    const cx = SIZE / 2;
    const cy = SIZE / 2;
    const R = 108;

    ctx.clearRect(0, 0, SIZE, SIZE);

    // Soft sunny / dreamy atmosphere halo
    const halo = ctx.createRadialGradient(cx - 14, cy - 16, R * 0.7, cx, cy, R + 24);
    if (dark) {
      halo.addColorStop(0, "rgba(122, 168, 209, 0.22)");
      halo.addColorStop(0.6, "rgba(217, 180, 94, 0.10)");
      halo.addColorStop(1, "rgba(15, 17, 19, 0)");
    } else {
      halo.addColorStop(0, "rgba(56, 189, 248, 0.16)");
      halo.addColorStop(0.62, "rgba(251, 146, 60, 0.10)");
      halo.addColorStop(1, "rgba(255, 255, 255, 0)");
    }
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, R + 24, 0, Math.PI * 2);
    ctx.fill();

    // Ocean sphere
    const ocean = ctx.createRadialGradient(cx - 34, cy - 36, 14, cx, cy, R);
    if (dark) {
      ocean.addColorStop(0, "#23364a");
      ocean.addColorStop(0.55, "#162433");
      ocean.addColorStop(1, "#0d1620");
    } else {
      ocean.addColorStop(0, "#ffffff");
      ocean.addColorStop(0.5, "#e6f5ff");
      ocean.addColorStop(1, "#bfe3fa");
    }
    ctx.fillStyle = ocean;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = dark ? "rgba(122, 168, 209, 0.25)" : "rgba(125, 180, 216, 0.42)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Dotted mint-sage land
    for (let i = 0; i < LAND_DOTS.length; i++) {
      const p = project(LAND_DOTS[i][0], LAND_DOTS[i][1], rotLon, rotLat, R, cx, cy);
      if (p.z > 0.03) {
        const alpha = dark ? (0.28 + 0.52 * p.z) : (0.32 + 0.54 * p.z);
        ctx.fillStyle = dark
          ? `rgba(132, 184, 159, ${alpha.toFixed(2)})`
          : `rgba(104, 178, 142, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.45 + p.z * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Arcs flying toward Singapore (NTU)
    const pHome = project(HOME.lon, HOME.lat, rotLon, rotLat, R, cx, cy);
    projectedPins = [];
    if (pHome.z > 0.05) {
      projectedPins.push({ x: pHome.x, y: pHome.y, label: HOME.name, count: null });
    }

    cities.forEach((city, idx) => {
      const pSrc = project(city.lon, city.lat, rotLon, rotLat, R, cx, cy);
      const color = city.isCurrentVisitor ? "#f97316" : PALETTE[idx % PALETTE.length];
      const isAtHome = Math.hypot(city.lat - HOME.lat, city.lon - HOME.lon) < 0.8;

      if (pSrc.z > 0.05) {
        projectedPins.push({
          x: pSrc.x,
          y: pSrc.y,
          label: city.name + (city.isCurrentVisitor ? " (You!)" : ""),
          count: city.count || null
        });
      }

      // Draw curved pastel arc when endpoint is outside Singapore and visible
      if (!isAtHome && pSrc.z > -0.18 && pHome.z > -0.18) {
        const midX = (pSrc.x + pHome.x) / 2;
        const midY = (pSrc.y + pHome.y) / 2;
        const dx = midX - cx;
        const dy = midY - cy;
        const d = Math.hypot(dx, dy) || 1;
        const span = Math.hypot(pSrc.x - pHome.x, pSrc.y - pHome.y);
        const lift = Math.min(44, 16 + span * 0.24);
        const ctrlX = midX + (dx / d) * lift;
        const ctrlY = midY + (dy / d) * lift;

        const visAlpha = Math.max(0.18, Math.min(0.68, (pSrc.z + pHome.z + 0.5) * 0.42));

        ctx.save();
        ctx.strokeStyle = color;
        ctx.globalAlpha = city.isCurrentVisitor ? 0.85 : visAlpha;
        ctx.lineWidth = city.isCurrentVisitor ? 2.1 : 1.55;
        ctx.setLineDash([3.5, 3.5]);
        ctx.beginPath();
        ctx.moveTo(pSrc.x, pSrc.y);
        ctx.quadraticCurveTo(ctrlX, ctrlY, pHome.x, pHome.y);
        ctx.stroke();
        ctx.restore();

        // Flying origami paper plane along quadratic bezier curve
        const speed = city.isCurrentVisitor ? 0.36 : 0.24;
        const u = (t * speed + idx * 0.17) % 1;
        const omt = 1 - u;
        const qx = omt * omt * pSrc.x + 2 * omt * u * ctrlX + u * u * pHome.x;
        const qy = omt * omt * pSrc.y + 2 * omt * u * ctrlY + u * u * pHome.y;
        const tx = 2 * omt * (ctrlX - pSrc.x) + 2 * u * (pHome.x - ctrlX);
        const ty = 2 * omt * (ctrlY - pSrc.y) + 2 * u * (pHome.y - ctrlY);
        const angle = Math.atan2(ty, tx);

        drawPaperPlane(ctx, qx, qy, angle, color, city.isCurrentVisitor ? 5.2 : 4.1);
      }

      // Source pastel pebble
      if (pSrc.z > 0.04) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(pSrc.x, pSrc.y, city.isCurrentVisitor ? 3.8 : 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    });

    // Warm sun pulse at Singapore (NTU)
    if (pHome.z > 0.02) {
      const pulse = (t * 0.85) % 1;
      ctx.strokeStyle = `rgba(249, 115, 22, ${((1 - pulse) * 0.6).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pHome.x, pHome.y, 5 + pulse * 11, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "rgba(251, 146, 60, 0.28)";
      ctx.beginPath();
      ctx.arc(pHome.x, pHome.y, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.arc(pHome.x, pHome.y, 4.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fffbeb";
      ctx.beginPath();
      ctx.arc(pHome.x, pHome.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function loop() {
    t += 0.014;
    if (!dragging) {
      rotLon += 0.12;
      if (rotLon > 180) rotLon -= 360;
    }
    render();
    animId = requestAnimationFrame(loop);
  }

  function startAnim() {
    if (animId) return;
    setupCanvas();
    loop();
  }

  function stopAnim() {
    if (animId) {
      cancelAnimationFrame(animId);
      animId = null;
    }
  }

  // Record visit once per browser session on page load (just like genli.top)
  const apiUrl = (root.getAttribute("data-api-url") || "").trim().replace(/\/$/, "");
  let collectPromise = Promise.resolve();
  if (apiUrl && window.location.protocol.startsWith("http")) {
    const sessionKey = "jensen_visitor_collected_v1";
    if (!sessionStorage.getItem(sessionKey)) {
      sessionStorage.setItem(sessionKey, "1");
      collectPromise = fetch(apiUrl + "/collect", { method: "POST", mode: "cors" }).catch(() => {});
    }
  }

  // Load real stats if Cloudflare Worker API is configured; otherwise greet current visitor via GeoJS
  async function loadVisitorData() {
    if (dataLoaded) return;
    dataLoaded = true;

    if (apiUrl) {
      try {
        await collectPromise;
        const res = await fetch(apiUrl + "/stats", { mode: "cors" });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.locations) && data.locations.length) {
            cities = data.locations.slice(0, 32).map((loc) => ({
              name: loc.city && loc.country && loc.city.toLowerCase() !== loc.country.toLowerCase()
                ? `${loc.city}, ${loc.country}`
                : (loc.city || loc.country || "Visitor"),
              lon: Number(loc.lon),
              lat: Number(loc.lat),
              count: loc.count || 1
            })).filter((c) => Number.isFinite(c.lon) && Number.isFinite(c.lat));
          }
          if (summaryEl && data.totalVisits) {
            const cLabel = data.countries === 1 ? "country" : "countries";
            const cityLabel = data.cities === 1 ? "city" : "cities";
            summaryEl.innerHTML =
              `✈️ <strong>${Number(data.totalVisits).toLocaleString()}</strong> visits from ` +
              `<strong>${data.countries || 1}</strong> ${cLabel} &amp; <strong>${data.cities || 1}</strong> ${cityLabel}`;
          }
          return;
        }
      } catch (_) {}
    }

    // Zero-backend mode: detect current visitor's real city and fly a live paper plane to Singapore
    try {
      const res = await fetch("https://get.geojs.io/v1/ip/geo.json");
      if (res.ok) {
        const g = await res.json();
        const lat = parseFloat(g.latitude);
        const lon = parseFloat(g.longitude);
        const cityName = (g.city || "").trim();
        const countryName = (g.country || "").trim();
        const label = cityName && countryName && cityName.toLowerCase() !== countryName.toLowerCase()
          ? `${cityName}, ${countryName}`
          : (cityName || countryName);
        if (Number.isFinite(lat) && Number.isFinite(lon) && label) {
          const isLocalSG = countryName.toLowerCase() === "singapore" || Math.hypot(lat - HOME.lat, lon - HOME.lon) < 0.8;
          if (!isLocalSG) {
            visitorCity = { name: label, lon, lat, isCurrentVisitor: true };
            cities = [visitorCity].concat(DEFAULT_CITIES);
            rotLon = lon;
            rotLat = Math.max(-25, Math.min(40, lat * 0.55));
          }
          if (summaryEl) {
            const safeLabel = label.replace(/</g, "&lt;");
            summaryEl.innerHTML = isLocalSG
              ? `✈️ Hello, neighbor in <strong>${safeLabel}</strong> — paper planes flying in!`
              : `✈️ Hello from <strong>${safeLabel}</strong> — flying to <strong>Singapore</strong>!`;
          }
        }
      }
    } catch (_) {}
  }

  // Pointer drag rotation + city hover tooltip
  function onDown(clientX, clientY) {
    dragging = true;
    lastX = clientX;
    lastY = clientY;
    canvas.style.cursor = "grabbing";
  }

  function onMove(clientX, clientY) {
    if (dragging) {
      const dx = clientX - lastX;
      const dy = clientY - lastY;
      lastX = clientX;
      lastY = clientY;
      rotLon -= dx * 0.45;
      rotLat = Math.max(-55, Math.min(55, rotLat + dy * 0.38));
      if (tooltipEl) tooltipEl.hidden = true;
      return;
    }

    if (!tooltipEl) return;
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    let hit = null;
    for (let i = 0; i < projectedPins.length; i++) {
      const pin = projectedPins[i];
      if (Math.hypot(mx - pin.x, my - pin.y) < 11) {
        hit = pin;
        break;
      }
    }
    if (hit) {
      tooltipEl.textContent = hit.count ? `${hit.label} · ${hit.count}` : hit.label;
      tooltipEl.style.left = Math.max(24, Math.min(SIZE - 24, hit.x)) + "px";
      tooltipEl.style.top = Math.max(16, hit.y - 14) + "px";
      tooltipEl.hidden = false;
      canvas.style.cursor = "pointer";
    } else {
      tooltipEl.hidden = true;
      canvas.style.cursor = "grab";
    }
  }

  function onUp() {
    dragging = false;
    canvas.style.cursor = "grab";
  }

  canvas.addEventListener("mousedown", (e) => onDown(e.clientX, e.clientY));
  window.addEventListener("mousemove", (e) => {
    if (dragging || e.target === canvas) onMove(e.clientX, e.clientY);
  });
  window.addEventListener("mouseup", onUp);
  canvas.addEventListener("mouseleave", () => {
    if (!dragging && tooltipEl) tooltipEl.hidden = true;
  });

  canvas.addEventListener("touchstart", (e) => {
    if (e.touches.length === 1) onDown(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  window.addEventListener("touchmove", (e) => {
    if (dragging && e.touches.length === 1) onMove(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  window.addEventListener("touchend", onUp);

  // Toggle open / collapse (matches genli.top interaction)
  toggleBtn.addEventListener("click", () => {
    const expanded = toggleBtn.getAttribute("aria-expanded") === "true";
    const next = !expanded;
    toggleBtn.setAttribute("aria-expanded", String(next));
    toggleBtn.textContent = next ? "Hide Map" : "✈️ Visitor Map";
    panel.hidden = !next;
    if (next) {
      loadVisitorData();
      startAnim();
    } else {
      stopAnim();
    }
  });

  // Also support initial preview query ?map=open for instant testing/inspection
  if (new URLSearchParams(window.location.search).get("map") === "open") {
    toggleBtn.click();
  }
})();
