/* ---------------------------------------------------------
   WeatherVista — data layer + render layer
   API: Visual Crossing Timeline (unchanged from original)
   Location lookup: geolocation-db.com (unchanged from original)
--------------------------------------------------------- */

const API_KEY = "EJ6UBL2JEQGYB3AA4ENASN62J";

const el = {
  temp: document.getElementById("temp"),
  unitLabel: document.getElementById("unit-label"),
  tempMin: document.getElementById("temp-min"),
  tempMax: document.getElementById("temp-max"),
  date: document.getElementById("date-time"),
  condition: document.getElementById("condition"),
  rain: document.getElementById("rain"),
  location: document.getElementById("location"),
  feelsLike: document.getElementById("feels-like"),
  pressure: document.getElementById("pressure"),
  gaugeProgress: document.getElementById("gaugeProgress"),
  uvIndex: document.getElementById("uv-index"),
  uvText: document.getElementById("uv-text"),
  windSpeed: document.getElementById("wind-speed"),
  windStatus: document.getElementById("wind-status"),
  windDirText: document.getElementById("wind-dir-text"),
  compassNeedle: document.getElementById("compassNeedle"),
  sunDot: document.getElementById("sunDot"),
  sunRise: document.getElementById("sun-rise"),
  sunSet: document.getElementById("sun-set"),
  humidity: document.querySelector(".humidity"),
  humidityStatus: document.querySelector(".humidity-status"),
  visibility: document.querySelector(".visibilty"),
  visibilityStatus: document.querySelector(".visibilty-status"),
  dewPoint: document.getElementById("dew-point"),
  dewUnit: document.getElementById("dew-unit"),
  dewStatus: document.getElementById("dew-status"),
  cloudRing: document.getElementById("cloudRing"),
  cloudCoverText: document.getElementById("cloud-cover-text"),
  moonIcon: document.getElementById("moonIcon"),
  moonPhaseText: document.getElementById("moon-phase-text"),
  refreshBtn: document.getElementById("refresh"),
  updatedText: document.getElementById("updated-text"),
  searchForm: document.getElementById("search"),
  search: document.getElementById("query"),
  suggestions: document.getElementById("suggestions"),
  locateBtn: document.getElementById("locate"),
  celciusBtn: document.querySelector(".celcius"),
  fahrenheitBtn: document.querySelector(".fahrenheit"),
  hourlyBtn: document.querySelector(".hourly"),
  weekBtn: document.querySelector(".week"),
  weatherCards: document.getElementById("weather-cards"),
  toast: document.getElementById("toast"),
};

let currentCity = "";
let currentUnit = "c";
let hourlyOrWeek = "week";
let lastData = null; // cached API response so unit/span toggles don't re-fetch
let lastFetchedAt = null;

/* ---------------------------------------------------------
   Toast (replaces alert())
--------------------------------------------------------- */
let toastTimer;
function toast(message) {
  el.toast.textContent = message;
  el.toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove("show"), 3200);
}

/* ---------------------------------------------------------
   Date / time
--------------------------------------------------------- */
function getDateTime() {
  const now = new Date();
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  let hour = now.getHours() % 12 || 12;
  let minute = now.getMinutes();
  minute = minute < 10 ? "0" + minute : minute;
  return `${days[now.getDay()]}, ${hour}:${minute}`;
}
el.date.textContent = getDateTime();
setInterval(() => (el.date.textContent = getDateTime()), 1000 * 30);

/* ---------------------------------------------------------
   Locate via IP, then fetch weather
--------------------------------------------------------- */
function getPublicIp() {
  el.locateBtn.classList.add("locating");
  fetch("https://geolocation-db.com/json/")
    .then((r) => r.json())
    .then((data) => {
      currentCity = data.city || "Karachi";
      getWeatherData(currentCity, currentUnit, hourlyOrWeek);
    })
    .catch(() => {
      toast("Couldn't detect your location — try searching a city instead");
    })
    .finally(() => el.locateBtn.classList.remove("locating"));
}
getPublicIp();
el.locateBtn.addEventListener("click", getPublicIp);

