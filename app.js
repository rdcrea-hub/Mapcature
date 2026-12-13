const translations = {
  fr: {
    score: "Score", choose_challenge: "Choisis ton défi",
    btn_belgium: "Challenge Belgique", btn_region: "Challenge Région / Province", btn_city: "Challenge Ville ou Village",
    back: "Menu", hint: "Indice", validate: "Valider ma position", next: "Lieu suivant →",
    map_help: "Clique sur la carte pour placer ton repère.",
    distance_msg: "Distance : {dist} — Tu gagnes {pts} point(s) !"
  },
  nl: {
    score: "Score", choose_challenge: "Kies je uitdaging",
    btn_belgium: "Uitdaging België", btn_region: "Uitdaging Regio / Provincie", btn_city: "Uitdaging Stad of Dorp",
    back: "Menu", hint: "Hint", validate: "Bevestig locatie", next: "Volgende plek →",
    map_help: "Klik op de kaart om je pin te plaatsen.",
    distance_msg: "Afstand: {dist} — Je verdient {pts} punt(en)!"
  },
  de: {
    score: "Punkte", choose_challenge: "Wähle deine Herausforderung",
    btn_belgium: "Challenge Belgien", btn_region: "Challenge Region / Provinz", btn_city: "Challenge Stadt oder Dorf",
    back: "Menü", hint: "Hinweis", validate: "Position bestätigen", next: "Nächster Ort →",
    map_help: "Klicke auf die Karte, um deinen Punkt zu setzen.",
    distance_msg: "Entfernung: {dist} — Du erhältst {pts} Punkt(e)!"
  },
  en: {
    score: "Score", choose_challenge: "Choose your challenge",
    btn_belgium: "Belgium Challenge", btn_region: "Region / Province Challenge", btn_city: "City or Village Challenge",
    back: "Menu", hint: "Hint", validate: "Confirm location", next: "Next spot →",
    map_help: "Click on the map to place your pin.",
    distance_msg: "Distance: {dist} — You earn {pts} point(s)!"
  }
};

// Rayons de tolérance en mètres selon l'échelle choisie : [3 pts, 2 pts, 1 pt]
const thresholds = {
  belgium: [500, 5000, 25000],
  region:  [100, 2000, 10000],
  city:    [20,  150,  1500]
};

let currentLang = 'fr';
let allSpots = [];
let pool = [];
let currentSpot = null;
let currentMode = 'belgium';
let totalScore = parseInt(localStorage.getItem('spotter_score') || '0');

let map, guessMarker, resultLayer;
let guessLatLng = null;

// Initialisation
document.getElementById('total-score').textContent = totalScore;

fetch('lieux.json')
  .then(r => r.json())
  .then(data => {
    allSpots = data;
    populateSelectors();
  });

function setLang(lang) {
  currentLang = lang;
  document.querySelectorAll('.lang-bar button').forEach(b => b.classList.remove('active'));
  document.getElementById('lang-' + lang).classList.add('active');
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (translations[lang][key]) el.textContent = translations[lang][key];
  });
}

function populateSelectors() {
  const regions = [...new Set(allSpots.map(s => s.province))];
  const cities = [...new Set(allSpots.map(s => s.commune))];
  document.getElementById('select-region').innerHTML = regions.map(r => `<option value="${r}">${r}</option>`).join('');
  document.getElementById('select-city').innerHTML = cities.map(c => `<option value="${c}">${c}</option>`).join('');
}

