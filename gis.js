const API_BASE_URL = "http://127.0.0.1:8000";
const FIRMS_DAY_RANGE = 5; // NASA FIRMS Area API supports [1..5] days

let spatialMap, currentBasemapLayer;
let searchMarker = null;
let searchDebounceTimer = null;

const basemaps = {
    satellite: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    streets: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
};

// Koordinat Titik Tengah & Zoom Otomatis: Provinsi + 12 Kabupaten & 2 Kota Kalbar
const focusRegions = {
    kalbar:      { center: [-0.4500, 110.6000], zoom: 8,  label: 'Provinsi Kalimantan Barat' },
    // 12 Kabupaten
    bengkayang:  { center: [1.0250, 109.4083],  zoom: 12, label: 'Kabupaten Bengkayang' },
    kapuashulu:  { center: [-0.4500, 112.7500], zoom: 12, label: 'Kabupaten Kapuas Hulu' },
    kayongutara: { center: [-1.2472, 109.5458], zoom: 12, label: 'Kabupaten Kayong Utara' },
    ketapang:    { center: [-1.7000, 109.9833], zoom: 12, label: 'Kabupaten Ketapang' },
    kuburaya:    { center: [-0.6214, 109.5076], zoom: 12, label: 'Kabupaten Kubu Raya' },
    landak:      { center: [0.0667, 109.6725],  zoom: 12, label: 'Kabupaten Landak' },
    melawi:      { center: [-0.8150, 111.8000], zoom: 12, label: 'Kabupaten Melawi' },
    mempawah:    { center: [0.3633, 108.8792],  zoom: 12, label: 'Kabupaten Mempawah' },
    sambas:      { center: [1.3417, 109.3583],  zoom: 12, label: 'Kabupaten Sambas' },
    sanggau:     { center: [0.4500, 110.0917],  zoom: 12, label: 'Kabupaten Sanggau' },
    sekadau:     { center: [-0.0503, 110.9238], zoom: 12, label: 'Kabupaten Sekadau' },
    sintang:     { center: [0.1583, 112.0833],  zoom: 12, label: 'Kabupaten Sintang' },
    // 2 Kota
    pontianak:   { center: [-0.0268, 109.3286], zoom: 12, label: 'Kota Pontianak' },
    singkawang:  { center: [0.8815, 109.0164],  zoom: 12, label: 'Kota Singkawang' }
};

