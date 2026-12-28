import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { iconPath, pageOf, phoneMenu } from './theme.mjs';

const initialUi = {
  navItems: [],
  activeView: 'dash',
  pageKey: '',
  userName: 'Connecting…',
  userRole: '',
  avatarUrl: '/icon.png',
  dueCount: 0,
  actionHtml: '',
  mainHtml: '',
  syncText: 'Connecting…'
};

const Icon = ({ name }) => <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={iconPath(name)} /></svg>;

export default function App() {
  const [ui, setUi] = useState(initialUi);
  const [actionOpen, setActionOpen] = useState(false);
  const actionRef = useRef(null);
  const actionToggleRef = useRef(null);
  const dockRef = useRef(null);
  const pagesRef = useRef(null);
  const mainRef = useRef(null);

  useEffect(() => {
    window.crmUI = {
      /* Apply synchronously so the page DOM is current when legacy code restores focus after render(). */
      update: patch => flushSync(() => setUi(current => ({ ...current, ...patch }))),
      closeMenus: () => {
        pagesRef.current?.close();
        setActionOpen(false);
      }
    };

    import('./legacy.js').catch(error => {
      console.error('CRM initialization failed', error);
      setUi(current => ({ ...current, syncText: 'The CRM could not be loaded. Refresh and try again.' }));
    });

    return () => {
      delete window.crmUI;
    };
  }, []);

  useEffect(() => {
    const closeOutside = event => {
      if (actionOpen && !actionRef.current?.contains(event.target) &&
          !actionToggleRef.current?.contains(event.target)) setActionOpen(false);
    };
    const handleKeyDown = event => {
      if (event.key !== 'Escape' || !actionOpen) return;
      setActionOpen(false);
      actionToggleRef.current?.focus();
    };

    document.addEventListener('click', closeOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', closeOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [actionOpen]);

  /* Each page has its own colour; forms and side windows take it from the body. */
  useEffect(() => {
    document.body.dataset.hue = pageOf(ui.activeView).hue;
    dockRef.current?.querySelector('[aria-current=page]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [ui.activeView, ui.navItems.length]);

  /* A short arrival movement when another page opens, not on every refresh of the same page. */
  useEffect(() => {
    if (!ui.pageKey || window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    mainRef.current?.animate?.(
      [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
      { duration: 300, easing: 'cubic-bezier(.2,.8,.3,1)' }
    );
  }, [ui.pageKey]);

  const near = phoneMenu(ui.navItems.map(([key]) => key), ui.activeView);
  const link = ([key, label, href], className) => {
    const page = pageOf(key);
    return <a
      key={key}
      href={href}
      className={className}
      data-v={key}
      data-hue={page.hue}
      title={page.short ? label : undefined}
      aria-label={page.short ? label : undefined}
      aria-current={key === ui.activeView ? 'page' : undefined}
    ><i><Icon name={page.icon} /></i><span>{page.short || label}</span></a>;
  };

  return <>
    <header>
      <div className="brand-lockup">
        <img className="brand-logo" src="/spectropy-logo.png" width="2461" height="768" alt="SPECTROPY logo" />
        <span className="brand-product">CRM</span>
      </div>
      <div className="header-actions">
        <button
          id="actionToggle"
          ref={actionToggleRef}
          className="action-toggle"
          type="button"
          aria-label={`${actionOpen ? 'Close' : 'Open'} profile and alerts menu${ui.dueCount ? `, ${ui.dueCount} follow-ups due` : ''}`}
          aria-controls="actionMenu"
          aria-expanded={actionOpen}
          onClick={() => setActionOpen(open => !open)}
        >
          <img className="action-avatar" src={ui.avatarUrl || '/icon.png'} alt="" />
          <span className="who-name"><b>{ui.userName}</b>{ui.userRole && <small>{ui.userRole}</small>}</span>
          <span className="action-count" hidden={!ui.dueCount}>{ui.dueCount > 99 ? '99+' : ui.dueCount}</span>
        </button>
        <div
          id="actionMenu"
          ref={actionRef}
          className={`action-menu${actionOpen ? ' open' : ''}`}
          role="region"
          aria-label="Profile and alerts"
          aria-hidden={!actionOpen}
          dangerouslySetInnerHTML={{ __html: ui.actionHtml }}
        />
      </div>
    </header>
    <select id="me" hidden aria-hidden="true" tabIndex="-1" />
    <div id="wrap">
      {ui.navItems.length > 0 && <nav id="dock" ref={dockRef} aria-label="Main navigation">
        <div className={`dock-in${ui.navItems.length > 9 ? ' many' : ''}`}>
          {ui.navItems.map(item => link(item, near.includes(item[0]) ? 'nav-link' : 'nav-link dock-x'))}
          {ui.navItems.length > 5 && <button
            type="button"
            className="dock-more"
            aria-haspopup="dialog"
            onClick={() => {
              setActionOpen(false);
              pagesRef.current?.showModal();
            }}
          ><i><Icon name="grid" /></i><span>More</span></button>}
        </div>
      </nav>}
      <div id="stage">
        <div className="note" id="sync" aria-live="polite">{ui.syncText}</div>
        <main id="main" ref={mainRef} dangerouslySetInnerHTML={{ __html: ui.mainHtml }} />
      </div>
    </div>
    <footer>
      <div className="platform-footer"><img src="/icon.png" alt="" /><span><b>SPECTROPY CRM</b>Filling The Learning Gap</span></div>
      <div><b>Website</b><a href="https://www.spectropy.com" target="_blank" rel="noopener noreferrer">www.spectropy.com</a></div>
    </footer>
    <dialog
      id="pagesDlg"
      ref={pagesRef}
      className="drawer"
      aria-label="All pages"
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
    >
      <div className="drawer-head"><h3>All pages</h3><button type="button" aria-label="Close" onClick={() => pagesRef.current?.close()}><Icon name="close" /></button></div>
      <nav className="pages-list" aria-label="All pages">{ui.navItems.map(item => link(item))}</nav>
    </dialog>
  </>;
}
