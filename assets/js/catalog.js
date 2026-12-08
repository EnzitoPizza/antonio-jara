// Antonio Jara y Asociados — catálogo dinámico
// -----------------------------------------------------------------------
// Lee /data/properties.json (fuente única) y dibuja las tarjetas.
// Se usa en tres lugares:
//   - Buscador del hero (home): arma la URL de /propiedades/ y redirige.
//   - #properties-grid[data-mode="preview"] (home): destacadas, sin filtros.
//   - #properties-grid[data-mode="full"] (/propiedades/): catálogo + filtros.
// Sin backend ni base de datos: todo corre en el navegador.
// -----------------------------------------------------------------------

const TIPO_ICON = {
    casa: 'fa-house',
    departamento: 'fa-building',
    terreno: 'fa-map-location-dot',
    local: 'fa-store',
    galpon: 'fa-warehouse'
};

// Rangos de precio, definidos POR MONEDA — nunca se comparan entre sí.
// USD y ARS usan escalas numéricas totalmente distintas a propósito.
const PRICE_RANGES = {
    USD: {
        any: [0, Infinity],
        r1: [0, 50000],
        r2: [50000, 100000],
        r3: [100000, 200000],
        r4: [200000, Infinity]
    },
    ARS: {
        any: [0, Infinity],
        r1: [0, 500000],
        r2: [500000, 1000000],
        r3: [1000000, 2000000],
        r4: [2000000, Infinity]
    }
};

const PRICE_LABELS = {
    USD: { r1: 'Hasta USD 50.000', r2: 'USD 50.000 – 100.000', r3: 'USD 100.000 – 200.000', r4: 'Más de USD 200.000' },
    ARS: { r1: 'Hasta ARS 500.000', r2: 'ARS 500.000 – 1.000.000', r3: 'ARS 1.000.000 – 2.000.000', r4: 'Más de ARS 2.000.000' }
};

/* Repuebla el <select> de precio según la moneda elegida. Con "todas" las
   monedas, el precio no tiene una escala común posible, así que se
   deshabilita (evita comparar USD contra ARS por accidente). */
function populatePrecioSelect(selectEl, moneda, preserveValue) {
    if (!selectEl) return;
    const prev = preserveValue ?? selectEl.value;
    selectEl.innerHTML = '';
    const anyOpt = document.createElement('option');
    anyOpt.value = 'any';
    anyOpt.textContent = 'Precio: cualquiera';
    selectEl.appendChild(anyOpt);

    if (moneda === 'todas') {
        selectEl.disabled = true;
        selectEl.value = 'any';
        return;
    }

    selectEl.disabled = false;
    const labels = PRICE_LABELS[moneda] || {};
    ['r1', 'r2', 'r3', 'r4'].forEach(key => {
        const opt = document.createElement('option');
        opt.value = key;
        opt.textContent = labels[key];
        selectEl.appendChild(opt);
    });
    selectEl.value = ['any', 'r1', 'r2', 'r3', 'r4'].includes(prev) ? prev : 'any';
}

function propertyUrl(p) {
    return `/propiedades/${p.slug}/`;
}

function statLine(property) {
    const parts = [];
    if (property.coveredArea) parts.push(`${property.coveredArea} m² cub.`);
    if (property.landArea && !property.coveredArea) parts.push(`${property.landArea} m²`);
    if (property.bedrooms) parts.push(`${property.bedrooms} dorm.`);
    if (property.bathrooms) parts.push(`${property.bathrooms} baño${property.bathrooms > 1 ? 's' : ''}`);
    return parts;
}