/* ---------------------------------------------------------
   Fetch + render
--------------------------------------------------------- */
function getWeatherData(city, unit, span) {
  fetch(
    `https://weather.visualcrossing.com/VisualCrossingWebServices/rest/services/timeline/${encodeURIComponent(
      city
    )}?unitGroup=metric&key=${API_KEY}&contentType=json`
  )
    .then((r) => r.json())
    .then((data) => {
      if (!data || !data.currentConditions) throw new Error("bad response");
      lastData = data;
      lastFetchedAt = Date.now();
      render(data, unit, span);
      updateUpdatedText();
    })
    .catch(() => toast(`Couldn't find weather for "${city}"`))
    .finally(() => el.refreshBtn.classList.remove("spinning"));
}

function updateUpdatedText() {
  if (!lastFetchedAt) return;
  const mins = Math.round((Date.now() - lastFetchedAt) / 60000);
  el.updatedText.textContent = mins < 1 ? "Updated just now" : `Updated ${mins}m ago`;
}
setInterval(updateUpdatedText, 30000);

el.refreshBtn.addEventListener("click", () => {
  if (!currentCity) return;
  el.refreshBtn.classList.add("spinning");
  getWeatherData(currentCity, currentUnit, hourlyOrWeek);
});

function render(data, unit, span) {
  const today = data.currentConditions;
  const todayDay = data.days[0];

  el.location.textContent = data.resolvedAddress;
  el.condition.textContent = today.conditions;
  el.rain.textContent = `${today.precip ?? 0}%`;
  el.pressure.textContent = `${today.pressure || "--"} hPa`;

  el.temp.textContent = unit === "f" ? cToF(today.temp) : Math.round(today.temp);
  el.feelsLike.textContent = `${unit === "f" ? cToF(today.feelslike) : Math.round(today.feelslike)}°`;
  el.tempMin.textContent = `${unit === "f" ? cToF(todayDay.tempmin) : Math.round(todayDay.tempmin)}°`;
  el.tempMax.textContent = `${unit === "f" ? cToF(todayDay.tempmax) : Math.round(todayDay.tempmax)}°`;
  el.unitLabel.textContent = unit === "f" ? "°F" : "°C";

  updateGauge(todayDay.tempmin, todayDay.tempmax, today.temp);

  el.uvIndex.textContent = today.uvindex ?? 0;
  measureUvIndex(today.uvindex ?? 0);

  el.windSpeed.textContent = Math.round(today.windspeed ?? 0);
  updateWindStatus(today.windspeed ?? 0);
  updateCompass(today.winddir ?? 0);

  el.humidity.textContent = `${Math.round(today.humidity)}%`;
  updateHumidityStatus(today.humidity);

  el.visibility.textContent = today.visibility ?? "--";
  updateVisibilityStatus(today.visibility ?? 0);

  el.sunRise.textContent = to12Hour(today.sunrise);
  el.sunSet.textContent = to12Hour(today.sunset);
  updateSunArc(today.sunriseEpoch, today.sunsetEpoch);

  el.dewPoint.textContent = unit === "f" ? cToF(today.dew) : Math.round(today.dew);
  el.dewUnit.textContent = unit === "f" ? "°F" : "°C";
  updateDewStatus(today.dew);

  updateCloudRing(today.cloudcover ?? 0);
  el.cloudCoverText.textContent = `${Math.round(today.cloudcover ?? 0)}%`;

  updateMoonPhase(today.moonphase ?? 0);

  if (span === "hourly") {
    renderHourly(data);
  } else {
    renderWeek(data.days.slice(0, 7), unit);
  }
}