// Sampel Simulasi Titik Panas (18 Titik Dummy Display)
const DUMMY_HOTSPOTS_GEOJSON = {
    type: "FeatureCollection",
    features: [
        { type: "Feature", geometry: { type: "Point", coordinates: [110.1842, -1.7825] }, properties: { lokasi: "Kec. Matan Hilir Selatan, Ketapang", lahan: "Gambut Dalam", confidence: "high", frp: 48.6 } },
        { type: "Feature", geometry: { type: "Point", coordinates: [110.4210, -1.9120] }, properties: { lokasi: "Kec. Kendawangan, Ketapang", lahan: "Semak Belukar Gambut", confidence: "high", frp: 62.1 } },
        { type: "Feature", geometry: { type: "Point", coordinates: [110.6890, -1.5240] }, properties: { lokasi: "Kec. Sandai, Ketapang", lahan: "Perkebunan / Lahan Terbuka", confidence: "nominal", frp: 24.3 } },
        { type: "Feature", geometry: { type: "Point", coordinates: [109.9510, -1.2420] }, properties: { lokasi: "Kec. Simpang Hilir, Kayong Utara", lahan: "Gambut Pesisir", confidence: "high", frp: 51.4 } },
        { type: "Feature", geometry: { type: "Point", coordinates: [110.0820, -1.0890] }, properties: { lokasi: "Kec. Teluk Batang, Kayong Utara", lahan: "Lahan Gambut Terdegradasi", confidence: "nominal", frp: 29.8 } },
        { type: "Feature", geometry: { type: "Point", coordinates: [109.5210, -0.4890] }, properties: { lokasi: "Kec. Rasau Jaya, Kubu Raya", lahan: "Gambut Pertanian", confidence: "high", frp: 44.2 } },
        { type: "Feature", geometry: { type: "Point", coordinates: [109.7120, -0.6420] }, properties: { lokasi: "Kec. Terentang, Kubu Raya", lahan: "Hutan Rawa Gambut", confidence: "high", frp: 57.9 } },
        { type: "Feature", geometry: { type: "Point", coordinates: [109.3890, -0.2410] }, properties: { lokasi: "Kec. Sungai Raya, Kubu Raya", lahan: "Semak Belukar", confidence: "nominal", frp: 19.5 } },
        { type: "Feature", geometry: { type: "Point", coordinates: [109.0450, 0.3620] },  properties: { lokasi: "Kec. Mempawah Hilir, Mempawah", lahan: "Gambut Pesisir", confidence: "nominal", frp: 22.7 } },
        { type: "Feature", geometry: { type: "Point", coordinates: [109.3180, 1.3840] },  properties: { lokasi: "Kec. Tebas, Sambas", lahan: "Lahan Terbuka", confidence: "low", frp: 12.4 } },
        { type: "Feature", geometry: { type: "Point", coordinates: [109.5610, 1.1240] },  properties: { lokasi: "Kec. Ledo, Bengkayang", lahan: "Pertanian Lahan Kering", confidence: "nominal", frp: 18.9 } },
        { type: "Feature", geometry: { type: "Point", coordinates: [109.9410, 0.3910] },  properties: { lokasi: "Kec. Ngabang, Landak", lahan: "Semak Belukar", confidence: "low", frp: 11.2 } },
        { type: "Feature", geometry: { type: "Point", coordinates: [110.5820, 0.1450] },  properties: { lokasi: "Kec. Kapuas, Sanggau", lahan: "Perkebunan", confidence: "nominal", frp: 27.6 } },
        { type: "Feature", geometry: { type: "Point", coordinates: [110.8920, 0.0210] },  properties: { lokasi: "Kec. Sekadau Hilir, Sekadau", lahan: "Semak Belukar", confidence: "low", frp: 14.0 } },
        { type: "Feature", geometry: { type: "Point", coordinates: [111.5120, 0.0890] },  properties: { lokasi: "Kec. Sintang, Sintang", lahan: "Hutan Sekunder", confidence: "nominal", frp: 21.5 } },
        { type: "Feature", geometry: { type: "Point", coordinates: [111.7620, -0.3510] }, properties: { lokasi: "Kec. Nanga Pinoh, Melawi", lahan: "Pertanian Campuran", confidence: "low", frp: 13.8 } },
        { type: "Feature", geometry: { type: "Point", coordinates: [112.8810, 0.8420] },  properties: { lokasi: "Kec. Putussibau Selatan, Kapuas Hulu", lahan: "Rawa Gambut Pedalaman", confidence: "high", frp: 39.4 } },
        { type: "Feature", geometry: { type: "Point", coordinates: [109.0120, 0.8910] },  properties: { lokasi: "Kec. Singkawang Timur, Singkawang", lahan: "Semak Belukar", confidence: "low", frp: 10.6 } }
    ]
};

// Penyimpanan Instance Layer Leaflet (Sinkron dengan data-layer di DASHBOARD_4.html)
const parameterLayers = {
    batas_provinsi: null,
    batas_kabkota: null,
    sebaran_gambut: null,
    tutupan_lahan: null,
    ndmi: null,
    ndvi: null,
    nbr: null,
    permukiman: null,
    jaringan_jalan: null,
    temperatur: null,
    badan_air: null,
    slope: null,
    elevasi: null,
    bahaya_karhutla: null,
    hotspot: null,
    hotspot_dummy: null
};

// State Tahun & Opacity per Layer
const layerStates = {
    batas_provinsi:  { year: 'RBI 50K', opacity: 0.80 },
    batas_kabkota:   { year: 'RBI 50K', opacity: 0.85 },
    sebaran_gambut:  { year: '2019', opacity: 0.80 },
    tutupan_lahan:   { year: '2021', opacity: 0.80 },
    ndmi:            { year: '2025', opacity: 0.80 },
    ndvi:            { year: '2025', opacity: 0.80 },
    nbr:             { year: '2025', opacity: 0.80 },
    permukiman:      { year: 'RBI 50K', opacity: 0.80 },
    jaringan_jalan:  { year: 'RBI 50K', opacity: 0.80 },
    temperatur:      { year: '2025', opacity: 0.80 },
    badan_air:       { year: 'RBI 50K', opacity: 0.80 },
    slope:           { year: 'SRTM 30m', opacity: 0.80 },
    elevasi:         { year: 'SRTM 30m', opacity: 0.80 },
    bahaya_karhutla: { year: '2025', opacity: 0.80 },
    hotspot:         { year: 'NRT 5 Hari', opacity: 0.85 },
    hotspot_dummy:   { year: 'Demo Display', opacity: 0.90 }
};

// Posisi Tooltip Angka di Atas Slider
function updateTooltipPosition(slider) {
    const min = parseFloat(slider.min) || 0;
    const max = parseFloat(slider.max) || 100;
    const val = parseFloat(slider.value);
    const pct = ((val - min) / (max - min)) * 100;
    const tooltip = slider.parentElement && slider.parentElement.querySelector('.slider-tooltip');
    if (tooltip) {
        const clampedPct = Math.min(Math.max(pct, 10), 90);
        tooltip.style.left = `${clampedPct}%`;
        tooltip.innerText = Math.round(val);
    }
}

