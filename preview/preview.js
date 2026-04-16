document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-progress]").forEach(track => {
    const fill = track.querySelector(".preview-progress-fill");
    const value = Number(track.getAttribute("data-progress") || 0);
    if (fill) fill.style.width = `${Math.max(0, Math.min(100, value))}%`;
  });

  document.querySelectorAll("[data-now]").forEach(node => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    node.textContent = `${year}年${month}月${day}日`;
  });

  document.querySelectorAll("[data-count]").forEach(node => {
    const target = Number(node.getAttribute("data-count") || 0);
    const duration = 900;
    const start = performance.now();

    const step = now => {
      const progress = Math.min(1, (now - start) / duration);
      const value = Math.round(target * (1 - Math.pow(1 - progress, 3)));
      node.textContent = `${value}`;
      if (progress < 1) requestAnimationFrame(step);
    };

    requestAnimationFrame(step);
  });
});