/* ---------------------------------------------------------
   Forecast strip — hourly (next 12h from now, highlighted "Now"
   card + rain chance) and weekly (range bar against the week)
--------------------------------------------------------- */
function renderHourly(data) {
  const todayHours = data.days[0].hours || [];
  const tomorrowHours = (data.days[1] && data.days[1].hours) || [];
  const combined = todayHours.concat(tomorrowHours);
  const startIndex = new Date().getHours();
  const upcoming = combined.slice(startIndex, startIndex + 12);

  el.weatherCards.innerHTML = "";
  upcoming.forEach((item, i) => {
    const temp = currentUnit === "f" ? cToF(item.temp) : Math.round(item.temp);
    const label = i === 0 ? "Now" : getHour(item.datetime);
    const card = document.createElement("div");
    card.className = `fcard${i === 0 ? " now" : ""}`;
    card.innerHTML = `
      <span class="fc-label">${label}</span>
      ${weatherIcon(item.icon)}
      <span class="fc-temp">${temp}°${currentUnit === "f" ? "F" : "C"}</span>
      <span class="fc-precip">${dropIcon()}${Math.round(item.precipprob || 0)}%</span>
    `;
    el.weatherCards.appendChild(card);
  });
}

function renderWeek(days, unit) {
  const weekMin = Math.min(...days.map((d) => d.tempmin));
  const weekMax = Math.max(...days.map((d) => d.tempmax));
  const span = weekMax - weekMin || 1;

  el.weatherCards.innerHTML = "";
  days.forEach((day) => {
    const lo = unit === "f" ? cToF(day.tempmin) : Math.round(day.tempmin);
    const hi = unit === "f" ? cToF(day.tempmax) : Math.round(day.tempmax);
    const leftPct = ((day.tempmin - weekMin) / span) * 100;
    const widthPct = Math.max(8, ((day.tempmax - day.tempmin) / span) * 100);

    const card = document.createElement("div");
    card.className = "fcard week";
    card.innerHTML = `
      <span class="fc-label">${getDayName(day.datetime)}</span>
      ${weatherIcon(day.icon)}
      <div class="range-bar"><div class="range-fill" style="left:${leftPct}%; width:${widthPct}%"></div></div>
      <div class="range-values"><span>${lo}°</span><span>${hi}°</span></div>
    `;
    el.weatherCards.appendChild(card);
  });
}

function dropIcon() {
  return `<svg viewBox="0 0 24 24" fill="#4c9fe8"><path d="M12 2c3 4.5 7 9.2 7 13a7 7 0 1 1-14 0c0-3.8 4-8.5 7-13z"/></svg>`;
}

