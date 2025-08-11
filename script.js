// ======= CONFIG =======
const BASE_URL_WEATHER = "https://api.openweathermap.org/data/2.5/weather";
const BASE_URL_FORECAST = "https://api.openweathermap.org/data/2.5/forecast";

// ======= DOM =======
const cityInput = document.getElementById("city-input");
const searchBtn = document.getElementById("search-btn");
const locBtn = document.getElementById("loc-btn");
const errorMsg = document.getElementById("error-msg");

const cityNameEl = document.getElementById("city-name");
const dateEl = document.getElementById("date");
const tempEl = document.getElementById("temperature");
const descEl = document.getElementById("description");
const iconEl = document.getElementById("weather-icon");
const feelsEl = document.getElementById("feels-like");
const humidityEl = document.getElementById("humidity");
const windEl = document.getElementById("wind-speed");
const tipEl = document.getElementById("weather-tip");
const loaderEl = document.getElementById("loader");
const weatherCard = document.getElementById("weather-card");
const forecastCard = document.getElementById("forecast-card");
const forecastContainer = document.getElementById("forecast-container");

const celsiusBtn = document.getElementById("celsius-btn");
const fahrenheitBtn = document.getElementById("fahrenheit-btn");

const searchHistoryCard = document.getElementById("search-history");
const historyList = document.getElementById("history-list");

const alertBanner = document.getElementById("alert-banner");
const alertMessage = document.getElementById("alert-message");

// ======= State & Constants =======
let currentUnit = "metric"; // 'metric' for Celsius, 'imperial' for Fahrenheit

let lastSearchQuery = "";
const HISTORY_KEY = "weatherSearchHistory"; // Key for local storage
let searchHistory = []; // Array to hold city names

// ======= Helpers =======
function setLoading(isLoading) {
  loaderEl.classList.toggle("hidden", !isLoading);
}

function convertToFahrenheit(celsius) {
  return Math.round((celsius * 9/5) + 32);
}

function formatDate(ts, tzOffsetSeconds = 0) {
    const d = new Date(ts * 1000);
    // Get the UTC time in milliseconds
    const utcTime = d.getTime() + (d.getTimezoneOffset() * 60000);
    // Add the city's timezone offset in milliseconds
    const localTime = new Date(utcTime + (tzOffsetSeconds * 1000));
    
    // Now format the corrected local time
    const options = {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    };
    return localTime.toLocaleString('en-US', options);
}

function applyTheme(weatherMain) {
  const t = (weatherMain || "").toLowerCase();
  document.body.classList.remove("theme-default","theme-clear","theme-clouds","theme-rain","theme-snow","theme-thunder","theme-mist");

  if (t.includes("clear")) document.body.classList.add("theme-clear");
  else if (t.includes("cloud")) document.body.classList.add("theme-clouds");
  else if (t.includes("rain") || t.includes("drizzle")) document.body.classList.add("theme-rain");
  else if (t.includes("snow")) document.body.classList.add("theme-snow");
  else if (t.includes("thunder")) document.body.classList.add("theme-thunder");
  else if (t.includes("mist") || t.includes("fog") || t.includes("haze")) document.body.classList.add("theme-mist");
  else document.body.classList.add("theme-default");
}

function weatherTip(main, desc, tempC) {
  const t = (main || "").toLowerCase();
  if (t.includes("clear")) {
    if (tempC > 28) return "Sunny & hot — wear sunglasses and stay hydrated ☀️";
    return "Nice clear sky — good day for a walk 😎";
  }
  if (t.includes("cloud")) return "Cloudy skies — light layers recommended ☁️";
  if (t.includes("rain") || t.includes("drizzle")) return "Carry an umbrella — it's rainy ☔";
  if (t.includes("snow")) return "Brrr — wear warm clothes and boots ❄️";
  if (t.includes("thunder")) return "Stormy — stay safe indoors ⚡";
  if (t.includes("mist") || t.includes("fog") || t.includes("haze")) return "Reduced visibility — drive carefully 🌫️";
  return desc || "";
}

function showError(text, timeout = 3500) {
  errorMsg.textContent = text || "";
  if (!text) {
    errorMsg.classList.remove("show");
    return;
  }
  errorMsg.classList.add("show");
  // hide automatically after timeout
  if (timeout > 0) {
    setTimeout(() => {
      errorMsg.classList.remove("show");
    }, timeout);
  }
}