// Pemuat Batas Administrasi dari GeoJSON Lokal (assets/batas_provinsi.geojson & assets/batas_kabkota.geojson)
function resolveRegionKeyFromProps(props = {}) {
    const raw = String(
        props.WADMKK || props.NAMOBJ || props.nama || props.name || ''
    )
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');

    if (raw.includes('bengkayang')) return 'bengkayang';
    if (raw.includes('kapuashulu')) return 'kapuashulu';
    if (raw.includes('kayongutara')) return 'kayongutara';
    if (raw.includes('ketapang')) return 'ketapang';
    if (raw.includes('kuburaya')) return 'kuburaya';
    if (raw.includes('landak')) return 'landak';
    if (raw.includes('melawi')) return 'melawi';
    if (raw.includes('mempawah')) return 'mempawah';
    if (raw.includes('sambas')) return 'sambas';
    if (raw.includes('sanggau')) return 'sanggau';
    if (raw.includes('sekadau')) return 'sekadau';
    if (raw.includes('sintang')) return 'sintang';
    if (raw.includes('pontianak')) return 'pontianak';
    if (raw.includes('singkawang')) return 'singkawang';
    return null;
}

async function fetchAdminBoundaryLayer(layerKey, opacity) {
    const fileUrl = layerKey === 'batas_provinsi'
        ? 'data/vectors/batas_provinsi.geojson'
        : 'data/vectors/batas_kabkota.geojson';

    const response = await fetch(fileUrl);
    if (!response.ok) {
        throw new Error(`File ${fileUrl} tidak ditemukan (HTTP ${response.status})`);
    }
    const geojson = await response.json();

    const isProv = layerKey === 'batas_provinsi';
    return L.geoJSON(geojson, {
        style: () => ({
            color: isProv ? '#ef4444' : '#f8fafc',
            weight: isProv ? 2.5 : 1.3,
            dashArray: isProv ? null : '4, 4',
            opacity: opacity,
            fill: !isProv,
            fillColor: '#ffffff',
            fillOpacity: isProv ? 0 : Math.min(0.03, opacity * 0.03)
        }),
        onEachFeature: (feature, layer) => {
            const p = feature.properties || {};
            const nama = p.WADMKK || p.NAMOBJ || p.nama || p.name || (isProv ? 'Provinsi Kalimantan Barat' : 'Kabupaten/Kota');
            layer.bindTooltip(nama, { sticky: true });

            if (!isProv && typeof buildRegionPopupHTML === 'function') {
                const regionKey = resolveRegionKeyFromProps(p);
                layer.bindPopup(buildRegionPopupHTML(regionKey, nama), { maxWidth: 300 });
            }
        }
    });
}

// Builder Layer Raster Tile dari Backend
function buildRasterTileLayer(layerKey, year, opacity) {
    const query = year && !["RBI 50K", "SRTM 30m"].includes(year)
        ? `?year=${encodeURIComponent(year)}`
        : "";
    const url = `${API_BASE_URL}/api/tiles/${layerKey}/{z}/{x}/{y}.png${query}`;
    return L.tileLayer(url, {
        opacity: opacity,
        maxZoom: 19,
        zIndex: layerKey === 'bahaya_karhutla' ? 250 : 200
    });
}

// Pemuat Titik Panas NASA FIRMS (NRT 5 Hari)
async function fetchFirmsHotspotLayer(opacity) {
    const url = `${API_BASE_URL}/api/firms/hotspots?day_range=${FIRMS_DAY_RANGE}`;
    const response = await fetch(url);
    if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.detail || `Gagal memuat data FIRMS (HTTP ${response.status})`);
    }
    const geojson = await response.json();
    const features = Array.isArray(geojson.features) ? geojson.features : [];

    const layerGroup = L.geoJSON(
        { type: "FeatureCollection", features },
        {
            pointToLayer: (feature, latlng) => {
                return L.circleMarker(latlng, {
                    radius: 6,
                    fillColor: "#ef4444",
                    color: "#7f1d1d",
                    weight: 1.5,
                    opacity: opacity,
                    fillOpacity: Math.min(0.92, opacity)
                });
            },
            onEachFeature: (feature, layer) => {
                const p = feature.properties || {};
                layer.bindPopup(
                    `<strong>Titik Panas FIRMS (NRT ${FIRMS_DAY_RANGE} Hari)</strong><br>` +
                    `Tanggal: ${p.acq_date || "-"} ${p.acq_time || ""}<br>` +
                    `Satelit: ${p.satellite || "-"} (${p.instrument || "-"})<br>` +
                    `Confidence: ${p.confidence || "-"} | FRP: ${p.frp || "-"} MW`
                );
            }
        }
    );

    return { layerGroup, count: features.length };
}