/* ---------------------------------------------------------
   Inline SVG icon set (keeps this dependency-free)
--------------------------------------------------------- */
function weatherIcon(condition) {
  const stroke = "#f0f4fa";
  const icons = {
    "clear-day": `<circle cx="12" cy="12" r="5" fill="#ffb86b"/><g stroke="#ffb86b" stroke-width="1.6" stroke-linecap="round"><line x1="12" y1="1" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="23"/><line x1="1" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="23" y2="12"/><line x1="4.2" y1="4.2" x2="6.3" y2="6.3"/><line x1="17.7" y1="17.7" x2="19.8" y2="19.8"/><line x1="4.2" y1="19.8" x2="6.3" y2="17.7"/><line x1="17.7" y1="6.3" x2="19.8" y2="4.2"/></g>`,
    "clear-night": `<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="#6fb4ef"/>`,
    "partly-cloudy-day": `<circle cx="9" cy="10" r="4" fill="#ffb86b"/><path d="M6 19a4 4 0 0 1 .4-8 5.5 5.5 0 0 1 10.6 1.6A3.5 3.5 0 0 1 16.5 19z" fill="${stroke}" opacity="0.85"/>`,
    "partly-cloudy-night": `<path d="M9 12.5A5 5 0 0 1 15 6a4 4 0 0 0 5 5z" fill="#6fb4ef" opacity="0.9"/><path d="M6 19a4 4 0 0 1 .4-8 5.5 5.5 0 0 1 10.6 1.6A3.5 3.5 0 0 1 16.5 19z" fill="${stroke}" opacity="0.85"/>`,
    cloudy: `<path d="M6 18a4.5 4.5 0 0 1 .5-9 6 6 0 0 1 11.6 1.7A3.8 3.8 0 0 1 17.5 18z" fill="${stroke}"/>`,
    rain: `<path d="M6 14a4.5 4.5 0 0 1 .5-9 6 6 0 0 1 11.6 1.7A3.8 3.8 0 0 1 17.5 14z" fill="${stroke}"/><g stroke="#4c9fe8" stroke-width="1.6" stroke-linecap="round"><line x1="8" y1="17" x2="7" y2="21"/><line x1="12" y1="17" x2="11" y2="21"/><line x1="16" y1="17" x2="15" y2="21"/></g>`,
    snow: `<path d="M6 14a4.5 4.5 0 0 1 .5-9 6 6 0 0 1 11.6 1.7A3.8 3.8 0 0 1 17.5 14z" fill="${stroke}"/><g stroke="#f0f4fa" stroke-width="1.6" stroke-linecap="round"><line x1="8" y1="17" x2="8" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="16" y1="17" x2="16" y2="21"/></g>`,
    fog: `<g stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"><line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="13" x2="20" y2="13"/><line x1="4" y1="17" x2="20" y2="17"/></g>`,
    wind: `<g stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" fill="none"><path d="M3 8h11a2.5 2.5 0 1 0-2.5-2.5"/><path d="M3 13h15a2.5 2.5 0 1 1-2.5 2.5"/><path d="M3 18h9"/></g>`,
  };
  const path = icons[condition] || icons["partly-cloudy-day"];
  return `<svg viewBox="0 0 24 24">${path}</svg>`;
}

/* ---------------------------------------------------------
   Gauge (current temp positioned within today's min/max range)
--------------------------------------------------------- */
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * 96;
function updateGauge(min, max, current) {
  // Pad the range slightly so the marker never sits exactly at 0 or full.
  const rangeMin = Math.min(min, current) - 3;
  const rangeMax = Math.max(max, current) + 3;
  const pct = Math.max(0, Math.min(1, (current - rangeMin) / (rangeMax - rangeMin)));
  const arcLength = GAUGE_CIRCUMFERENCE * 0.75; // ~270° arc
  const offset = GAUGE_CIRCUMFERENCE - arcLength * pct;
  el.gaugeProgress.style.strokeDasharray = `${arcLength} ${GAUGE_CIRCUMFERENCE}`;
  el.gaugeProgress.style.strokeDashoffset = offset;
}

/* ---------------------------------------------------------
   Compass needle
--------------------------------------------------------- */
function updateCompass(deg) {
  el.compassNeedle.setAttribute("transform", `rotate(${deg} 30 30)`);
  el.windDirText.textContent = `${Math.round(deg)}°`;
}

/* ---------------------------------------------------------
   Sun arc — position the dot along the path based on how far
   through daylight we currently are.
--------------------------------------------------------- */
function updateSunArc(sunriseEpoch, sunsetEpoch) {
  if (!sunriseEpoch || !sunsetEpoch) return;
  const now = Date.now() / 1000;
  const pct = Math.max(0, Math.min(1, (now - sunriseEpoch) / (sunsetEpoch - sunriseEpoch)));
  const angle = Math.PI * (1 - pct); // pi -> 0 across the arc
  const cx = 100,
    cy = 55,
    r = 90;
  const x = cx - r * Math.cos(angle);
  const y = cy - r * Math.sin(angle);
  el.sunDot.setAttribute("cx", x);
  el.sunDot.setAttribute("cy", y);
}