function buildCard(property) {
    const article = document.createElement('article');
    article.className = 'card reveal';
    const iconClass = TIPO_ICON[property.tipo] || 'fa-image';
    const stats = statLine(property);

    article.innerHTML = `
        <a href="${propertyUrl(property)}" class="media">
            <img src="${property.images[0]}" alt="${property.title} — ${property.zona}" loading="lazy" data-fallback-icon="${iconClass}">
            <span class="badge ${property.operacion}">${property.operacion === 'venta' ? 'Venta' : 'Alquiler'}</span>
        </a>
        <div class="card-content">
            <p class="card-tipo">${property.tipoLabel}</p>
            <h3><a href="${propertyUrl(property)}">${property.title}</a></h3>
            <p class="location"><i class="fa-solid fa-location-dot"></i> ${property.zona}</p>
            <div class="card-stats">
                ${stats.map(s => `<span><i class="fa-solid fa-check"></i> ${s}</span>`).join('')}
            </div>
            <div class="card-price">${property.priceLabel}</div>
            <a href="${propertyUrl(property)}" class="card-cta">Ver propiedad <i class="fa-solid fa-arrow-right"></i></a>
        </div>
    `;

    // Si la imagen ya falló antes de que script.js adjunte el listener global
    // (orden de carga de scripts), lo manejamos también acá por las dudas.
    const img = article.querySelector('img');
    img.addEventListener('error', () => {
        const wrapper = img.closest('.media');
        if (wrapper && !wrapper.classList.contains('img-missing')) {
            wrapper.classList.add('img-missing');
            if (!wrapper.querySelector('.missing-icon')) {
                const icon = document.createElement('i');
                icon.className = `missing-icon fa-solid ${iconClass}`;
                wrapper.appendChild(icon);
            }
        }
    }, { once: true });

    return article;
}

async function loadData() {
    const res = await fetch('/data/properties.json');
    if (!res.ok) throw new Error('No se pudo cargar properties.json');
    return res.json();
}

/* ============ Buscador del hero ============ */
function setupHeroSearch(DATA) {
    const form = document.getElementById('hero-search');
    if (!form) return;

    const opButtons = form.querySelectorAll('.search-ops button');
    let operacion = 'venta';
    opButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            opButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            operacion = btn.dataset.operacion;
        });
    });

    const zonaSelect = form.querySelector('#search-zona');
    if (zonaSelect) {
        const zonas = [...new Set(DATA.properties.map(p => p.zona))].sort();
        zonas.forEach(z => {
            const opt = document.createElement('option');
            opt.value = z;
            opt.textContent = z;
            zonaSelect.appendChild(opt);
        });
    }

    const monedaSelect = form.querySelector('#search-moneda');
    const precioSelect = form.querySelector('#search-precio');
    if (monedaSelect && precioSelect) {
        populatePrecioSelect(precioSelect, monedaSelect.value);
        monedaSelect.addEventListener('change', () => populatePrecioSelect(precioSelect, monedaSelect.value, 'any'));
    }

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const params = new URLSearchParams();
        if (operacion !== 'todas') params.set('operacion', operacion);
        const tipo = form.querySelector('#search-tipo').value;
        if (tipo !== 'todos') params.set('tipo', tipo);
        const zona = form.querySelector('#search-zona').value;
        if (zona !== 'todas') params.set('zona', zona);
        const moneda = monedaSelect ? monedaSelect.value : 'todas';
        if (moneda !== 'todas') params.set('moneda', moneda);
        const precio = precioSelect ? precioSelect.value : 'any';
        if (moneda !== 'todas' && precio !== 'any') params.set('precio', precio);
        window.location.href = `/propiedades/?${params.toString()}`;
    });
}

