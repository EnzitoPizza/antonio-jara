#!/usr/bin/env node
/**
 * Antonio Jara y Asociados — generador de fichas individuales
 * -----------------------------------------------------------------------
 * Lee /data/properties.json y /templates/propiedad.template.html, y genera
 * un archivo estático por propiedad en /propiedades/{slug}/index.html
 * (URL final: /propiedades/{slug}/ — sin .html).
 *
 * Correlo cada vez que agregues, edites o borres una propiedad:
 *   node build/generate-properties.js
 * -----------------------------------------------------------------------
 */

const fs = require('fs');
const path = require('path');

// ===== CONFIGURACIÓN DEL SITIO — editar esto una sola vez por proyecto =====
const BRAND_NAME = 'Antonio Jara y Asociados';
const PROVINCE = 'Corrientes';
const SITE_URL = 'https://antoniojarayasociados.pages.dev'; // sin barra final, ej: https://micliente.pages.dev
// ============================================================================

const ROOT = path.join(__dirname, '..');
const DATA_PATH = path.join(ROOT, 'data', 'properties.json');
const TEMPLATE_PATH = path.join(ROOT, 'templates', 'propiedad.template.html');
const OUTPUT_DIR = path.join(ROOT, 'propiedades');
const SITEMAP_PATH = path.join(ROOT, 'sitemap.xml');

const TIPO_ARTICLE = { casa: 'la', departamento: 'el', terreno: 'el', local: 'el', galpon: 'el' };
const TIPO_ICON = { casa: 'fa-house', departamento: 'fa-building', terreno: 'fa-map-location-dot', local: 'fa-store', galpon: 'fa-warehouse' };

function escapeHtml(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function isRealWhatsappNumber(number) {
    return /^\d{10,15}$/.test(number);
}

function buildWhatsappLink(number, property) {
    const article = TIPO_ARTICLE[property.tipo] || 'la';
    const message = `Hola, vi en la web de ${BRAND_NAME} ${article} ${property.tipoLabel} en ${property.operacion} en ${property.zona} (${property.id}) y me gustaría recibir más información.`;
    return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

function buildGalleryMainSlides(property) {
    const iconClass = TIPO_ICON[property.tipo] || 'fa-image';
    return property.images
        .map((src, i) => `<img class="gallery-slide${i === 0 ? ' active' : ''}" src="${src}" alt="${escapeHtml(property.title)} — foto ${i + 1} de ${property.images.length}" loading="${i === 0 ? 'eager' : 'lazy'}" data-fallback-icon="${iconClass}">`)
        .join('\n                    ');
}

function buildGalleryThumbs(property) {
    const iconClass = TIPO_ICON[property.tipo] || 'fa-image';
    return property.images
        .map((src, i) => `<button class="gallery-thumb${i === 0 ? ' active' : ''}" aria-label="Ver foto ${i + 1}"><img src="${src}" alt="" loading="lazy" data-fallback-icon="${iconClass}"></button>`)
        .join('\n                ');
}

function buildStats(property) {
    const stats = [];
    if (property.coveredArea) stats.push({ icon: 'fa-ruler-combined', value: `${property.coveredArea} m²`, label: 'Superficie cubierta' });
    if (property.landArea) stats.push({ icon: 'fa-border-all', value: `${property.landArea} m²`, label: property.landDimensions ? `Terreno (${property.landDimensions})` : 'Terreno' });
    if (property.bedrooms) stats.push({ icon: 'fa-bed', value: property.bedrooms, label: 'Dormitorios' });
    if (property.bathrooms) stats.push({ icon: 'fa-bath', value: property.bathrooms, label: property.bathrooms > 1 ? 'Baños' : 'Baño' });
    if (property.garages) stats.push({ icon: 'fa-warehouse', value: property.garages, label: property.garages > 1 ? 'Cocheras' : 'Cochera' });

    return stats.map(s => `
                    <div class="stat">
                        <i class="fa-solid ${s.icon}"></i>
                        <strong>${s.value}</strong>
                        <span>${s.label}</span>
                    </div>`).join('');
}

function buildExtras(property) {
    const items = [...property.extras];
    return items.map(e => `<li><i class="fa-solid fa-check"></i> ${escapeHtml(e)}</li>`).join('\n                    ');
}

function generate() {
    const { whatsappNumber, properties } = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
    const template = fs.readFileSync(TEMPLATE_PATH, 'utf8');
    const numberIsReal = isRealWhatsappNumber(whatsappNumber);

    if (!numberIsReal) {
        console.warn(`⚠  El número de WhatsApp todavía no está configurado (constante: "${whatsappNumber}").`);
        console.warn('   Las fichas se generan igual, pero los botones de WhatsApp van a avisar que falta configurarlo.');
        console.warn('   Reemplazalo en data/properties.json ("whatsappNumber") y volvé a correr este script.\n');
    }

    if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

    let count = 0;
    for (const property of properties) {
        const metaDescription = `${property.tipoLabel} en ${property.operacion} en ${property.zona}, ${PROVINCE}. ${property.shortDesc}`.slice(0, 158);

        const html = template
            .replaceAll('{{ID}}', escapeHtml(property.id))
            .replaceAll('{{SLUG}}', property.slug)
            .replaceAll('{{TITLE}}', escapeHtml(property.title))
            .replaceAll('{{TIPO_LABEL}}', escapeHtml(property.tipoLabel))
            .replaceAll('{{OPERACION_LABEL}}', property.operacion === 'venta' ? 'Venta' : 'Alquiler')
            .replaceAll('{{OPERACION_CLASS}}', property.operacion)
            .replaceAll('{{ZONA}}', escapeHtml(property.zona))
            .replaceAll('{{PRICE}}', escapeHtml(property.priceLabel))
            .replaceAll('{{FULL_DESC}}', escapeHtml(property.fullDesc))
            .replaceAll('{{META_DESCRIPTION}}', escapeHtml(metaDescription))
            .replaceAll('{{GALLERY_MAIN_SLIDES}}', buildGalleryMainSlides(property))
            .replaceAll('{{GALLERY_THUMBS}}', buildGalleryThumbs(property))
            .replaceAll('{{STATS}}', buildStats(property))
            .replaceAll('{{EXTRAS}}', buildExtras(property))
            .replaceAll('{{WHATSAPP_LINK}}', buildWhatsappLink(whatsappNumber, property))
            .replaceAll('{{WA_PENDING_ATTR}}', numberIsReal ? '' : 'data-wa-pending="true"');

        const dir = path.join(OUTPUT_DIR, property.slug);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
        count++;
        console.log(`✓ /propiedades/${property.slug}/ (${property.id})`);
    }

    console.log(`\nListo: ${count} fichas generadas en /propiedades/`);

    generateSitemap(properties);
}

function generateSitemap(properties) {
    const staticPages = [
        { loc: '/', priority: '1.0', changefreq: 'weekly' },
        { loc: '/propiedades/', priority: '0.9', changefreq: 'weekly' },
        { loc: '/servicios/', priority: '0.6', changefreq: 'monthly' },
    ];
    const propertyPages = properties.map(p => ({
        loc: `/propiedades/${p.slug}/`, priority: '0.7', changefreq: 'weekly'
    }));

    const urls = [...staticPages, ...propertyPages].map(p => `  <url>
    <loc>${SITE_URL}${p.loc}</loc>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`).join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
    fs.writeFileSync(SITEMAP_PATH, xml, 'utf8');
    console.log(`✓ sitemap.xml generado (${staticPages.length + propertyPages.length} URLs)`);
}

generate();