/* ---------------------------------------------------------
   Status helpers
--------------------------------------------------------- */
function measureUvIndex(uv) {
  el.uvText.textContent =
    uv <= 2 ? "Low" : uv <= 5 ? "Moderate" : uv <= 7 ? "High" : uv <= 10 ? "Very High" : "Extreme";
}
function updateWindStatus(speed) {
  el.windStatus.textContent = speed <= 10 ? "Calm" : speed <= 30 ? "Breezy" : speed <= 50 ? "Windy" : "Strong";
}
function updateHumidityStatus(h) {
  el.humidityStatus.textContent = h <= 30 ? "Low" : h <= 60 ? "Moderate" : "High";
}
function updateVisibilityStatus(v) {
  el.visibilityStatus.textContent = v <= 2 ? "Poor" : v <= 6 ? "Moderate" : v <= 10 ? "Good" : "Excellent";
}
function updateDewStatus(dewC) {
  el.dewStatus.textContent =
    dewC <= 10 ? "Dry" : dewC <= 16 ? "Comfortable" : dewC <= 20 ? "Humid" : "Sticky";
}

const CLOUD_RING_CIRCUMFERENCE = 2 * Math.PI * 24;
function updateCloudRing(pct) {
  const offset = CLOUD_RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(100, pct)) / 100);
  el.cloudRing.style.strokeDasharray = `${CLOUD_RING_CIRCUMFERENCE}`;
  el.cloudRing.style.strokeDashoffset = offset;
}

const MOON_PHASE_NAMES = [
  { max: 0.02, name: "New Moon" },
  { max: 0.24, name: "Waxing Crescent" },
  { max: 0.26, name: "First Quarter" },
  { max: 0.49, name: "Waxing Gibbous" },
  { max: 0.51, name: "Full Moon" },
  { max: 0.74, name: "Waning Gibbous" },
  { max: 0.76, name: "Last Quarter" },
  { max: 0.99, name: "Waning Crescent" },
  { max: 1.01, name: "New Moon" },
];
function updateMoonPhase(phase) {
  const size = 44;
  const r = size / 2 - 3;
  const cx = size / 2,
    cy = size / 2;
  const theta = phase * 2 * Math.PI;
  const rx = Math.abs(r * Math.cos(theta));
  const sweep1 = phase < 0.5 ? 1 : 0;
  const sweep2 = phase < 0.25 || phase > 0.75 ? 1 : 0;
  el.moonIcon.innerHTML = `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="#1b2942" stroke="rgba(240,244,250,0.18)" />
      <path d="M ${cx} ${cy - r}
               A ${r} ${r} 0 0 ${sweep1} ${cx} ${cy + r}
               A ${rx} ${r} 0 0 ${sweep2} ${cx} ${cy - r} Z" fill="#f0f4fa" />
    </svg>`;
  const match = MOON_PHASE_NAMES.find((m) => phase <= m.max);
  el.moonPhaseText.textContent = match ? match.name : "—";
}