function setWeatherAlert(message, type = "info") {
  alertMessage.textContent = message || "";
  if (message) {
    alertBanner.classList.remove("hidden", "warning", "danger", "info");
    alertBanner.classList.add(type, "show");
  } else {
    // If no message is provided, hide the banner immediately
    alertBanner.classList.remove("show");
    alertBanner.classList.add("hidden");
  }
}

function saveSearchHistory(city) {
  searchHistory = searchHistory.filter(c => c.toLowerCase() !== city.toLowerCase());
  searchHistory.unshift(city);

  if (searchHistory.length > 5) {
    searchHistory.pop();
  }
  
  localStorage.setItem(HISTORY_KEY, JSON.stringify(searchHistory));
  renderSearchHistory();
}

function loadSearchHistory() {
  const history = localStorage.getItem(HISTORY_KEY);
  if (history) {
    searchHistory = JSON.parse(history);
  }
  renderSearchHistory();
}

function renderSearchHistory() {
  historyList.innerHTML = "";
  if (searchHistory.length > 0) {
    searchHistoryCard.classList.add("show");
    searchHistory.forEach(city => {
      const btn = document.createElement("button");
      btn.className = "history-btn";
      btn.textContent = city;
      btn.addEventListener("click", () => {
        cityInput.value = city;
        searchBtn.click();
      });
      historyList.appendChild(btn);
    });
  } else {
    searchHistoryCard.classList.remove("show");
  }
}

// ======= Fetch & Render (Secure via Netlify) =======

// Fetch by city name
async function fetchWeatherByCity(city, unit = currentUnit) {
  if (!city) return showError("Please enter a city name.");
  showError("");
  setLoading(true);
  weatherCard.classList.remove("show");
  forecastCard.classList.remove("show");

  try {
    // Call Netlify function instead of direct API
    const weatherUrl = `/.netlify/functions/getWeather?city=${encodeURIComponent(city)}&unit=${unit}&type=current`;
    const forecastUrl = `/.netlify/functions/getWeather?city=${encodeURIComponent(city)}&unit=${unit}&type=forecast`;

    const [weatherRes, forecastRes] = await Promise.all([
      fetch(weatherUrl),
      fetch(forecastUrl)
    ]);

    if (!weatherRes.ok || !forecastRes.ok) {
      if (weatherRes.status === 401 || forecastRes.status === 401) throw new Error("Unauthorized — check your API key in Netlify settings.");
      if (weatherRes.status === 404 || forecastRes.status === 404) throw new Error("City not found. Try a different name.");
      throw new Error("Unable to fetch weather. Try again later.");
    }

    const weatherData = await weatherRes.json();
    const forecastData = await forecastRes.json();

    saveSearchHistory(city);
    lastSearchQuery = city;

    renderWeather(weatherData);
    renderForecast(forecastData);

  } catch (err) {
    console.error(err);
    showError(err.message || "Error fetching weather.");
  } finally {
    setLoading(false);
  }
}

// Fetch by coordinates
async function fetchWeatherByCoords(lat, lon, unit = currentUnit) {
  setLoading(true);
  showError("");
  weatherCard.classList.remove("show");
  forecastCard.classList.remove("show");

  try {
    const weatherUrl = `/.netlify/functions/getWeather?lat=${lat}&lon=${lon}&unit=${unit}&type=current`;
    const forecastUrl = `/.netlify/functions/getWeather?lat=${lat}&lon=${lon}&unit=${unit}&type=forecast`;

    const [weatherRes, forecastRes] = await Promise.all([
      fetch(weatherUrl),
      fetch(forecastUrl)
    ]);

    if (!weatherRes.ok || !forecastRes.ok) {
      if (weatherRes.status === 401 || forecastRes.status === 401) throw new Error("Unauthorized — check your API key in Netlify settings.");
      throw new Error("Unable to fetch weather for your location.");
    }

    const weatherData = await weatherRes.json();
    const forecastData = await forecastRes.json();
    
    lastSearchQuery = "";
    
    renderWeather(weatherData);
    renderForecast(forecastData);

  } catch (err) {
    console.error(err);
    showError(err.message || "Unable to fetch weather.");
  } finally {
    setLoading(false);
  }
}