/* ============ Render principal ============ */
document.addEventListener('DOMContentLoaded', async () => {
    let DATA;
    try {
        DATA = await loadData();
    } catch (err) {
        const grid = document.getElementById('properties-grid');
        if (grid) grid.innerHTML = '<p class="no-results">No se pudo cargar el catálogo. Probá recargar la página.</p>';
        return;
    }

    setupHeroSearch(DATA);

    const grid = document.getElementById('properties-grid');
    if (!grid) return;

    const noResults = document.getElementById('no-results');
    const ALL = DATA.properties;

    function renderList(list) {
        grid.innerHTML = '';
        if (list.length === 0) {
            if (noResults) noResults.hidden = false;
        } else {
            if (noResults) noResults.hidden = true;
            list.forEach(p => grid.appendChild(buildCard(p)));
        }
        const cards = grid.querySelectorAll('.card');
        if (window.SITE_setupReveal) window.SITE_setupReveal(cards);
        else cards.forEach(c => c.classList.add('in-view'));
    }

    const mode = grid.dataset.mode || 'preview';

    if (mode === 'preview') {
        const limit = parseInt(grid.dataset.limit, 10) || 4;
        const featured = ALL.filter(p => p.featured).slice(0, limit);
        renderList(featured.length ? featured : ALL.slice(0, limit));
        return;
    }

    /* ---- Catálogo completo con filtros + búsqueda de texto ---- */
    const params = new URLSearchParams(window.location.search);
    const state = {
        operacion: params.get('operacion') || 'todas',
        tipo: params.get('tipo') || 'todos',
        zona: params.get('zona') || 'todas',
        moneda: params.get('moneda') || 'todas',
        precio: params.get('precio') || 'any',
        q: params.get('q') || ''
    };

    const opTabs = document.querySelectorAll('#filter-operacion .filter-tab');
    const tipoSelect = document.getElementById('filter-tipo');
    const zonaSelect = document.getElementById('filter-zona');
    const monedaSelect = document.getElementById('filter-moneda');
    const precioSelect = document.getElementById('filter-precio');
    const searchInput = document.getElementById('filter-search');

    const zonas = [...new Set(ALL.map(p => p.zona))].sort();
    zonas.forEach(z => {
        const opt = document.createElement('option');
        opt.value = z; opt.textContent = z;
        if (z === state.zona) opt.selected = true;
        zonaSelect.appendChild(opt);
    });

    function matches(p) {
        const matchOp = state.operacion === 'todas' || p.operacion === state.operacion;
        const matchTipo = state.tipo === 'todos' || p.tipo === state.tipo;
        const matchZona = state.zona === 'todas' || p.zona === state.zona;

        // La moneda es un filtro independiente: nunca se comparan montos
        // de distinta moneda entre sí. Con "todas", el precio no filtra.
        const matchMoneda = state.moneda === 'todas' || p.price.currency === state.moneda;
        let matchPrecio = true;
        if (state.moneda !== 'todas' && state.precio !== 'any') {
            const ranges = PRICE_RANGES[state.moneda] || {};
            const [min, max] = ranges[state.precio] || [0, Infinity];
            const amount = p.price.amount;
            matchPrecio = p.price.currency === state.moneda && amount !== null && amount >= min && amount < max;
        }

        const q = state.q.trim().toLowerCase();
        const matchQ = !q || `${p.title} ${p.zona} ${p.tipoLabel} ${p.id}`.toLowerCase().includes(q);
        return matchOp && matchTipo && matchZona && matchMoneda && matchPrecio && matchQ;
    }

    function syncUrl() {
        const p = new URLSearchParams();
        if (state.operacion !== 'todas') p.set('operacion', state.operacion);
        if (state.tipo !== 'todos') p.set('tipo', state.tipo);
        if (state.zona !== 'todas') p.set('zona', state.zona);
        if (state.moneda !== 'todas') p.set('moneda', state.moneda);
        if (state.moneda !== 'todas' && state.precio !== 'any') p.set('precio', state.precio);
        if (state.q) p.set('q', state.q);
        const qs = p.toString();
        window.history.replaceState({}, '', window.location.pathname + (qs ? `?${qs}` : ''));
    }

    function apply() {
        syncUrl();
        renderList(ALL.filter(matches));
    }

    opTabs.forEach(tab => {
        tab.classList.toggle('active', tab.dataset.operacion === state.operacion);
        tab.addEventListener('click', () => {
            opTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            state.operacion = tab.dataset.operacion;
            apply();
        });
    });

    tipoSelect.value = state.tipo;
    tipoSelect.addEventListener('change', () => { state.tipo = tipoSelect.value; apply(); });

    zonaSelect.addEventListener('change', () => { state.zona = zonaSelect.value; apply(); });

    monedaSelect.value = state.moneda;
    populatePrecioSelect(precioSelect, state.moneda, state.precio);
    monedaSelect.addEventListener('change', () => {
        state.moneda = monedaSelect.value;
        state.precio = 'any';
        populatePrecioSelect(precioSelect, state.moneda, 'any');
        apply();
    });

    if (precioSelect) {
        precioSelect.addEventListener('change', () => { state.precio = precioSelect.value; apply(); });
    }

    if (searchInput) {
        searchInput.value = state.q;
        let debounce;
        searchInput.addEventListener('input', () => {
            clearTimeout(debounce);
            debounce = setTimeout(() => { state.q = searchInput.value; apply(); }, 250);
        });
    }

    renderList(ALL.filter(matches));
});
