const apiKey = window.WEATHER_API_KEY;
const API = "https://api.openweathermap.org/data/2.5";
const STORE = "weather.pins.v1";
const MAX_PINS = 10;
const REFRESH_MS = 10 * 60 * 1000;

const form = document.querySelector(".search");
const input = document.querySelector(".city-input");
const searchBtn = document.querySelector(".search-btn");
const locateBtn = document.querySelector(".locate");
const msg = document.querySelector(".msg");
const hero = document.querySelector("#hero");
const pinList = document.querySelector("#pin-list");
const pinCount = document.querySelector(".count");

const state = { home: null, pins: [], failed: [], preview: null, selectedId: null };

const CLOUD =
  '<circle cx="14" cy="30" r="7"/><circle cx="24" cy="23" r="10"/><circle cx="35" cy="29" r="7"/><rect x="14" y="30" width="21" height="7" rx="3.5"/>';

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function request(path, params) {
  const qs = new URLSearchParams({ ...params, appid: apiKey, units: "metric" });
  const res = await fetch(`${API}/${path}?${qs}`);
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

async function loadCity(params) {
  const current = await request("weather", params);
  const { lat, lon } = current.coord;
  const forecast = await request("forecast", { lat, lon });
  return {
    id: current.id,
    name: current.name,
    country: current.sys.country,
    lat,
    lon,
    tz: current.timezone,
    current,
    list: forecast.list,
  };
}

function kindOf(w) {
  if (w.main === "Clear") return "clear";
  if (w.main === "Clouds") return w.icon.startsWith("02") ? "partly" : "clouds";
  if (w.main === "Drizzle" || w.main === "Rain") return "rain";
  if (w.main === "Thunderstorm") return "storm";
  if (w.main === "Snow") return "snow";
  return "mist";
}

const nightOf = (w) => w.icon.endsWith("n");

function rainChance(city) {
  return Math.max(0, ...city.list.slice(0, 4).map((e) => e.pop || 0));
}

function carryItems(city) {
  const { current } = city;
  const w = current.weather[0];
  const feels = current.main.feels_like;
  const day = !nightOf(w);
  const items = [];

  if (["Rain", "Drizzle", "Thunderstorm"].includes(w.main) || rainChance(city) >= 0.4) {
    items.push({ key: "umbrella", icon: "☂️", label: "Umbrella" });
  }
  if (w.main === "Snow") items.push({ key: "boots", icon: "🥾", label: "Snow boots" });
  if (feels <= 5) items.push({ key: "coat", icon: "🧣", label: "Heavy coat and scarf" });
  else if (feels <= 14) items.push({ key: "jacket", icon: "🧥", label: "Light jacket" });
  if (current.wind.speed >= 9) items.push({ key: "wind", icon: "💨", label: "Windbreaker" });
  if (day && w.main === "Clear" && feels >= 24) {
    items.push({ key: "shades", icon: "🕶️", label: "Sunglasses" });
    items.push({ key: "sunscreen", icon: "🧴", label: "Sunscreen" });
  }
  if (feels >= 28) items.push({ key: "water", icon: "💧", label: "Water bottle" });
  if (["Dust", "Sand", "Ash", "Smoke", "Haze"].includes(w.main)) {
    items.push({ key: "mask", icon: "😷", label: "Face mask" });
  }
  return items;
}

function dailyForecast(city) {
  const days = new Map();
  for (const e of city.list) {
    const local = new Date((e.dt + city.tz) * 1000);
    const day = local.toISOString().slice(0, 10);
    const gap = Math.abs(local.getUTCHours() - 12);
    const d = days.get(day) || { day, hi: -Infinity, pop: 0, best: null, gap: 99 };
    d.hi = Math.max(d.hi, e.main.temp_max);
    d.pop = Math.max(d.pop, e.pop || 0);
    if (gap < d.gap) {
      d.gap = gap;
      d.best = e;
    }
    days.set(day, d);
  }
  return [...days.values()].slice(0, 5);
}

function localClock(city) {
  const d = new Date(Date.now() + city.tz * 1000);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  const day = d.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
  return `${day}, ${time}`;
}

function wxIcon(kind, night) {
  const rays = '<path d="M24 5v5M24 38v5M5 24h5M38 24h5M10.5 10.5l3.5 3.5M34 34l3.5 3.5M10.5 37.5l3.5-3.5M34 14l3.5-3.5" stroke="#FFC857" stroke-width="2.4" stroke-linecap="round"/>';
  const sun = `<circle cx="24" cy="24" r="9" fill="#FFC857"/>${rays}`;
  const moon = '<path d="M30 8a16 16 0 1 0 10 28 13 13 0 0 1-10-28z" fill="#FEC2B5"/>';
  const cloud = (dy = 0, fill = "#F4EEFF") => `<g fill="${fill}" transform="translate(0 ${dy})">${CLOUD}</g>`;
  let body;

  if (kind === "clear") body = night ? moon : sun;
  else if (kind === "partly") {
    body = night
      ? `<path d="M34 5a9 9 0 1 0 6 16 7.5 7.5 0 0 1-6-16z" fill="#FEC2B5"/>${cloud(4)}`
      : `<circle cx="32" cy="16" r="7" fill="#FFC857"/>${cloud(4)}`;
  } else if (kind === "clouds") {
    body = `<g fill="#BCA2E7" transform="translate(8 -4) scale(.8)">${CLOUD}</g>${cloud(5)}`;
  } else if (kind === "rain") {
    body = `${cloud(-6)}<path d="M16 38l-2 5M24 38l-2 5M32 38l-2 5" stroke="#8EC9FF" stroke-width="2.4" stroke-linecap="round"/>`;
  } else if (kind === "storm") {
    body = `${cloud(-6)}<path d="M25 31l-5 8h4l-2 7 7-10h-4l2-5z" fill="#FFC857"/>`;
  } else if (kind === "snow") {
    body = `${cloud(-6)}<g fill="#fff"><circle cx="15" cy="38" r="1.9"/><circle cx="24" cy="42" r="1.9"/><circle cx="33" cy="38" r="1.9"/></g>`;
  } else {
    body = '<path d="M10 16h28M6 25h34M12 34h26" stroke="#BCA2E7" stroke-width="3" stroke-linecap="round"/>';
  }
  return `<svg class="wx" viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
}

function scene(kind, night, umbrella, cozy) {
  const parts = [];
  const star = (x, y) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#FEC2B5"/>`;
  const cloud = (x, y, s, o) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#F4EEFF" opacity="${o}">${CLOUD}</g>`;

  if (night) {
    parts.push('<path d="M206 20a20 20 0 1 0 14 34 16 16 0 0 1-14-34z" fill="#FEC2B5"/>');
    parts.push(star(160, 24), star(228, 86), star(22, 50), star(118, 12));
  } else if (kind === "clear" || kind === "partly") {
    parts.push('<circle cx="200" cy="40" r="32" fill="#FFC857" opacity=".25"/><circle cx="200" cy="40" r="22" fill="#FFC857"/>');
  }
  if (["clouds", "partly", "rain", "storm", "snow"].includes(kind)) {
    parts.push(cloud(night ? 96 : 148, 4, 1.8, 0.95), cloud(2, 34, 1.2, 0.55));
  }
  if (kind === "storm") {
    parts.push('<polygon points="208,66 196,88 206,88 200,108 222,80 211,80" fill="#FFC857"/>');
  }
  if (kind === "mist") {
    parts.push('<path d="M20 60h200M44 78h176M20 96h200" stroke="#BCA2E7" opacity=".5" stroke-width="4" stroke-linecap="round"/>');
  }
  if (kind === "rain" || kind === "storm") {
    [10, 40, 70, 100, 130, 160, 190, 222].forEach((x, i) => {
      parts.push(`<line class="fall" x1="${x}" y1="-10" x2="${x - 4}" y2="2" stroke="#8EC9FF" stroke-width="2" stroke-linecap="round" style="animation-delay:${-i * 0.17}s"/>`);
    });
  }
  if (kind === "snow") {
    [14, 48, 82, 116, 150, 184, 218].forEach((x, i) => {
      parts.push(`<circle class="fall slow" cx="${x}" cy="-6" r="2.4" fill="#fff" style="animation-delay:${-i * 0.45}s"/>`);
    });
  }

  const eyes =
    kind === "clear" && !night
      ? '<rect x="62" y="91" width="15" height="10" rx="4" fill="#2B1F45"/><rect x="83" y="91" width="15" height="10" rx="4" fill="#2B1F45"/><path d="M77 95h6" stroke="#2B1F45" stroke-width="2"/>'
      : '<circle cx="73" cy="96" r="2.4" fill="#2B1F45"/><circle cx="87" cy="96" r="2.4" fill="#2B1F45"/>';

  const scarf = cozy
    ? '<path d="M64 116q16 10 32 0l2 10q-18 10-36 0z" fill="#D277BD"/><path d="M92 124l8 24-9 2-5-22z" fill="#D277BD"/>'
    : "";

  const held = umbrella
    ? '<path d="M122 10v162a6 6 0 0 1-12 0" fill="none" stroke="#2B1F45" stroke-width="3" stroke-linecap="round"/>'
    : '<line x1="122" y1="60" x2="122" y2="176" stroke="#8A5A44" stroke-width="4" stroke-linecap="round"/><path d="M112 172h20l5 26h-30z" fill="#D9A066"/>';

  const canopy = umbrella
    ? '<g transform="translate(0 -46)"><path d="M18 78Q80 -62 142 78Q126 66 110 78Q95 66 80 78Q65 66 50 78Q34 66 18 78z" fill="#D277BD"/><path d="M80 78Q80 20 80 8Q50 20 50 78Q65 66 80 78z" fill="#BCA2E7" opacity=".55"/><circle cx="80" cy="8" r="3" fill="#2B1F45"/></g>'
    : "";

  const witch = `
    <g transform="translate(34 40)"><g class="bob">
      <path d="M48 200C50 140 62 118 80 118C98 118 110 140 112 200z" fill="#413F8A"/>
      ${held}
      <path d="M104 128Q124 138 122 152" fill="none" stroke="#413F8A" stroke-width="12" stroke-linecap="round"/>
      <circle cx="122" cy="154" r="6" fill="#FEC2B5"/>
      <ellipse cx="80" cy="102" rx="25" ry="24" fill="#553769"/>
      <circle cx="80" cy="98" r="20" fill="#FEC2B5"/>
      ${eyes}
      <circle cx="67" cy="104" r="3.5" fill="#D277BD" opacity=".55"/><circle cx="93" cy="104" r="3.5" fill="#D277BD" opacity=".55"/>
      <path d="M75 105q5 4 10 0" fill="none" stroke="#2B1F45" stroke-width="2" stroke-linecap="round"/>
      ${scarf}
      <ellipse cx="80" cy="80" rx="34" ry="8" fill="#2B1F45"/>
      <path d="M58 80L74 44Q86 26 102 34Q90 40 98 54L102 80z" fill="#2B1F45"/>
      <path d="M60 72Q80 78 100 72L102 80Q80 86 58 80z" fill="#D277BD"/>
      ${canopy}
      <ellipse cx="28" cy="190" rx="14" ry="10" fill="#2B1F45"/>
      <circle cx="28" cy="174" r="9" fill="#2B1F45"/>
      <path d="M20 168L22 157L27 165zM36 168L34 157L29 165z" fill="#2B1F45"/>
      <circle cx="25" cy="174" r="1.5" fill="#FFC857"/><circle cx="31" cy="174" r="1.5" fill="#FFC857"/>
      <path d="M41 192Q56 186 50 172" fill="none" stroke="#2B1F45" stroke-width="4" stroke-linecap="round"/>
    </g></g>`;

  return `<svg viewBox="0 0 240 240" role="img" aria-label="Illustration of a witch for the current weather">${parts.join("")}${witch}</svg>`;
}

const allCities = () => [state.home, ...state.pins].filter(Boolean);
const findById = (id) => allCities().find((c) => c.id === id) || (state.preview && state.preview.id === id ? state.preview : null);
const selectedCity = () => findById(state.selectedId);
const isPinned = (id) => allCities().some((c) => c.id === id);

function setMsg(text) {
  msg.textContent = text;
}

function persist() {
  const data = {
    home: state.home ? state.home.id : null,
    pins: [...state.pins.map((c) => c.id), ...state.failed],
  };
  try {
    localStorage.setItem(STORE, JSON.stringify(data));
  } catch (err) {
    return;
  }
}

function readStore() {
  try {
    const data = JSON.parse(localStorage.getItem(STORE));
    return { home: data.home || null, pins: Array.isArray(data.pins) ? data.pins : [] };
  } catch (err) {
    return { home: null, pins: [] };
  }
}

function renderHero() {
  const city = selectedCity();

  if (!city) {
    hero.innerHTML = `
      <div class="hero-body empty">
        <div class="scene">${scene("clear", false, false, false)}</div>
        <h2>No city selected</h2>
        <p>Search for a city or use your location, then pin it to keep it here.</p>
      </div>`;
    return;
  }

  const { current } = city;
  const w = current.weather[0];
  const kind = kindOf(w);
  const night = nightOf(w);
  const items = carryItems(city);
  const days = dailyForecast(city);
  const highs = days.map((d) => d.hi);
  const lo = Math.min(...highs);
  const hi = Math.max(...highs);
  const pinned = isPinned(city.id);
  const hasUmbrella = items.some((i) => i.key === "umbrella");
  const cozy = current.main.feels_like <= 14 || kind === "snow";

  const bars = days
    .map((d, i) => {
      const h = 32 + ((d.hi - lo) / (hi - lo || 1)) * 64;
      const label = i === 0 ? "Today" : new Date(`${d.day}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
      const rain = d.pop >= 0.3 ? `${Math.round(d.pop * 100)}%` : "";
      return `
        <li>
          <span class="hi">${Math.round(d.hi)}°</span>
          <span class="bar" style="height:${h}px"></span>
          <span class="mini">${wxIcon(kindOf(d.best.weather[0]), false)}</span>
          <span class="rain">${rain}</span>
          <span class="dow">${label}</span>
        </li>`;
    })
    .join("");

  const carry = items.length
    ? `<ul class="carry">${items.map((i) => `<li><span aria-hidden="true">${i.icon}</span>${i.label}</li>`).join("")}</ul>`
    : '<p class="none">Nothing extra needed today.</p>';

  hero.innerHTML = `
    <div class="hero-body">
      <div class="hero-top">
        <div>
          <h2>${esc(city.name)}, ${esc(city.country)}</h2>
          <p class="clock">${localClock(city)}</p>
        </div>
        <button class="btn ${pinned ? "ghost" : "primary"}" data-action="toggle-pin">${pinned ? "Unpin" : "Pin city"}</button>
      </div>

      <div class="hero-main">
        <div class="now">
          <p class="temp">${Math.round(current.main.temp)}<span>°C</span></p>
          <p class="desc">${esc(w.description)}</p>
          <p class="feels">Feels like ${Math.round(current.main.feels_like)}°</p>
        </div>
        <div class="scene">${scene(kind, night, hasUmbrella, cozy)}</div>
      </div>

      <dl class="stats">
        <div><dt>Humidity</dt><dd>${current.main.humidity}%</dd></div>
        <div><dt>Wind</dt><dd>${Math.round(current.wind.speed * 3.6)} km/h</dd></div>
        <div><dt>Rain, next 12 h</dt><dd>${Math.round(rainChance(city) * 100)}%</dd></div>
      </dl>

      <section>
        <h3>What to carry</h3>
        ${carry}
      </section>

      <section>
        <h3>5-day forecast</h3>
        <ul class="days">${bars}</ul>
      </section>
    </div>`;
}

function renderPins() {
  const rows = allCities();
  pinCount.textContent = `${state.pins.length} of ${MAX_PINS}`;

  if (!rows.length) {
    pinList.innerHTML = '<li class="empty">Pinned cities appear here.</li>';
    return;
  }

  pinList.innerHTML = rows
    .map((c) => {
      const w = c.current.weather[0];
      const items = carryItems(c);
      const sub = c === state.home ? "Current location" : esc(c.country);
      return `
        <li class="pin ${c.id === state.selectedId ? "selected" : ""}">
          <button class="pin-main" data-id="${c.id}">
            <span class="pin-icon">${wxIcon(kindOf(w), nightOf(w))}</span>
            <span class="pin-name"><strong>${esc(c.name)}</strong><small>${sub}</small></span>
            <span class="pin-carry" title="${items.map((i) => i.label).join(", ")}" aria-hidden="true">${items.slice(0, 3).map((i) => i.icon).join("")}</span>
            <span class="pin-temp">${Math.round(c.current.main.temp)}°</span>
          </button>
          <button class="pin-remove" data-remove="${c.id}" aria-label="Unpin ${esc(c.name)}">×</button>
        </li>`;
    })
    .join("");
}

function renderAll() {
  renderHero();
  renderPins();
}

function select(id) {
  state.selectedId = id;
  renderAll();
}

function togglePin() {
  const city = selectedCity();
  if (!city) return;

  if (isPinned(city.id)) {
    unpin(city.id);
    return;
  }
  if (state.pins.length >= MAX_PINS) {
    setMsg(`You can pin up to ${MAX_PINS} cities besides your location. Unpin one first.`);
    return;
  }
  state.pins.push(city);
  if (state.preview && state.preview.id === city.id) state.preview = null;
  persist();
  setMsg("");
  renderAll();
}

function unpin(id) {
  const city = findById(id);
  if (state.home && state.home.id === id) state.home = null;
  else state.pins = state.pins.filter((c) => c.id !== id);
  if (state.selectedId === id) state.preview = city;
  persist();
  setMsg("");
  renderAll();
}

async function withLoading(button, task, errorText) {
  button.disabled = true;
  button.classList.add("is-loading");
  try {
    await task();
  } catch (err) {
    setMsg(errorText);
  } finally {
    button.disabled = false;
    button.classList.remove("is-loading");
  }
}

function hasKey() {
  if (apiKey) return true;
  setMsg("Missing API key. Add one in config.js.");
  return false;
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = input.value.trim();
  if (!q || !hasKey()) return;

  withLoading(
    searchBtn,
    async () => {
      const city = await loadCity({ q });
      if (!findById(city.id)) state.preview = city;
      form.reset();
      setMsg("");
      select(city.id);
    },
    "No city found. Try adding a country code, for example paris,fr"
  );
});

locateBtn.addEventListener("click", () => {
  if (!hasKey()) return;
  if (!navigator.geolocation) {
    setMsg("Location is not available in this browser.");
    return;
  }

  locateBtn.disabled = true;
  locateBtn.classList.add("is-loading");

  const done = () => {
    locateBtn.disabled = false;
    locateBtn.classList.remove("is-loading");
  };

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      try {
        const city = await loadCity({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        state.pins = state.pins.filter((c) => c.id !== city.id);
        if (state.preview && state.preview.id === city.id) state.preview = null;
        state.home = city;
        persist();
        setMsg("");
        select(city.id);
      } catch (err) {
        setMsg("Could not load weather for your location.");
      } finally {
        done();
      }
    },
    () => {
      setMsg("Location access was blocked. Allow it in your browser settings, or search for your city.");
      done();
    },
    { timeout: 10000 }
  );
});

hero.addEventListener("click", (e) => {
  if (e.target.closest("[data-action='toggle-pin']")) togglePin();
});

pinList.addEventListener("click", (e) => {
  const remove = e.target.closest("[data-remove]");
  if (remove) {
    unpin(Number(remove.dataset.remove));
    return;
  }
  const row = e.target.closest("[data-id]");
  if (row) select(Number(row.dataset.id));
});

async function refresh() {
  const cities = allCities();
  const results = await Promise.allSettled(cities.map((c) => loadCity({ id: c.id })));
  results.forEach((r, i) => {
    if (r.status !== "fulfilled") return;
    if (cities[i] === state.home) state.home = r.value;
    else {
      const idx = state.pins.indexOf(cities[i]);
      if (idx >= 0) state.pins[idx] = r.value;
    }
  });
  renderAll();
}

async function init() {
  renderAll();
  if (!apiKey) {
    setMsg("Missing API key. Add one in config.js.");
    return;
  }

  setInterval(refresh, REFRESH_MS);

  const saved = readStore();
  if (!saved.home && !saved.pins.length) return;

  setMsg("Loading your cities…");
  const ids = [saved.home, ...saved.pins].filter(Boolean);
  const results = await Promise.allSettled(ids.map((id) => loadCity({ id })));

  results.forEach((r, i) => {
    if (r.status !== "fulfilled") {
      state.failed.push(ids[i]);
    } else if (ids[i] === saved.home && i === 0) {
      state.home = r.value;
    } else {
      state.pins.push(r.value);
    }
  });

  state.selectedId = state.home ? state.home.id : state.pins[0] ? state.pins[0].id : null;
  setMsg(state.failed.length ? "Some cities could not be loaded. Check your connection." : "");
  renderAll();
}

init();