/* ---------------------------------------------------------
   Formatting helpers
--------------------------------------------------------- */
function cToF(t) {
  return Math.round((t * 9) / 5 + 32);
}
function to12Hour(time) {
  if (!time) return "--:--";
  let [hour, minute] = time.split(":").map(Number);
  const ampm = hour >= 12 ? "pm" : "am";
  hour = hour % 12 || 12;
  return `${hour}:${String(minute).padStart(2, "0")} ${ampm}`;
}
function getHour(datetime) {
  const [hour, minute] = datetime.split(":");
  const h = Number(hour);
  const ampm = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}${ampm}`;
}
function getDayName(date) {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return days[new Date(date).getDay()];
}

/* ---------------------------------------------------------
   Search + autocomplete (debounced)
--------------------------------------------------------- */
let currentFocus = -1;
let debounceTimer;

el.search.addEventListener("input", function () {
  clearTimeout(debounceTimer);
  const val = this.value;
  removeSuggestions();
  if (!val) return;
  debounceTimer = setTimeout(() => showSuggestions(val), 150);
});

function showSuggestions(val) {
  currentFocus = -1;
  const matches = cities
    .filter((c) => c.name.toUpperCase().startsWith(val.toUpperCase()))
    .slice(0, 8);
  if (!matches.length) return;

  matches.forEach((city) => {
    const li = document.createElement("li");
    li.innerHTML = `<strong>${city.name.substr(0, val.length)}</strong>${city.name.substr(val.length)}`;
    li.addEventListener("click", () => {
      el.search.value = city.name;
      removeSuggestions();
      currentCity = city.name;
      getWeatherData(city.name, currentUnit, hourlyOrWeek);
    });
    el.suggestions.appendChild(li);
  });
  el.suggestions.hidden = false;
}

function removeSuggestions() {
  el.suggestions.innerHTML = "";
  el.suggestions.hidden = true;
}

el.search.addEventListener("keydown", (e) => {
  const items = el.suggestions.querySelectorAll("li");
  if (e.key === "ArrowDown") {
    currentFocus = (currentFocus + 1) % items.length;
    setActive(items);
  } else if (e.key === "ArrowUp") {
    currentFocus = (currentFocus - 1 + items.length) % items.length;
    setActive(items);
  } else if (e.key === "Enter" && currentFocus > -1) {
    e.preventDefault();
    items[currentFocus].click();
  }
});

function setActive(items) {
  items.forEach((it) => it.classList.remove("active"));
  if (items[currentFocus]) items[currentFocus].classList.add("active");
}

el.searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const location = el.search.value.trim();
  if (!location) return;
  currentCity = location;
  removeSuggestions();
  getWeatherData(location, currentUnit, hourlyOrWeek);
});

document.addEventListener("click", (e) => {
  if (!el.searchForm.contains(e.target)) removeSuggestions();
});

/* ---------------------------------------------------------
   Unit + span toggles — re-render from cache, no re-fetch
--------------------------------------------------------- */
el.celciusBtn.addEventListener("click", () => setUnit("c"));
el.fahrenheitBtn.addEventListener("click", () => setUnit("f"));

function setUnit(unit) {
  if (unit === currentUnit) return;
  currentUnit = unit;
  el.celciusBtn.classList.toggle("active", unit === "c");
  el.fahrenheitBtn.classList.toggle("active", unit === "f");
  if (lastData) render(lastData, currentUnit, hourlyOrWeek);
}

el.hourlyBtn.addEventListener("click", () => setSpan("hourly"));
el.weekBtn.addEventListener("click", () => setSpan("week"));

function setSpan(span) {
  if (span === hourlyOrWeek) return;
  hourlyOrWeek = span;
  el.hourlyBtn.classList.toggle("active", span === "hourly");
  el.weekBtn.classList.toggle("active", span === "week");
  if (lastData) render(lastData, currentUnit, hourlyOrWeek);
}

/* ---------------------------------------------------------
   Ambient sky canvas — a quiet, slow-drifting backdrop.
   Reduced-motion users get a static gradient instead.
--------------------------------------------------------- */
(function initSky() {
  const canvas = document.getElementById("sky-canvas");
  const ctx = canvas.getContext("2d");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let w, h, blobs;

  function resize() {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
    blobs = [
      { x: w * 0.15, y: h * 0.2, r: Math.max(w, h) * 0.35, color: "rgba(76,159,232,0.12)" },
      { x: w * 0.85, y: h * 0.15, r: Math.max(w, h) * 0.28, color: "rgba(255,184,107,0.06)" },
      { x: w * 0.5, y: h * 0.9, r: Math.max(w, h) * 0.4, color: "rgba(22,35,61,0.5)" },
    ];
  }
  window.addEventListener("resize", resize);
  resize();

  function draw(t) {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);
    blobs.forEach((b, i) => {
      const dx = reduceMotion ? 0 : Math.sin(t / 6000 + i) * 30;
      const dy = reduceMotion ? 0 : Math.cos(t / 7000 + i) * 20;
      const grad = ctx.createRadialGradient(b.x + dx, b.y + dy, 0, b.x + dx, b.y + dy, b.r);
      grad.addColorStop(0, b.color);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    });
    if (!reduceMotion) requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
})();