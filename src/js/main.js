import { createIcons, Menu, UserRound, Bell } from 'lucide';
import { animate, stagger } from 'motion';
import screens from '../../screens.json';
import { $, $$, bind, dialog, element, primaryClass } from './components/ui.js';
import { readState, updateState } from './services/demo-store.js';

export function route(slug, query = {}) {
  const screen = screens.find(item => item.slug === slug);
  if (!screen) throw new Error('Unknown Teamfolio screen: '+slug);
  const url = new URL('../'+screen.group+'/'+slug+'.html', location.href);
  url.search = new URLSearchParams(query);
  return url.href;
}

export function go(slug, query) {
  location.assign(route(slug, query));
}

export function dashboard(role = readState().role) {
  if (role === 'Student Leader') return 'leader-dashboard';
  if (role === 'Professor / Teacher') return 'professor-dashboard';
  return matchMedia('(max-width: 600px)').matches ? 'mobile-student-dashboard' : 'student-dashboard';
}

function button(label, icon, className = '') {
  const control = element('button', '', 'teamfolio-icon-button '+className);
  control.type = 'button';
  control.setAttribute('aria-label', label);
  const glyph = element('i');
  glyph.dataset.lucide = icon;
  control.append(glyph);
  return control;
}

function themeToggle() {
  const control = element('button', '', 'teamfolio-theme-toggle');
  const handle = element('span', '', 'teamfolio-theme-handle');
  const icon = element('span', 'light_mode', 'material-symbols-outlined teamfolio-theme-icon');
  icon.setAttribute('aria-hidden', 'true');
  handle.append(icon);
  control.type = 'button';
  control.dataset.themeToggle = '';
  control.setAttribute('aria-pressed', 'false');
  control.append(handle);
  return control;
}

function updateThemeToggle(control, theme, shouldAnimate = true) {
  const dark = theme === 'dark';
  const handle = $('.teamfolio-theme-handle', control);
  control.dataset.theme = theme;
  control.setAttribute('aria-pressed', String(dark));
  control.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  $('.teamfolio-theme-icon', control).textContent = dark ? 'dark_mode' : 'light_mode';
  if (shouldAnimate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    animate(handle, { x: dark ? 28 : 0 }, { type: 'spring', visualDuration: 0.2, bounce: 0.2 });
  } else handle.style.transform = `translateX(${dark ? 28 : 0}px)`;
}

function links(options) {
  const list = element('ul');
  for (const [label, slug, query] of options) {
    const row = element('li');
    const anchor = element('a', label);
    anchor.href = route(slug, query);
    row.append(anchor);
    list.append(row);
  }
  return list;
}

function wireSearch(search) {
  const parent = search.parentElement;
  const form = element('form', '', parent.className);
  form.setAttribute('role', 'search');
  parent.replaceWith(form);
  form.append(...parent.childNodes);
  search.required = true;
  form.addEventListener('submit', event => {
    event.preventDefault();
    const query = search.value.trim();
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    const options = screens.filter(item => terms.every(word => item.title.toLowerCase().includes(word)))
      .map(item => [item.title.replace(/^\d+\.\s*/, ''), item.slug]);
    for (const heading of $$('main h2, main h3')) {
      const title = heading.textContent.trim();
      if (heading.checkVisibility() && terms.every(word => title.toLowerCase().includes(word))) {
        heading.id ||= 'search-match-'+options.length;
        options.push([title, document.documentElement.dataset.screen]);
      }
    }
    if (!options.length) {
      dialog('Search Teamfolio', 'No matching screens or visible headings for “'+query+'”.');
      return;
    }
    const list = links(options);
    const local = $$('main [id^="search-match-"]').filter(el => el.checkVisibility());
    for (const anchor of $$('a', list)) {
      const match = local.find(el => el.textContent.trim() === anchor.textContent);
      if (match) anchor.hash = match.id;
    }
    dialog('Search results', list);
  });
}