// Builder Simulasi Hotspot Dummy (18 Titik)
function buildDummyHotspotLayer(opacity) {
    return L.geoJSON(DUMMY_HOTSPOTS_GEOJSON, {
        pointToLayer: (feature, latlng) => {
            const conf = (feature.properties && feature.properties.confidence) || "nominal";
            const fillColor = conf === "high" ? "#dc2626" : conf === "nominal" ? "#f97316" : "#eab308";
            return L.circleMarker(latlng, {
                radius: 7,
                fillColor: fillColor,
                color: "#ffffff",
                weight: 1.5,
                opacity: opacity,
                fillOpacity: Math.min(0.92, opacity)
            });
        },
        onEachFeature: (feature, layer) => {
            const p = feature.properties || {};
            const [lng, lat] = feature.geometry.coordinates;
            layer.bindPopup(
                `<strong>Simulasi Titik Panas (Dummy)</strong><br>` +
                `Lokasi: ${p.lokasi || "-"}<br>` +
                `Koordinat: ${lat.toFixed(4)}, ${lng.toFixed(4)}<br>` +
                `Tutupan/Lahan: ${p.lahan || "-"}<br>` +
                `Confidence: ${(p.confidence || "-").toUpperCase()} | FRP: ${p.frp || "-"} MW`
            );
        }
    });
}

// Inisialisasi Utama Saat Halaman Selesai Dimuat
window.addEventListener('DOMContentLoaded', () => {

    if (typeof loadPermukimanHazardStats === 'function') {
        loadPermukimanHazardStats();
    }

    // 1. Tema Light / Dark Mode
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    const themeIcon = document.getElementById('themeIcon');
    if (themeIcon) {
        themeIcon.className = savedTheme === 'dark' ? 'ph ph-sun' : 'ph ph-moon';
    }

    const themeToggleBtn = document.getElementById('themeToggle');
    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', () => {
            const current = document.documentElement.getAttribute('data-theme') || 'light';
            const target = current === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', target);
            localStorage.setItem('theme', target);
            if (themeIcon) {
                themeIcon.className = target === 'dark' ? 'ph ph-sun' : 'ph ph-moon';
            }
        });
    }

    // 2. Inisialisasi Peta Leaflet (Fokus Provinsi Kalimantan Barat)
    spatialMap = L.map('spatialMap', {
        center: focusRegions.kalbar.center,
        zoom: focusRegions.kalbar.zoom,
        zoomControl: false
    });

    L.control.zoom({ position: 'topright' }).addTo(spatialMap);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(spatialMap);

    currentBasemapLayer = L.tileLayer(basemaps.satellite, {
        maxZoom: 19,
        attribution: 'Esri World Imagery | WebGIS Karhutla Kalbar'
    }).addTo(spatialMap);

    // 3. Pelacak Koordinat Real-time
    spatialMap.on('mousemove', (e) => {
        const tracker = document.getElementById('coordTrackerText');
        if (tracker) {
            tracker.innerText = `Lat: ${e.latlng.lat.toFixed(5)} | Lng: ${e.latlng.lng.toFixed(5)}`;
        }
    });

    // 4. Inisialisasi Posisi Tooltip Slider & Status Dragging
    document.querySelectorAll('.slider-track-wrap input[type="range"]').forEach((slider) => {
        const wrap = slider.closest('.slider-track-wrap');
        updateTooltipPosition(slider);
        slider.addEventListener('mousedown', () => wrap && wrap.classList.add('dragging'));
        slider.addEventListener('touchstart', () => wrap && wrap.classList.add('dragging'));
        window.addEventListener('mouseup', () => wrap && wrap.classList.remove('dragging'));
        window.addEventListener('touchend', () => wrap && wrap.classList.remove('dragging'));
    });

    // 5. Muat Otomatis Layer yang Tercentang Awal di HTML (mis. Batas Provinsi Kalbar)
    document.querySelectorAll('.param-item-card[data-layer]').forEach((card) => {
        const key = card.getAttribute('data-layer');
        const chk = card.querySelector('input[type="checkbox"]');
        if (chk && chk.checked && (key === 'batas_provinsi' || key === 'batas_kabkota')) {
            toggleParameterLayer(key, chk, true);
        }

    if (typeof loadPermukimanHazardStats === 'function') {
    loadPermukimanHazardStats();
        }
    });
});