function renderWeather(data) {
  const { name, sys, main, weather, wind, dt, timezone } = data;
  const weatherMain = weather && weather[0] && weather[0].main ? weather[0].main : "";
  const weatherDesc = weather && weather[0] && weather[0].description ? weather[0].description : "";
  const iconCode = weather && weather[0] && weather[0].icon ? weather[0].icon : "01d";
  const iconUrl = `https://openweathermap.org/img/wn/${iconCode}@4x.png`;

  const unitSymbol = currentUnit === 'metric' ? 'C' : 'F';

  let currentTemp = Math.round(main.temp);
  let feelsLikeTemp = Math.round(main.feels_like);

  cityNameEl.textContent = `${name}${sys && sys.country ? ", " + sys.country : ""}`;
  dateEl.textContent = formatDate(dt, timezone);
  tempEl.textContent = `${currentTemp}°${unitSymbol}`;
  descEl.textContent = (weatherDesc || "").replace(/\b\w/g, c => c.toUpperCase());
  iconEl.src = iconUrl;
  iconEl.alt = weatherDesc || weatherMain;
  feelsEl.textContent = `${feelsLikeTemp}°${unitSymbol}`;
  humidityEl.textContent = `${main.humidity}%`;
  windEl.textContent = `${wind.speed} m/s`;
  tipEl.textContent = weatherTip(weatherMain, weatherDesc, main.temp);

  // Determine if it's nighttime
  const isNight = dt > sys.sunset || dt < sys.sunrise;

  // Apply theme based on weather and time of day
  // Clear all existing theme classes
  document.body.classList.remove("theme-default","theme-clear","theme-clouds","theme-rain","theme-snow","theme-thunder","theme-mist","theme-clear-night","theme-clouds-night","theme-rain-night");
  
  const wm = (weatherMain || "").toLowerCase();

  if (isNight) {
      if (wm.includes("clear")) document.body.classList.add("theme-clear-night");
      else if (wm.includes("cloud")) document.body.classList.add("theme-clouds-night");
      else if (wm.includes("rain") || wm.includes("drizzle")) document.body.classList.add("theme-rain-night");
      else if (wm.includes("snow")) document.body.classList.add("theme-snow");
      else if (wm.includes("thunder")) document.body.classList.add("theme-thunder");
      else if (wm.includes("mist") || wm.includes("fog") || wm.includes("haze")) document.body.classList.add("theme-mist");
      else document.body.classList.add("theme-default");
  } else {
      if (wm.includes("clear")) document.body.classList.add("theme-clear");
      else if (wm.includes("cloud")) document.body.classList.add("theme-clouds");
      else if (wm.includes("rain") || wm.includes("drizzle")) document.body.classList.add("theme-rain");
      else if (wm.includes("snow")) document.body.classList.add("theme-snow");
      else if (wm.includes("thunder")) document.body.classList.add("theme-thunder");
      else if (wm.includes("mist") || wm.includes("fog") || wm.includes("haze")) document.body.classList.add("theme-mist");
      else document.body.classList.add("theme-default");
  }
 
  // Set weather alerts for all conditions
  if (wm.includes("thunderstorm")) {
    setWeatherAlert("A thunderstorm is expected. Stay safe indoors! ⚡", "danger");
  } else if (wm.includes("rain") || wm.includes("drizzle")) {
    setWeatherAlert("Expect rain today. Don't forget your umbrella! ☔", "warning");
  } else if (wm.includes("snow")) {
    setWeatherAlert("It's snowing! Drive carefully and bundle up. ❄️", "warning");
  } else if (wm.includes("mist") || wm.includes("fog") || wm.includes("haze")) {
    setWeatherAlert("Low visibility due to mist/fog. Be cautious on the roads. 🌫️", "warning");
  } else {
    // Show a normal message for all other weather conditions
    setWeatherAlert("Normal weather conditions. Enjoy your day! 😊", "info");
  }

  // Set weather effects
  if (wm.includes("rain") || wm.includes("drizzle")) {
    weatherEffects.startRain();
  } else if (wm.includes("snow")) {
    weatherEffects.startSnow();
  } else {
    weatherEffects.startClear();
  }
  
  // Animate the icon and show the card
  iconEl.classList.add("update-bounce");
  setTimeout(() => iconEl.classList.remove("update-bounce"), 450);

  setTimeout(() => weatherCard.classList.add("show"), 50);
}

