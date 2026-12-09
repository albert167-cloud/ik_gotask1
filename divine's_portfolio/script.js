const revealTargets = document.querySelectorAll('.project-card, .about-heading, .about-content, .timeline article, .contact h2, .contact-link');

revealTargets.forEach((element) => element.classList.add('reveal'));

const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

revealTargets.forEach((element) => revealObserver.observe(element));

const nav = document.querySelector('.nav');
const progress = document.querySelector('.scroll-progress span');

const updateScrollState = () => {
  const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
  const scrollProgress = scrollableHeight > 0 ? window.scrollY / scrollableHeight : 0;

  if (progress) progress.style.transform = `scaleX(${scrollProgress})`;

  if (nav) {
    const isScrolled = window.scrollY > 120;
    nav.style.position = isScrolled ? 'fixed' : 'absolute';
    nav.classList.toggle('scrolled', isScrolled);
  }
};

window.addEventListener('scroll', updateScrollState, { passive: true });
updateScrollState();

const sectionLinks = document.querySelectorAll('.nav-links a[href^="#"]');
const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;

    sectionLinks.forEach((link) => {
      const isCurrent = link.hash === `#${entry.target.id}`;
      if (isCurrent) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  });
}, { rootMargin: '-35% 0px -55% 0px' });

sectionLinks.forEach((link) => {
  const section = document.querySelector(link.hash);
  if (section) sectionObserver.observe(section);
});

const portrait = document.querySelector('.portrait');
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

if (portrait && !prefersReducedMotion.matches) {
  portrait.addEventListener('pointermove', (event) => {
    const bounds = portrait.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    portrait.style.setProperty('--tilt-x', `${-y * 4}deg`);
    portrait.style.setProperty('--tilt-y', `${x * 4}deg`);
  });

  portrait.addEventListener('pointerleave', () => {
    portrait.style.setProperty('--tilt-x', '0deg');
    portrait.style.setProperty('--tilt-y', '0deg');
  });
}