// Navigasi Zoom Wilayah Kajian (Provinsi & 14 Kab/Kota)
function zoomToRegion(regionKey, resetSelect = false) {
    if (!regionKey) return;

    if (resetSelect) {
        const selectEl = document.getElementById('kabKotaSelect');
        if (selectEl) selectEl.selectedIndex = 0;
    }

    const target = focusRegions[regionKey];
    if (target && spatialMap) {
        spatialMap.flyTo(target.center, target.zoom, { duration: 1.2 });
        showToast(`Fokus Peta: ${target.label}`);
    }
}

// Ganti Basemap (Satelit / Streets)
function setBasemap(type, btn) {
    document.querySelectorAll('.basemap-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    if (currentBasemapLayer && spatialMap) {
        spatialMap.removeLayer(currentBasemapLayer);
    }
    if (spatialMap && basemaps[type]) {
        currentBasemapLayer = L.tileLayer(basemaps[type], { maxZoom: 19 }).addTo(spatialMap);
    }
}

// Buka / Tutup Accordion Kategori Parameter Layer
function toggleParamGroup(groupId, btnElement) {
    const content = document.getElementById(groupId);
    if (!content) return;
    const isOpen = content.classList.toggle('active');
    if (btnElement) {
        btnElement.classList.toggle('is-open', isOpen);
        const icon = btnElement.querySelector('i');
        if (icon) {
            icon.className = isOpen ? 'ph ph-caret-up' : 'ph ph-caret-down';
        }
    }
}

// Toggle On / Off Layer (Batas Administrasi, Parameter Raster, Bahaya, FIRMS, Dummy)
async function toggleParameterLayer(layerKey, checkboxEl, silent = false) {
    if (layerKey === 'bahaya_karhutla' && typeof loadPermukimanHazardStats === 'function') {
        loadPermukimanHazardStats(state.year);
    }

    const isChecked = typeof checkboxEl === 'boolean' ? checkboxEl : Boolean(checkboxEl && checkboxEl.checked);
    const state = layerStates[layerKey] || { year: '2025', opacity: 0.80 };

    // Jika dimatikan (Unchecked)
    if (!isChecked) {
        if (parameterLayers[layerKey] && spatialMap && spatialMap.hasLayer(parameterLayers[layerKey])) {
            spatialMap.removeLayer(parameterLayers[layerKey]);
        }
        return;
    }

    // 1. Batas Administrasi (GeoJSON Lokal)
    if (layerKey === 'batas_provinsi' || layerKey === 'batas_kabkota') {
        try {
            if (parameterLayers[layerKey] && spatialMap.hasLayer(parameterLayers[layerKey])) {
                spatialMap.removeLayer(parameterLayers[layerKey]);
            }
            const boundaryLayer = await fetchAdminBoundaryLayer(layerKey, state.opacity);
            parameterLayers[layerKey] = boundaryLayer;
            boundaryLayer.addTo(spatialMap);
            boundaryLayer.bringToFront();
            if (!silent) {
                showToast(`Layer "${layerKey.replace(/_/g, ' ').toUpperCase()}" aktif.`);
            }
        } catch (err) {
            if (checkboxEl && typeof checkboxEl === 'object') checkboxEl.checked = false;
            if (!silent) showToast(err.message);
        }
        return;
    }

    // 2. Titik Panas NASA FIRMS
    if (layerKey === 'hotspot') {
        try {
            if (!silent) showToast('Memuat data titik panas NASA FIRMS...');
            if (parameterLayers.hotspot && spatialMap.hasLayer(parameterLayers.hotspot)) {
                spatialMap.removeLayer(parameterLayers.hotspot);
            }
            const { layerGroup, count } = await fetchFirmsHotspotLayer(state.opacity);
            parameterLayers.hotspot = layerGroup;
            layerGroup.addTo(spatialMap);
            layerGroup.bringToFront();
            if (!silent) showToast(`Titik Panas FIRMS aktif (${count} titik terdeteksi).`);
        } catch (err) {
            if (checkboxEl && typeof checkboxEl === 'object') checkboxEl.checked = false;
            if (!silent) showToast(err.message);
        }
        return;
    }

    // 3. Simulasi Hotspot Dummy (18 Titik)
    if (layerKey === 'hotspot_dummy') {
        if (parameterLayers.hotspot_dummy && spatialMap.hasLayer(parameterLayers.hotspot_dummy)) {
            spatialMap.removeLayer(parameterLayers.hotspot_dummy);
        }
        const dummyLayer = buildDummyHotspotLayer(state.opacity);
        parameterLayers.hotspot_dummy = dummyLayer;
        dummyLayer.addTo(spatialMap);
        dummyLayer.bringToFront();
        if (!silent) showToast('Simulasi Hotspot (18 Titik Sampel) aktif.');
        return;
    }

    // 4. Layer Raster Parameter & Peta Bahaya Karhutla
    if (!parameterLayers[layerKey]) {
        parameterLayers[layerKey] = buildRasterTileLayer(layerKey, state.year, state.opacity);
    } else if (parameterLayers[layerKey].setOpacity) {
        parameterLayers[layerKey].setOpacity(state.opacity);
    }

    parameterLayers[layerKey].addTo(spatialMap);
    if (!silent) {
        showToast(`Layer "${layerKey.replace(/_/g, ' ').toUpperCase()}" (${state.year}) aktif.`);
    }
}