function renderForecast(data) {
  forecastContainer.innerHTML = "";
  const dailyData = {};
  const unitSymbol = currentUnit === 'metric' ? 'C' : 'F';

  data.list.forEach(item => {
    const date = new Date(item.dt * 1000);
    const day = date.toLocaleDateString('en-US', { weekday: 'short' });

    if (!dailyData[day]) {
      dailyData[day] = {
        minTemp: item.main.temp,
        maxTemp: item.main.temp,
        icon: item.weather[0].icon,
        description: item.weather[0].description
      };
    } else {
      dailyData[day].minTemp = Math.min(dailyData[day].minTemp, item.main.temp_min);
      dailyData[day].maxTemp = Math.max(dailyData[day].maxTemp, item.main.temp_max);
    }
  });

  let count = 0;
  for (const day in dailyData) {
    if (count >= 5) break;
    const dayData = dailyData[day];
    const iconUrl = `https://openweathermap.org/img/wn/${dayData.icon}@2x.png`;
    
    const forecastItem = document.createElement("div");
    forecastItem.className = "forecast-item";
    forecastItem.innerHTML = `
      <p class="day">${day}</p>
      <img src="${iconUrl}" alt="${dayData.description}" class="forecast-icon" />
      <p class="temp-range">
        <span class="max-temp">${Math.round(dayData.maxTemp)}°${unitSymbol}</span> /
        <span class="min-temp">${Math.round(dayData.minTemp)}°${unitSymbol}</span>
      </p>
    `;
    forecastContainer.appendChild(forecastItem);
    count++;
  }
  
  setTimeout(() => forecastCard.classList.add("show"), 50);
}

// ======= Events =======
searchBtn.addEventListener("click", () => {
  const city = cityInput.value.trim();
  if (city) {
    fetchWeatherByCity(city);
  }
});

cityInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") searchBtn.click();
});

locBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    showError("Geolocation not supported by this browser.");
    return;
  }
  navigator.geolocation.getCurrentPosition((pos) => {
    fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude);
  }, (err) => {
    showError("Unable to get your location. Allow location access.");
  });
});

celsiusBtn.addEventListener("click", () => {
  if (currentUnit === "metric") return;
  currentUnit = "metric";
  celsiusBtn.classList.add("active");
  fahrenheitBtn.classList.remove("active");
  if (lastSearchQuery) {
    fetchWeatherByCity(lastSearchQuery);
  }
});

fahrenheitBtn.addEventListener("click", () => {
  if (currentUnit === "imperial") return;
  currentUnit = "imperial";
  fahrenheitBtn.classList.add("active");
  celsiusBtn.classList.remove("active");
  if (lastSearchQuery) {
    fetchWeatherByCity(lastSearchQuery);
  }
});

// optional: load a default city on page load (comment/uncomment as needed)
// fetchWeatherByCity("New Delhi");