function startChallenge(mode) {
  currentMode = mode;
  if (mode === 'belgium') {
    pool = [...allSpots];
    document.getElementById('mode-badge').textContent = "🇧🇪 Belgique";
  } else if (mode === 'region') {
    const val = document.getElementById('select-region').value;
    pool = allSpots.filter(s => s.province === val);
    document.getElementById('mode-badge').textContent = "🗺️ " + val;
  } else {
    const val = document.getElementById('select-city').value;
    pool = allSpots.filter(s => s.commune === val);
    document.getElementById('mode-badge').textContent = "🏘️ " + val;
  }

  document.getElementById('screen-menu').classList.remove('active');
  document.getElementById('screen-game').classList.add('active');

  if (!map) {
    map = L.map('map').setView([50.5, 4.47], 8);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);
    resultLayer = L.layerGroup().addTo(map);

    map.on('click', (e) => {
      if (document.getElementById('btn-next').style.display !== 'none') return;
      guessLatLng = e.latlng;
      if (guessMarker) guessMarker.setLatLng(guessLatLng);
      else guessMarker = L.marker(guessLatLng).addTo(map);
      document.getElementById('btn-validate').disabled = false;
    });
  }
  setTimeout(() => map.invalidateSize(), 100);
  nextSpot();
}

function nextSpot() {
  if (pool.length === 0) return;
  currentSpot = pool[Math.floor(Math.random() * pool.length)];
  guessLatLng = null;
  if (guessMarker) { map.removeLayer(guessMarker); guessMarker = null; }
  resultLayer.clearLayers();

  document.getElementById('spot-image').src = currentSpot.image;
  document.getElementById('hint-box').style.display = 'none';
  document.getElementById('result-box').style.display = 'none';
  document.getElementById('btn-validate').style.display = 'inline-block';
  document.getElementById('btn-validate').disabled = true;
  document.getElementById('btn-next').style.display = 'none';

  // Centrage initial selon le mode
  if (currentMode === 'belgium') map.setView([50.5, 4.47], 8);
  else if (currentMode === 'region') map.setView([currentSpot.lat, currentSpot.lng], 10);
  else map.setView([currentSpot.lat, currentSpot.lng], 13);
}

function showHint() {
  const box = document.getElementById('hint-box');
  box.textContent = currentSpot.indices[currentLang] || currentSpot.indices['fr'];
  box.style.display = 'block';
}

function validateGuess() {
  if (!guessLatLng || !currentSpot) return;
  const target = L.latLng(currentSpot.lat, currentSpot.lng);
  const dist = Math.round(guessLatLng.distanceTo(target));
  const [r3, r2, r1] = thresholds[currentMode];

  let pts = 0;
  if (dist <= r3) pts = 3;
  else if (dist <= r2) pts = 2;
  else if (dist <= r1) pts = 1;

  totalScore += pts;
  localStorage.setItem('spotter_score', totalScore);
  document.getElementById('total-score').textContent = totalScore;

  // Affichage des 3 cercles et de la ligne de résultat
  L.circle(target, { radius: r1, color: '#eab308', fillOpacity: 0.1 }).addTo(resultLayer);
  L.circle(target, { radius: r2, color: '#f97316', fillOpacity: 0.15 }).addTo(resultLayer);
  L.circle(target, { radius: r3, color: '#16a34a', fillOpacity: 0.3 }).addTo(resultLayer);
  L.marker(target).addTo(resultLayer);
  L.polyline([guessLatLng, target], { color: '#ef4444', dashArray: '5, 5' }).addTo(resultLayer);

  const bounds = L.latLngBounds([guessLatLng, target]);
  map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });

  const distText = dist >= 1000 ? (dist / 1000).toFixed(2) + ' km' : dist + ' m';
  const title = currentSpot.titres[currentLang] || currentSpot.titres['fr'];
  const msg = translations[currentLang].distance_msg
    .replace('{dist}', distText)
    .replace('{pts}', pts);

  const resBox = document.getElementById('result-box');
  resBox.innerHTML = `<strong>${title}</strong><br>${msg}`;
  resBox.style.display = 'block';

  document.getElementById('btn-validate').style.display = 'none';
  document.getElementById('btn-next').style.display = 'inline-block';
}

function showMenu() {
  document.getElementById('screen-game').classList.remove('active');
  document.getElementById('screen-menu').classList.add('active');
}