// Ubah Transparansi (Opacity) Layer
function handleParamOpacity(rangeEl, layerKey) {
    const val = parseInt(rangeEl.value, 10);
    const opacity = val / 100;
    updateTooltipPosition(rangeEl);

    if (layerStates[layerKey]) {
        layerStates[layerKey].opacity = opacity;
    }

    const layer = parameterLayers[layerKey];
    if (!layer || !spatialMap || !spatialMap.hasLayer(layer)) return;

    if (layer.setStyle) {
        // Layer Vektor GeoJSON (Batas Administrasi / CircleMarker)
        layer.setStyle({
            opacity: opacity,
            fillOpacity: layerKey === 'batas_provinsi'
                ? 0
                : layerKey === 'batas_kabkota'
                    ? Math.min(0.03, opacity * 0.03)
                    : Math.min(0.92, opacity)
        });
    } else if (layer.setOpacity) {
        // Layer Raster Tile
        layer.setOpacity(opacity);
    }
}

// Pilih Tahun (2015–2025) pada Parameter Multi-Temporal
async function selectParamYear(btnEl, layerKey, yearVal) {

    if (layerKey === 'bahaya_karhutla' && typeof loadPermukimanHazardStats === 'function') {
        loadPermukimanHazardStats(yearVal);
    }

    const card = btnEl.closest('.param-item-card');
    if (card) {
        card.querySelectorAll('.year-chip').forEach(chip => chip.classList.remove('active'));
        card.setAttribute('data-year', yearVal);
    }
    btnEl.classList.add('active');

    if (layerStates[layerKey]) {
        layerStates[layerKey].year = yearVal;
    }

    // Jika layer sedang aktif di peta, muat ulang tile tahun baru secara otomatis
    const chk = card ? card.querySelector('input[type="checkbox"]') : null;
    if (chk && chk.checked && spatialMap) {
        if (parameterLayers[layerKey] && spatialMap.hasLayer(parameterLayers[layerKey])) {
            spatialMap.removeLayer(parameterLayers[layerKey]);
        }
        const opacity = layerStates[layerKey] ? layerStates[layerKey].opacity : 0.80;
        parameterLayers[layerKey] = buildRasterTileLayer(layerKey, yearVal, opacity);
        parameterLayers[layerKey].addTo(spatialMap);
    }

    showToast(`Tahun ${layerKey.replace(/_/g, ' ').toUpperCase()} diubah ke ${yearVal}`);
    
    if (layerKey === 'bahaya_karhutla' && typeof loadPermukimanHazardStats === 'function') {
    loadPermukimanHazardStats(yearVal);
    }
}

// Notifikasi Toast
function showToast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.innerText = msg;
    t.style.display = 'block';
    clearTimeout(window.toastTimer);
    window.toastTimer = setTimeout(() => {
        t.style.display = 'none';
    }, 3000);
}

// Pencarian Lokasi (Autocomplete Nominatim OSM Wilayah Kalbar)
function handleSearchInput(val) {
    const query = val.trim();
    const resultsBox = document.getElementById('locationSearchResults');

    clearTimeout(searchDebounceTimer);

    if (query === '') {
        if (resultsBox) resultsBox.classList.remove('open');
        if (searchMarker && spatialMap) {
            spatialMap.removeLayer(searchMarker);
            searchMarker = null;
        }
        return;
    }

    if (query.length >= 2) {
        searchDebounceTimer = setTimeout(() => {
            searchMapLocation();
        }, 350);
    }
}