/* ====== Weather Effects: canvas particles (rain/snow), clouds, parallax ====== */
(() => {
  const canvas = document.getElementById("weather-canvas");
  const cloudsContainer = document.getElementById("clouds-container");
  if (!canvas || !cloudsContainer) return;

  const ctx = canvas.getContext("2d", { alpha: true });
  let W = 0, H = 0, animId = null, particles = [], particleType = null;
  let deviceIsMobile = /Mobi|Android/i.test(navigator.userAgent);

  function resizeCanvas() {
    W = canvas.width = innerWidth;
    H = canvas.height = innerHeight;
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  function createParticles(type) {
    particles = [];
    particleType = type;
    const baseCount = deviceIsMobile ? 40 : 120;
    const count = type === "rain" ? baseCount : (type === "snow" ? Math.round(baseCount * 0.6) : 0);
    for (let i=0;i<count;i++) {
      if (type === "rain") {
        particles.push({
          x: Math.random()*W,
          y: Math.random()*H,
          len: 10 + Math.random()*20,
          vy: 6 + Math.random()*6,
          vx: -0.5 + (Math.random()*1),
          alpha: 0.4 + Math.random()*0.6
        });
      } else if (type === "snow") {
        particles.push({
          x: Math.random()*W,
          y: Math.random()*H,
          r: 1 + Math.random()*3.5,
          vy: 0.6 + Math.random()*1.2,
          vx: Math.random()*0.6 - 0.3,
          swing: Math.random()*0.02 + 0.01,
          angle: Math.random()*Math.PI*2,
          alpha: 0.7 + Math.random()*0.3
        });
      }
    }
  }

  function drawFrame() {
    ctx.clearRect(0,0,W,H);
    if (particleType === "rain") {
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.lineWidth = 1.5;
      for (let p of particles) {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.vx * p.len * 0.3, p.y + p.len);
        ctx.strokeStyle = `rgba(255,255,255,${p.alpha})`;
        ctx.stroke();
        p.x += p.vx;
        p.y += p.vy;
        if (p.y > H + 20) {
          p.y = -10 - Math.random()*100;
          p.x = Math.random()*W;
        }
        if (p.x < -20 || p.x > W + 20) p.x = Math.random()*W;
      }
    } else if (particleType === "snow") {
      for (let p of particles) {
        ctx.beginPath();
        ctx.fillStyle = `rgba(255,255,255,${p.alpha})`;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
        ctx.fill();
        p.angle += p.swing;
        p.x += Math.sin(p.angle) * 0.6 + p.vx;
        p.y += p.vy;
        if (p.y > H + 10) {
          p.y = -10 - Math.random()*50;
          p.x = Math.random()*W;
        }
      }
    }
    animId = requestAnimationFrame(drawFrame);
  }

  function startParticles(type) {
    cancelAnimationFrame(animId);
    createParticles(type);
    drawFrame();
  }
  function stopParticles() {
    cancelAnimationFrame(animId);
    particles = [];
    particleType = null;
    ctx.clearRect(0,0,W,H);
  }

  /* Clouds: create a few cloud DOM nodes and animate via CSS */
  let cloudNodes = [];
  function startClouds() {
    stopClouds();
    const cloudCount = deviceIsMobile ? 0 : 3;
    for (let i=0;i<cloudCount;i++) {
      const c = document.createElement("div");
      c.className = "cloud";
      const top = 6 + Math.random()*30; // percent
      const scale = 0.8 + Math.random()*1.2;
      const duration = 40 + Math.random()*30;
      c.style.top = `${top}%`;
      c.style.width = `${180 * scale}px`;
      c.style.height = `${60 * scale}px`;
      c.style.opacity = `${0.6 + Math.random()*0.3}`;
      c.style.animationDuration = `${duration}s`;
      c.style.left = `${-30 - Math.random()*20}%`;
      cloudsContainer.appendChild(c);
      cloudNodes.push(c);
    }
  }
  function stopClouds() {
    for (const n of cloudNodes) {
      if (n && n.parentNode) n.parentNode.removeChild(n);
    }
    cloudNodes = [];
  }

  /* Parallax: tilt effect on .app */
  const appEl = document.querySelector(".app");
  function enableParallax(enable = true) {
    if (!appEl) return;
    if (!enable) {
      appEl.classList.remove("parallax-tilt");
      window.removeEventListener("mousemove", onMouseMoveParallax);
      window.removeEventListener("deviceorientation", onDeviceTilt, true);
      appEl.style.transform = "";
      return;
    }
    appEl.classList.add("parallax-tilt");
    window.addEventListener("mousemove", onMouseMoveParallax);
    if (window.DeviceOrientationEvent) {
      window.addEventListener("deviceorientation", onDeviceTilt, true);
    }
  }
  function onMouseMoveParallax(e) {
    const cx = innerWidth/2, cy = innerHeight/2;
    const dx = (e.clientX - cx) / cx; // -1..1
    const dy = (e.clientY - cy) / cy;
    const tx = dx * 6; // px
    const ty = dy * 6;
    appEl.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
  }
  function onDeviceTilt(e) {
    // gamma (left-right), beta (front-back)
    const gx = e.gamma || 0;
    const gy = e.beta || 0;
    const tx = (gx / 45) * 6; // scale
    const ty = (gy / 45) * 6;
    appEl.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
  }

  /* Expose control functions to global scope so other code can call them */
  window.weatherEffects = {
    startRain: () => { stopParticles(); startClouds(); startParticles("rain"); },
    startSnow: () => { stopParticles(); startClouds(); startParticles("snow"); },
    startClear: () => { stopParticles(); stopClouds(); },
    stopAll: () => { stopParticles(); stopClouds(); },
    enableParallax
  };

  // enable parallax by default on non-mobile devices
  enableParallax(!deviceIsMobile);
})();

// Call this on page load to display previous searches
loadSearchHistory();

// Register the Service Worker for offline functionality
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js')
      .then(registration => {
        console.log('Service Worker registered with scope:', registration.scope);
      })
      .catch(err => {
        console.log('Service Worker registration failed:', err);
      });
  });
}