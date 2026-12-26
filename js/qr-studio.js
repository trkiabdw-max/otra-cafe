/**
 * OTRA (أوترا) — Branded QR Code Studio
 * Generates Table Menu QR codes (?table=X) and Takeaway Pager QR codes (?order_id=X)
 * using qrcode.js, plus exports high-resolution branded OTRA PNG cards for printing.
 */

window.OTRA_QR = (() => {
  function getBaseUrl() {
    const override = (window.OTRA_CONFIG && window.OTRA_CONFIG.PUBLIC_BASE_URL) || '';
    if (override.trim()) return override.replace(/\/$/, '');
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    return url.toString();
  }

  function buildTableUrl(tableNumber) {
    const url = new URL(getBaseUrl());
    url.searchParams.set('table', String(tableNumber));
    return url.toString();
  }

  function buildPagerUrl(orderNumberOrId) {
    const url = new URL(getBaseUrl());
    url.searchParams.set('order_id', String(orderNumberOrId));
    return url.toString();
  }

  function renderQr(containerEl, text, size = 180, darkColor = '#14110F', lightColor = '#FFFDFB') {
    if (!containerEl) return null;
    containerEl.innerHTML = '';

    if (typeof window.QRCode === 'function') {
      return new window.QRCode(containerEl, {
        text,
        width: size,
        height: size,
        colorDark: darkColor,
        colorLight: lightColor,
        correctLevel: window.QRCode.CorrectLevel.H,
      });
    }

    // Fallback SVG message if CDN was blocked
    containerEl.innerHTML = `<div class="p-4 text-xs text-center rounded-xl border border-[var(--border)] bg-[var(--bg-surface)]">QR library loading…<br/><span class="break-all opacity-75">${text}</span></div>`;
    return null;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /**
   * Draws a high-resolution print-ready branded OTRA card PNG containing the QR canvas
   */
  async function downloadBrandedCard({ qrContainer, titleEn, titleAr, badgeText, subtitleAr, subtitleEn, filename }) {
    const canvas = document.createElement('canvas');
    const W = 900;
    const H = 1220;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Warm espresso matte card backdrop
    ctx.fillStyle = '#14110F';
    roundRect(ctx, 0, 0, W, H, 48);
    ctx.fill();

    // Subtle warm radial glow behind QR
    const grad = ctx.createRadialGradient(W / 2, 520, 40, W / 2, 520, 460);
    grad.addColorStop(0, 'rgba(200, 125, 85, 0.22)');
    grad.addColorStop(1, 'rgba(20, 17, 15, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Fine copper outer frame
    ctx.strokeStyle = 'rgba(200, 125, 85, 0.42)';
    ctx.lineWidth = 3;
    roundRect(ctx, 36, 36, W - 72, H - 72, 34);
    ctx.stroke();

    // Top wordmark
    ctx.fillStyle = '#F7F3EE';
    ctx.textAlign = 'center';
    ctx.font = '700 68px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('OTRA', W / 2, 148);

    ctx.fillStyle = '#C87D55';
    ctx.font = '500 28px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('أوترا · قهوة مختصة', W / 2, 198);

    // Divider line
    ctx.strokeStyle = 'rgba(247, 243, 238, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 90, 236);
    ctx.lineTo(W / 2 + 90, 236);
    ctx.stroke();

    // Cream QR pedestal
    const qrBoxSize = 510;
    const qrBoxX = (W - qrBoxSize) / 2;
    const qrBoxY = 286;
    ctx.fillStyle = '#FFFDFB';
    roundRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 36);
    ctx.fill();

    // Copy rendered QR canvas/img from DOM
    const sourceCanvas = qrContainer ? qrContainer.querySelector('canvas') : null;
    const sourceImg = qrContainer ? qrContainer.querySelector('img') : null;

    if (sourceCanvas) {
      ctx.drawImage(sourceCanvas, qrBoxX + 42, qrBoxY + 42, qrBoxSize - 84, qrBoxSize - 84);
    } else if (sourceImg && sourceImg.complete) {
      ctx.drawImage(sourceImg, qrBoxX + 42, qrBoxY + 42, qrBoxSize - 84, qrBoxSize - 84);
    }

    // Copper badge pill
    const pillW = 320;
    const pillH = 68;
    const pillX = (W - pillW) / 2;
    const pillY = 856;
    ctx.fillStyle = '#C87D55';
    roundRect(ctx, pillX, pillY, pillW, pillH, 34);
    ctx.fill();

    ctx.fillStyle = '#FFFDFB';
    ctx.font = '700 32px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(badgeText, W / 2, pillY + 46);

    // Bilingual instructions
    ctx.fillStyle = '#F7F3EE';
    ctx.font = '600 34px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(titleAr, W / 2, 994);

    ctx.fillStyle = '#C8BEB4';
    ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(titleEn, W / 2, 1038);

    ctx.fillStyle = '#93877D';
    ctx.font = '400 22px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(subtitleAr || 'امسح الرمز لتصفح القائمة ومتابعة طلبك لحظياً', W / 2, 1106);

    if (subtitleEn) {
      ctx.font = '400 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(subtitleEn, W / 2, 1140);
    }

    // Download PNG
    const link = document.createElement('a');
    link.download = filename || 'otra-qr-card.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  return {
    buildTableUrl,
    buildPagerUrl,
    renderQr,
    downloadBrandedCard,
  };
})();