async function searchMapLocation() {
    const inputEl = document.getElementById('locationSearchInput');
    const resultsBox = document.getElementById('locationSearchResults');
    if (!inputEl || !resultsBox) return;

    const query = inputEl.value.trim();
    if (!query) return;

    resultsBox.innerHTML = '<div class="search-result-item">Mencari lokasi...</div>';
    resultsBox.classList.add('open');

    try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=id&viewbox=108.5,2.2,114.3,-3.2&q=${encodeURIComponent(query)}`;
        const response = await fetch(url);
        const data = await response.json();

        if (!data || data.length === 0) {
            resultsBox.innerHTML = '<div class="search-result-item">Lokasi tidak ditemukan.</div>';
            return;
        }

        resultsBox.innerHTML = data.map((item) => `
            <div class="search-result-item" onclick="selectSearchLocation(${item.lat}, ${item.lon}, '${item.display_name.replace(/'/g, "\\'")}')">
                ${item.display_name}
            </div>
        `).join('');
    } catch (err) {
        resultsBox.innerHTML = '<div class="search-result-item">Gagal memuat pencarian.</div>';
    }
}

function selectSearchLocation(lat, lon, label) {
    const resultsBox = document.getElementById('locationSearchResults');
    const searchInput = document.getElementById('locationSearchInput');

    if (resultsBox) resultsBox.classList.remove('open');
    if (searchInput) searchInput.value = '';

    const coords = [parseFloat(lat), parseFloat(lon)];
    if (spatialMap) {
        spatialMap.flyTo(coords, 12, { duration: 1.2 });

        if (searchMarker) {
            spatialMap.removeLayer(searchMarker);
        }

        searchMarker = L.marker(coords).addTo(spatialMap)
            .bindPopup(`<strong>Lokasi Ditemukan:</strong><br>${label}`)
            .openPopup()
            .on('popupclose', () => {
                if (searchMarker) {
                    spatialMap.removeLayer(searchMarker);
                    searchMarker = null;
                }
            });
    }
}

document.addEventListener('click', (e) => {
    const box = document.querySelector('.map-search-box');
    const resultsBox = document.getElementById('locationSearchResults');
    if (box && resultsBox && !box.contains(e.target)) {
        resultsBox.classList.remove('open');
    }
});

// test
// Historical Fire Hotspots (2015–2025)
const historicalHotspotState = {
  year: 2025,
  opacity: 0.85,
  layerGroup: L.layerGroup(),
};

function historicalHotspotMarkerStyle(feature, opacity = 0.85) {
  const conf = String(feature?.properties?.confidence ?? "").toLowerCase();
  const isHigh = conf === "h" || conf === "high" || Number(conf) >= 80;
  return {
    radius: isHigh ? 5.5 : 4,
    fillColor: isHigh ? "#b91c1c" : "#ea580c",
    color: "#ffffff",
    weight: 1,
    opacity,
    fillOpacity: opacity,
  };
}

function applyHistoricalHotspotOpacity(opacity) {
  historicalHotspotState.opacity = opacity;
  historicalHotspotState.layerGroup.eachLayer((subGroup) => {
    if (typeof subGroup.eachLayer === "function") {
      subGroup.eachLayer((marker) => {
        if (typeof marker.setStyle === "function" && marker.feature) {
          marker.setStyle(historicalHotspotMarkerStyle(marker.feature, opacity));
        }
      });
    }
  });
}

async function renderHistoricalHotspots(year) {
  const checkbox = document.getElementById("historicalHotspotCheckbox");
  historicalHotspotState.layerGroup.clearLayers();

  if (!checkbox || !checkbox.checked) {
    if (spatialMap && spatialMap.hasLayer(historicalHotspotState.layerGroup)) {
      spatialMap.removeLayer(historicalHotspotState.layerGroup);
    }
    return;
  }

  const url = `${API_BASE_URL}/api/firms/hotspots?year=${encodeURIComponent(year)}`;
  const res = await fetch(url);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Gagal memuat Hotspot Historis ${year} (HTTP ${res.status})`);
  }

  const geojson = await res.json();
  const features = Array.isArray(geojson.features) ? geojson.features : [];

  const geoLayer = L.geoJSON(
    { type: "FeatureCollection", features },
    {
      pointToLayer: (feature, latlng) =>
        L.circleMarker(latlng, historicalHotspotMarkerStyle(feature, historicalHotspotState.opacity)),
      onEachFeature: (feature, layer) => {
        const p = feature.properties || {};
        layer.bindPopup(
          `<strong>Hotspot Historis (${year})</strong><br>` +
          `Tanggal: ${p.acq_date || "-"} ${p.acq_time || ""}<br>` +
          `Satelit: ${p.satellite || "-"} (${p.instrument || "-"})<br>` +
          `Confidence: ${p.confidence || "-"}<br>` +
          `FRP: ${p.frp || "-"} MW`
        );
      },
    }
  );

historicalHotspotState.layerGroup.addLayer(geoLayer);
  if (spatialMap && !spatialMap.hasLayer(historicalHotspotState.layerGroup)) {
    historicalHotspotState.layerGroup.addTo(spatialMap);
  }
  if (typeof geoLayer.bringToFront === "function") {
    geoLayer.bringToFront();
  }
  showToast(`Hotspot Historis ${year} aktif (${features.length} titik).`);
}

function toggleHistoricalHotspotLayer(checkboxEl) {
  const card = checkboxEl.closest('.param-item-card[data-layer="hotspot_historical"]');
  const year = Number(card?.dataset.year || historicalHotspotState.year || 2025);
  historicalHotspotState.year = year;
  renderHistoricalHotspots(year).catch((err) => {
    console.error(err);
    checkboxEl.checked = false;
    showToast(err.message);
  });
}

