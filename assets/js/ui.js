// Page chrome: scroll progress, section dots, card tilt.
const items = [['hero', 'Home'], ['products', 'Materials'], ['gallery', 'Gallery'], ['build', 'Ghar Banta Dekhein'], ['areas', 'Delivery'], ['why', 'Why Us'], ['order', 'Order'], ['contact', 'Contact']]
  .filter(([id]) => document.getElementById(id));

const bar = document.createElement('div');
bar.className = 'jx-progress';
const rail = document.createElement('nav');
rail.className = 'jx-rail';
rail.setAttribute('aria-label', 'Page sections');
rail.innerHTML = items.map(([id, name]) => `<a href="#${id}"><span>${name}</span><i></i></a>`).join('');
const chip = document.createElement('div');
chip.className = 'jx-chip';
document.body.append(bar, rail, chip);

const update = () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  let now = 0;
  items.forEach(([id], i) => { if (document.getElementById(id).getBoundingClientRect().top < innerHeight * 0.5) now = i; });
  [...rail.children].forEach((a, i) => a.classList.toggle('on', i === now));
  chip.innerHTML = `<b>${String(now + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}</b> ${items[now][1]}`;
};
addEventListener('scroll', update, { passive: true });
addEventListener('resize', update);
update();

if (matchMedia('(hover: hover)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.querySelectorAll('.product-card,.why-benefit-card,.area-hub-card').forEach((c) => {
    c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      c.style.transform = `perspective(900px) rotateY(${((e.clientX - r.left) / r.width - 0.5) * 9}deg) rotateX(${(0.5 - (e.clientY - r.top) / r.height) * 7}deg) translateY(-6px)`;
    });
    c.addEventListener('pointerleave', () => { c.style.transform = ''; });
  });
}
