// Antonio Jara y Asociados — comportamiento general del sitio (todas las páginas)
// El catálogo de propiedades vive en /assets/js/catalog.js y en
// /data/properties.json — este archivo solo maneja navegación, header,
// scroll, galería y los estados de "asset pendiente".

document.addEventListener('DOMContentLoaded', () => {

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ============ Header: transparente sobre el hero, sólido al hacer scroll ============ */
    const header = document.getElementById('header');
    const hasHeroDark = document.body.classList.contains('has-hero');

    function updateHeader() {
        if (!header) return;
        const solid = window.scrollY > 40;
        header.classList.toggle('solid', solid);
        if (hasHeroDark) header.classList.toggle('on-dark', !solid);
    }
    if (header) {
        updateHeader();
        window.addEventListener('scroll', updateHeader, { passive: true });
    }

    /* ============ Menú móvil ============ */
    const toggle = document.getElementById('nav-toggle');
    const nav = document.getElementById('nav');
    if (toggle && nav) {
        toggle.addEventListener('click', () => {
            const isOpen = nav.classList.toggle('open');
            toggle.classList.toggle('open', isOpen);
            toggle.setAttribute('aria-expanded', isOpen);
        });
        nav.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                nav.classList.remove('open');
                toggle.classList.remove('open');
                toggle.setAttribute('aria-expanded', 'false');
            });
        });
    }

    /* ============ Botón volver arriba ============ */
    const backToTop = document.getElementById('back-to-top');
    if (backToTop) {
        window.addEventListener('scroll', () => {
            backToTop.classList.toggle('visible', window.scrollY > 500);
        }, { passive: true });
        backToTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    }

    /* ============ Reveal on scroll ============ */
    // Escalonado corto y no uniforme entre hermanos (ms)
    const STAGGER = [0, 50, 90, 120, 150, 180];
    function setupRevealObserver(elements) {
        const seen = new Map();
        elements.forEach(el => {
            const n = seen.get(el.parentElement) || 0;
            seen.set(el.parentElement, n + 1);
            el.style.setProperty('--d', (STAGGER[Math.min(n, STAGGER.length - 1)]) + 'ms');
        });
        if (prefersReducedMotion || !('IntersectionObserver' in window)) {
            elements.forEach(el => el.classList.add('in-view'));
            return;
        }
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('in-view');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.15 });
        elements.forEach(el => observer.observe(el));
    }
    window.SITE_setupReveal = setupRevealObserver;

    const staticReveal = document.querySelectorAll(
        '.section-head, .search-box, .service-card, .emotional h2, .property-detail, .final-cta h2, .trust-item, .cred-item, .credentials-inner > div:last-child'
    );
    staticReveal.forEach(el => el.classList.add('reveal'));
    const clipEls = document.querySelectorAll('.credentials-photo');
    clipEls.forEach(el => {
        el.classList.add('reveal-clip');
        // Se observa el contenedor: un elemento recortado por clip-path cuenta como no visible.
        if (prefersReducedMotion || !('IntersectionObserver' in window)) { el.classList.add('in-view'); return; }
        const io = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting) { el.classList.add('in-view'); io.disconnect(); }
        }, { threshold: 0.2 });
        io.observe(el.parentElement);
    });
    setupRevealObserver(staticReveal);

    /* ============ Nav activo según sección visible (home) ============ */
    const sections = document.querySelectorAll('main section[id]');
    const navLinks = document.querySelectorAll('#nav a[href^="#"]');
    if (sections.length && navLinks.length && 'IntersectionObserver' in window) {
        const navObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const id = entry.target.getAttribute('id');
                    navLinks.forEach(link => link.classList.toggle('active', link.getAttribute('href') === `#${id}`));
                }
            });
        }, { rootMargin: '-45% 0px -45% 0px' });
        sections.forEach(s => navObserver.observe(s));
    }

    /* ============ Fallback global para imágenes que todavía no existen ============ */
    // En vez de mostrar el ícono roto del navegador, el contenedor .media pasa
    // a mostrar un placeholder prolijo hasta que se suba la foto real.
    document.querySelectorAll('.media img, .gallery-main img, .gallery-thumb img').forEach(img => {
        img.addEventListener('error', () => {
            const wrapper = img.closest('.media') || img.closest('.gallery-main') || img.closest('.gallery-thumb');
            if (!wrapper) return;
            wrapper.classList.add('img-missing');
            if (!wrapper.querySelector('.missing-icon')) {
                const icon = document.createElement('i');
                icon.className = `missing-icon fa-solid ${img.dataset.fallbackIcon || 'fa-image'}`;
                wrapper.appendChild(icon);
            }
        }, { once: true });
    });

    const heroBg = document.querySelector('.hero-bg');
    if (heroBg && heroBg.dataset.src) {
        const test = new Image();
        test.onload = () => { heroBg.style.backgroundImage = `linear-gradient(180deg, rgba(11,19,43,.55), rgba(11,19,43,.35) 55%, rgba(11,19,43,.7)), url('${heroBg.dataset.src}')`; };
        test.onerror = () => heroBg.classList.add('media-missing');
        test.src = heroBg.dataset.src;
    }

    /* ============ Instagram: una sola fuente de verdad ============ */
    // Igual que WhatsApp: el link real vive en data/properties.json
    // (instagramUrl). Cualquier <a data-instagram-link="true"> del sitio
    // se actualiza solo desde acá — para cambiarlo en el futuro alcanza
    // con editar ese único archivo, no hace falta tocar cada página.
    const igLinks = document.querySelectorAll('a[data-instagram-link="true"]');
    if (igLinks.length) {
        fetch('/data/properties.json')
            .then(res => res.json())
            .then(({ instagramUrl }) => {
                if (instagramUrl) igLinks.forEach(link => { link.href = instagramUrl; });
            })
            .catch(() => { /* si falla la carga, se mantiene el href ya escrito en el HTML */ });
    }

    /* ============ Botones de WhatsApp: activación automática ============ */
    // Las fichas de propiedad (generadas por build/generate-properties.js) ya
    // traen el número correcto horneado en el HTML. Para el resto de las
    // páginas (home, catálogo, servicios), que tienen el placeholder
    // AJ_WHATSAPP_NUMBER escrito a mano, este bloque lo reemplaza en
    // caliente apenas detecta un número real en data/properties.json —
    // así no hace falta editar cada página a mano.
    const waLinks = document.querySelectorAll('a[href*="AJ_WHATSAPP_NUMBER"]');
    if (waLinks.length) {
        fetch('/data/properties.json')
            .then(res => res.json())
            .then(({ whatsappNumber }) => {
                const isReal = /^\d{10,15}$/.test(whatsappNumber);
                if (isReal) {
                    waLinks.forEach(link => {
                        link.href = link.href.replace('AJ_WHATSAPP_NUMBER', whatsappNumber);
                        link.classList.remove('wa-pending');
                        link.removeAttribute('data-wa-pending');
                    });
                } else {
                    markPending(waLinks);
                }
            })
            .catch(() => markPending(waLinks));
    }

    function markPending(links) {
        // Mientras no haya número de WhatsApp cargado, los botones llevan al Instagram de la marca.
        fetch('/data/properties.json')
            .then(res => res.json())
            .then(({ instagramUrl }) => {
                links.forEach(link => {
                    if (instagramUrl) link.href = instagramUrl;
                    link.target = '_blank';
                    link.rel = 'noopener';
                });
            })
            .catch(() => {});
    }

    /* Fichas de propiedad: el atributo data-wa-pending ya viene calculado
       correctamente desde el build, así que solo hace falta el click-guard. */
    document.querySelectorAll('a[data-wa-pending="true"]:not([href*="AJ_WHATSAPP_NUMBER"])').forEach(link => {
        markPending([link]);
    });

    /* ============ Galería de fotos (ficha individual) ============ */
    const galleryMain = document.querySelector('.gallery-main');
    if (galleryMain) {
        const slides = [...galleryMain.querySelectorAll('.gallery-slide')];
        const thumbs = [...document.querySelectorAll('.gallery-thumb')];
        const prevBtn = galleryMain.querySelector('.gallery-nav.prev');
        const nextBtn = galleryMain.querySelector('.gallery-nav.next');
        const counter = galleryMain.querySelector('.gallery-count');
        let index = 0;

        function show(i) {
            index = (i + slides.length) % slides.length;
            slides.forEach((s, n) => s.classList.toggle('active', n === index));
            thumbs.forEach((t, n) => t.classList.toggle('active', n === index));
            if (counter) counter.textContent = `${index + 1} / ${slides.length}`;
        }

        if (slides.length > 1) {
            prevBtn?.addEventListener('click', () => show(index - 1));
            nextBtn?.addEventListener('click', () => show(index + 1));
            thumbs.forEach((t, n) => t.addEventListener('click', () => show(n)));
        } else {
            if (prevBtn) prevBtn.hidden = true;
            if (nextBtn) nextBtn.hidden = true;
            const thumbRow = document.querySelector('.gallery-thumbs');
            if (thumbRow) thumbRow.hidden = true;
        }
        show(0);
    }
});