function wirePageTransitions(main) {
  if (main.dataset.pageTransitions === 'true') return;
  main.dataset.pageTransitions = 'true';
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sections = [...main.children].filter((child) => child instanceof HTMLElement);

  if (!reduceMotion) {
    animate(sections, { opacity: [0, 1], y: [10, 0] }, { duration: 0.22, delay: stagger(0.035), ease: 'ease-out' });
  }

  for (const anchor of $$('a[href]')) {
    anchor.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      const destination = new URL(anchor.href, location.href);
      if (destination.origin !== location.origin || destination.pathname === location.pathname && destination.search === location.search) return;
      event.preventDefault();
      if (reduceMotion) {
        location.assign(destination.href);
        return;
      }
      animate(main, { opacity: [1, 0], y: [0, -8] }, { duration: 0.16, ease: 'ease-out' }).finished.then(() => location.assign(destination.href));
    });
  }
}

function initializeShell(slug) {
  const sidebar = $('.min-h-screen > aside');
  if (!sidebar || sidebar.nextElementSibling?.tagName !== 'DIV') return;
  const header = $('header', sidebar.nextElementSibling);
  if (!header) return;
  sidebar.parentElement.classList.add('teamfolio-shell');
  sidebar.id ||= 'workspace-navigation';
  const projectContext = header.firstElementChild;
  if (projectContext?.textContent.includes('Smart Campus Management System')) {
    projectContext.classList.add('teamfolio-project-context');
    const navigation = $('nav', sidebar);
    navigation?.parentElement?.insertBefore(projectContext, navigation);
  }
  const tools = element('div', '', 'teamfolio-quick-controls');
  const menu = button('Workspace navigation', 'menu', 'teamfolio-mobile-menu teamfolio-nav-toggle');
  const scrim = element('button', '', 'teamfolio-nav-scrim');
  scrim.type = 'button';
  scrim.setAttribute('aria-label', 'Close workspace navigation');
  scrim.hidden = true;
  sidebar.parentElement.append(scrim);
  header.firstElementChild?.prepend(menu);
  let desktopSidebarVisible = true;
  let sidebarAnimation;
  const navLinks = $$('nav a', sidebar);
  const animateNavigationItems = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    animate(navLinks, { opacity: [0, 1], y: [8, 0] }, { duration: 0.18, delay: stagger(0.035), ease: 'ease-out' });
  };
  menu.setAttribute('aria-controls', sidebar.id);
  menu.setAttribute('aria-expanded', 'false');
  const closeMenu = () => {
    if (!('open' in sidebar.dataset)) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    sidebarAnimation?.stop();
    const finish = () => {
      delete sidebar.dataset.open;
      menu.setAttribute('aria-expanded', 'false');
      scrim.hidden = true;
      sidebar.style.removeProperty('transform');
      sidebar.style.removeProperty('opacity');
      scrim.style.removeProperty('opacity');
    };
    if (reduceMotion) finish();
    else {
      const sidebarExit = animate(sidebar, { opacity: [1, 0], clipPath: ['circle(150% at 0 0)', 'circle(0% at 0 0)'] }, { duration: 0.2, ease: 'ease-out' });
      sidebarAnimation = sidebarExit;
      animate(scrim, { opacity: [1, 0] }, { duration: 0.16, ease: 'ease-out' });
      sidebarExit.finished.then(finish);
    }
  };
  bind(scrim, closeMenu);
  bind(menu, () => {
    if (window.matchMedia('(min-width: 1024px)').matches) {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      sidebarAnimation?.stop();
      if (!desktopSidebarVisible) {
        desktopSidebarVisible = true;
        delete sidebar.parentElement.dataset.navCollapsed;
        menu.setAttribute('aria-label', 'Hide workspace navigation');
        menu.setAttribute('aria-expanded', 'true');
        sidebar.style.removeProperty('opacity');
        sidebar.style.removeProperty('transform');
        if (!reduceMotion) {
          sidebarAnimation = animate(sidebar, { opacity: [0, 1], clipPath: ['circle(0% at 0 0)', 'circle(150% at 0 0)'] }, { duration: 0.22, ease: 'ease-out' });
          animateNavigationItems();
        }
      } else {
        desktopSidebarVisible = false;
        menu.setAttribute('aria-label', 'Show workspace navigation');
        menu.setAttribute('aria-expanded', 'false');
        sidebar.parentElement.dataset.navCollapsed = '';
        if (!reduceMotion) sidebarAnimation = animate(sidebar, { opacity: [1, 0], clipPath: ['circle(150% at 0 0)', 'circle(0% at 0 0)'] }, { duration: 0.2, ease: 'ease-out' });
      }
      return;
    }
    if ('open' in sidebar.dataset) closeMenu();
    else {
      sidebar.dataset.open = '';
      menu.setAttribute('aria-expanded', 'true');
      scrim.hidden = false;
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        sidebarAnimation = animate(sidebar, { opacity: [0, 1], clipPath: ['circle(0% at 0 0)', 'circle(150% at 0 0)'] }, { duration: 0.22, ease: 'ease-out' });
        animate(scrim, { opacity: [0, 1] }, { duration: 0.18, ease: 'ease-out' });
        animateNavigationItems();
      }
      navLinks[0]?.focus();
    }
  });
  menu.setAttribute('aria-label', 'Hide workspace navigation');
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && 'open' in sidebar.dataset) {
      closeMenu();
      menu.focus();
    }
  });
  for (const link of navLinks) link.addEventListener('click', closeMenu);
  const profile = button('Account and project menu', 'user-round');
  const theme = themeToggle();
  updateThemeToggle(theme, readState().theme ?? 'light', false);
  bind(theme, () => {
    const nextTheme = readState().theme === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', nextTheme === 'dark');
    updateState({ theme: nextTheme });
    updateThemeToggle(theme, nextTheme);
  });
  bind(profile, () => {
    const role = readState().role;
    const options = [['Workspace', dashboard(role)], ['Notifications', 'notifications'], ['Settings', 'settings']];
    if (role === 'Student Leader' || ['leader-dashboard','project-completion','archived-projects'].includes(slug)) {
      options.push(['Project completion', 'project-completion'], ['Archived projects', 'archived-projects']);
    }
    options.push(['Switch demo role', 'role-selection']);
    dialog('Account and workspace', links(options));
  });
  const notification = $('button[aria-label^="Notifications"]', header);
  bind(notification, () => go('notifications'));
  if (!notification && !$('a[aria-label^="Notifications"]', header)) {
    const bell = button('Notifications', 'bell');
    bind(bell, () => go('notifications'));
    tools.append(bell);
  }
  tools.append(theme, profile);
  header.append(tools);
  const search = $('input[type=search]', header);
  if (search) wireSearch(search);
  const nav = $('nav', sidebar);
  if (nav) nav.setAttribute('aria-label', 'Workspace');
  if (['notifications','settings'].includes(slug) && readState().role && nav) {
    const home = $('a[href*="student-dashboard"]', nav);
    if (home) home.href = route(dashboard());
  }
  createIcons({ icons: { Menu, UserRound, Bell }, attrs: { 'aria-hidden': 'true' }, root: sidebar.parentElement });
}