function selectHistoricalHotspotYear(btnEl, year) {
  const card = btnEl.closest('.param-item-card[data-layer="hotspot_historical"]');
  if (card) {
    card.querySelectorAll(".year-chip").forEach((chip) => chip.classList.remove("active"));
    card.dataset.year = String(year);
  }
  btnEl.classList.add("active");
  historicalHotspotState.year = Number(year);

  const checkbox = document.getElementById("historicalHotspotCheckbox");
  if (checkbox && !checkbox.checked) {
    checkbox.checked = true;
  }

  renderHistoricalHotspots(historicalHotspotState.year).catch((err) => {
    console.error(err);
    showToast(err.message);
  });
}

function handleHistoricalHotspotOpacity(sliderEl) {
  const pct = Number(sliderEl.value || 85);
  updateTooltipPosition(sliderEl);

  const card = sliderEl.closest('.param-item-card[data-layer="hotspot_historical"]');
  if (card) card.dataset.opacity = String(pct);

  applyHistoricalHotspotOpacity(pct / 100);
}

function formatHa(val) {
    const num = Number(val) || 0;
    return `${num.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ha`;
}

function getHazardLayerState() {
    const card = document.querySelector('.param-item-card[data-layer="bahaya_karhutla"]');
    const chk = card ? card.querySelector('input[type="checkbox"]') : null;
    const isActive = Boolean(
        (chk && chk.checked) ||
        (parameterLayers?.bahaya_karhutla && spatialMap && spatialMap.hasLayer(parameterLayers.bahaya_karhutla))
    );
    const year =
        card?.getAttribute('data-year') ||
        layerStates?.bahaya_karhutla?.year ||
        '2025';

    return { year: String(year), isActive };
}

function getSelectedHazardYear() {
    return getHazardLayerState().year;
}

function renderPermukimanHazardStats(payload) {

    const year = payload?.year || getSelectedHazardYear();
    const classes = Array.isArray(payload?.classes) ? payload.classes : [];

    const byScore = {};
    classes.forEach((c) => {
        byScore[Number(c.score)] = c;
    });

    const c1 = byScore[1] || { area_ha: 0, pct_of_permukiman: 0 };
    const c2 = byScore[2] || { area_ha: 0, pct_of_permukiman: 0 };
    const c3 = byScore[3] || { area_ha: 0, pct_of_permukiman: 0 };
    const c4 = byScore[4] || { area_ha: 0, pct_of_permukiman: 0 };

    const highTotal = (Number(c3.area_ha) || 0) + (Number(c4.area_ha) || 0);
    const allTotal =
        (Number(c1.area_ha) || 0) +
        (Number(c2.area_ha) || 0) +
        (Number(c3.area_ha) || 0) +
        (Number(c4.area_ha) || 0);

    const subEl = document.getElementById('permukimanHazardSubtitle');
    const highEl = document.getElementById('permukimanHighDangerTotal');
    const allEl = document.getElementById('permukimanAllDangerTotal');

    if (subEl) subEl.textContent = `Tahun ${year} • Luas area terpapar (ha)`;
    if (highEl) highEl.textContent = formatHa(highTotal);
    if (allEl) allEl.textContent = formatHa(allTotal);

    [
        ['permClass1Val', c1],
        ['permClass2Val', c2],
        ['permClass3Val', c3],
        ['permClass4Val', c4],
    ].forEach(([id, item]) => {
        const el = document.getElementById(id);
        if (el) {
            const pct = (Number(item.pct_of_permukiman) || 0).toFixed(1).replace('.', ',');
            el.textContent = `${formatHa(item.area_ha)} (${pct}%)`;
        }
    });

    const { isActive } = getHazardLayerState();
    const statusLabel = isActive ? 'Layer aktif' : 'Layer nonaktif';
    if (subEl) subEl.textContent = `Tahun ${year} (${statusLabel}) • Luas area terpapar (ha)`;
}

async function loadPermukimanHazardStats(year = getSelectedHazardYear()) {
    const subEl = document.getElementById('permukimanHazardSubtitle');
    if (subEl) subEl.textContent = `Tahun ${year} • Memuat statistik...`;

    try {
        const url = `${API_BASE_URL}/api/stats/permukiman-hazard?year=${encodeURIComponent(year)}`;
        const res = await fetch(url);
        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        renderPermukimanHazardStats(data);
    } catch (err) {
        if (subEl) {
            subEl.textContent = `Tahun ${year} • Endpoint /api/stats/permukiman-hazard belum aktif`;
        }
    }
}