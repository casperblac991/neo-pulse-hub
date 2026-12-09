(() => {
  'use strict';

  const slots = Array.from(document.querySelectorAll('[data-cpagrip-offers]'));
  if (!slots.length || window.__cpagripOffersStarted) return;
  window.__cpagripOffersStarted = true;

  const lang = (document.body?.dataset.lang || document.documentElement.lang || 'ar').split('-')[0].toLowerCase();
  const copy = {
    ar: { load: 'اعرض العروض المناسبة لبلدك', privacy: 'بالضغط، يرسل متصفحك طلبًا إلى CPAGrip مع بيانات تقنية مثل عنوان IP ونوع المتصفح لتحديد العروض المناسبة لموقعك. يُستخدم معرّف عشوائي غير شخصي لإسناد التحويلات.', loading: 'جارٍ تحميل العروض…', empty: 'لا توجد عروض متاحة حاليًا لهذا الموقع الجغرافي.', error: 'تعذّر تحميل العروض. أعد تحميل الصفحة وحاول مرة أخرى.', action: 'اعرف تفاصيل العرض', note: 'العرض من جهة خارجية وقد يتطلب تسجيلًا أو إكمال خطوات. راجع الشروط قبل المتابعة.', complete: 'تم تأكيد إكمال عرض. شكرًا لك!' },
    en: { load: 'Show offers for my location', privacy: 'By clicking, your browser requests offers from CPAGrip. Technical data such as your IP address and browser type may be sent to match offers to your location. A random, non-personal ID is used for conversion attribution.', loading: 'Loading offers…', empty: 'No offers are available for your location right now.', error: 'Offers could not be loaded. Reload the page and try again.', action: 'View offer details', note: 'Third-party offers may require registration or additional steps. Review the terms before continuing.', complete: 'Offer completion confirmed. Thank you!' },
    fr: { load: 'Afficher les offres pour ma région', privacy: 'En cliquant, votre navigateur demande des offres à CPAGrip. Des données techniques comme votre adresse IP et votre navigateur peuvent être envoyées pour adapter les offres à votre région. Un identifiant aléatoire non personnel sert à attribuer les conversions.', loading: 'Chargement des offres…', empty: 'Aucune offre n’est disponible pour votre région actuellement.', error: 'Impossible de charger les offres. Rechargez la page et réessayez.', action: 'Voir les détails', note: 'Les offres de tiers peuvent nécessiter une inscription ou d’autres étapes. Consultez les conditions avant de continuer.', complete: 'La réalisation de l’offre est confirmée. Merci !' },
    es: { load: 'Mostrar ofertas para mi ubicación', privacy: 'Al hacer clic, tu navegador solicita ofertas a CPAGrip. Se pueden enviar datos técnicos como tu IP y navegador para adaptar las ofertas a tu ubicación. Se usa un identificador aleatorio no personal para atribuir conversiones.', loading: 'Cargando ofertas…', empty: 'No hay ofertas disponibles para tu ubicación en este momento.', error: 'No se pudieron cargar las ofertas. Recarga la página e inténtalo de nuevo.', action: 'Ver detalles de la oferta', note: 'Las ofertas de terceros pueden requerir registro u otros pasos. Revisa las condiciones antes de continuar.', complete: 'Se confirmó la finalización de la oferta. ¡Gracias!' }
  };
  const text = copy[lang] || copy.ar;
  const callbackName = 'cpagripOffersFeedCallback';
  const apiOrigin = 'https://www.neo-pulse-hub.it.com';
  let requested = false;
  let resolved = false;
  let timer;
  let script;
  let pollTimer;
  let pollStartedAt = 0;
  let sequenceCursor = 0;
  let pollInFlight = false;
  let trackingId = '';

  function showMessage(message) {
    slots.forEach((slot) => {
      slot.setAttribute('aria-live', 'polite');
      slot.textContent = message;
    });
  }

  function makeTrackingId() {
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    return 'nph_' + Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  function getToast() {
    let toast = document.getElementById('cpagrip-completion-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'cpagrip-completion-toast';
      toast.className = 'cpagrip-completion-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      toast.setAttribute('aria-atomic', 'true');
      document.body.appendChild(toast);
    }
    return toast;
  }

  function showCompletionToast() {
    const toast = getToast();
    toast.textContent = text.complete;
    toast.classList.add('is-visible');
    window.clearTimeout(toast.dismissTimer);
    toast.dismissTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 6000);
  }

  function safeOfferUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' ? url.href : null;
    } catch {
      return null;
    }
  }

  function renderOffers(payload) {
    if (!payload || !Array.isArray(payload.offers)) {
      showMessage(text.error);
      return;
    }

    const offers = payload.offers.filter((offer) => offer && safeOfferUrl(offer.offerlink));
    if (!offers.length) {
      showMessage(text.empty);
      return;
    }

    slots.forEach((slot) => {
      const grid = document.createElement('div');
      grid.className = 'cpagrip-offer-grid';
      offers.forEach((offer) => {
        const card = document.createElement('article');
        card.className = 'cpagrip-offer-card';
        if (typeof offer.category === 'string' && offer.category.trim()) {
          const category = document.createElement('span');
          category.className = 'cpagrip-offer-category';
          category.textContent = offer.category.trim();
          card.appendChild(category);
        }
        const title = document.createElement('h3');
        title.textContent = typeof offer.title === 'string' && offer.title.trim() ? offer.title.trim() : text.action;
        card.appendChild(title);
        if (typeof offer.description === 'string' && offer.description.trim()) {
          const description = document.createElement('p');
          description.textContent = offer.description.trim();
          card.appendChild(description);
        }
        const note = document.createElement('p');
        note.className = 'cpagrip-offer-note';
        note.textContent = text.note;
        card.appendChild(note);
        const link = document.createElement('a');
        link.className = 'cpagrip-offer-action';
        link.href = safeOfferUrl(offer.offerlink);
        link.target = '_blank';
        link.rel = 'sponsored nofollow noopener noreferrer';
        link.textContent = text.action;
        card.appendChild(link);
        grid.appendChild(card);
      });
      slot.replaceChildren(grid);
    });
    return true;
  }

  async function pollStatus() {
    if (pollInFlight || Date.now() - pollStartedAt >= 30 * 60 * 1000) {
      if (Date.now() - pollStartedAt >= 30 * 60 * 1000) window.clearInterval(pollTimer);
      return;
    }
    pollInFlight = true;
    try {
      const statusUrl = new URL('/api/cpagrip/status', apiOrigin);
      statusUrl.searchParams.set('tracking_id', trackingId);
      statusUrl.searchParams.set('after', String(sequenceCursor));
      const response = await fetch(statusUrl.toString(), { method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store' });
      if (!response.ok) return;
      const result = await response.json();
      if (!result || !Array.isArray(result.events)) return;
      result.events
        .filter((event) => event && Number.isSafeInteger(event.sequence) && event.sequence > sequenceCursor)
        .sort((a, b) => a.sequence - b.sequence)
        .forEach((event) => {
          sequenceCursor = event.sequence;
          showCompletionToast();
        });
    } catch {
      // Transient network failures must not interrupt offer browsing.
    } finally {
      pollInFlight = false;
    }
  }

  function startPolling(registered) {
    if (!registered || pollTimer) return;
    pollStartedAt = Date.now();
    pollStatus();
    pollTimer = window.setInterval(pollStatus, 5000);
  }

  function finish(payload, failed = false, registrationPromise) {
    if (resolved) return;
    resolved = true;
    window.clearTimeout(timer);
    const rendered = failed ? (showMessage(text.error), false) : renderOffers(payload);
    if (rendered && registrationPromise) registrationPromise.then(startPolling);
    if (script) script.remove();
    try { delete window[callbackName]; } catch { window[callbackName] = undefined; }
  }

  function loadOffers() {
    if (requested) return;
    requested = true;
    showMessage(text.loading);
    trackingId = makeTrackingId();
    const registerUrl = new URL('/api/cpagrip/register', apiOrigin);
    registerUrl.searchParams.set('tracking_id', trackingId);
    const registrationPromise = fetch(registerUrl.toString(), { method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store' })
      .then((response) => response.status === 204)
      .catch(() => false);

    window[callbackName] = (payload) => finish(payload, false, registrationPromise);
    const feed = new URL('https://www.cpagrip.com/common/offer_feed_json.php');
    feed.searchParams.set('user_id', '2568755');
    feed.searchParams.set('pubkey', 'de3ee28d2973bb7822cd4bdd93acfa1e');
    feed.searchParams.set('tracking_id', trackingId);
    feed.searchParams.set('callback', callbackName);
    script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'strict-origin-when-cross-origin';
    script.src = feed.toString();
    script.onerror = () => finish(null, true, registrationPromise);
    document.head.appendChild(script);
    timer = window.setTimeout(() => finish(null, true, registrationPromise), 15000);
  }

  slots.forEach((slot) => {
    const button = slot.querySelector('[data-cpagrip-load]');
    const privacyNote = slot.querySelector('[data-cpagrip-privacy]');
    if (button) {
      button.textContent = text.load;
      button.addEventListener('click', loadOffers, { once: true });
    }
    if (privacyNote) privacyNote.textContent = text.privacy;
  });
})();