export function initializeScreen(slug) {
  document.documentElement.classList.toggle('dark', readState().theme === 'dark');
  const main = $('main');
  if (main) {
    main.id ||= 'main-content';
    const skip = element('a', 'Skip to main content', 'teamfolio-skip');
    skip.href = '#'+main.id;
    main.tabIndex = -1;
    document.body.prepend(skip);
    if (slug !== 'splash-screen') wirePageTransitions(main);
  }
  for (const anchor of $$('a[href="#"]')) {
    if (anchor.textContent.includes('Contributions')) anchor.href = route('contribution-dashboard');
  }
  for (const table of $$('table')) {
    if (table.parentElement.className.includes('overflow-x')) continue;
    const region = element('div', '', 'teamfolio-table');
    region.setAttribute('role', 'region');
    region.setAttribute('aria-label', 'Scrollable table');
    region.tabIndex = 0;
    table.replaceWith(region);
    region.append(table);
  }
  initializeShell(slug);
  for (const link of $$('nav a[href]')) {
    if (link.pathname === location.pathname) link.setAttribute('aria-current', 'page');
  }
  const activeLink = $('nav a[aria-current="page"]');
  if (activeLink && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    animate(activeLink, { opacity: [0.7, 1], x: [-4, 0] }, { duration: 0.2, ease: 'ease-out' });
  }
  for (const action of $$('button:not([aria-label])')) {
    if (!action.textContent.trim()) action.setAttribute('aria-label', 'Action');
  }
}

