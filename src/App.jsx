import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

const initialUi = {
  navItems: [],
  activeView: 'dash',
  userName: 'Connecting…',
  avatarUrl: '/icon.png',
  dueCount: 0,
  actionHtml: '',
  mainHtml: '',
  syncText: 'Connecting…'
};

export default function App() {
  const [ui, setUi] = useState(initialUi);
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width:760px)').matches);
  const [navOpen, setNavOpen] = useState(false);
  const [actionOpen, setActionOpen] = useState(false);
  const navRef = useRef(null);
  const navToggleRef = useRef(null);
  const actionRef = useRef(null);
  const actionToggleRef = useRef(null);

  useEffect(() => {
    window.crmUI = {
      /* Apply synchronously so the page DOM is current when legacy code restores focus after render(). */
      update: patch => flushSync(() => setUi(current => ({ ...current, ...patch }))),
      closeMenus: () => {
        setNavOpen(false);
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
      if (navOpen && !navRef.current?.contains(event.target) &&
          !navToggleRef.current?.contains(event.target)) setNavOpen(false);
      if (actionOpen && !actionRef.current?.contains(event.target) &&
          !actionToggleRef.current?.contains(event.target)) setActionOpen(false);
    };
    const handleKeyDown = event => {
      if (event.key !== 'Escape') return;
      if (actionOpen) {
        setActionOpen(false);
        actionToggleRef.current?.focus();
      } else if (navOpen) {
        setNavOpen(false);
        navToggleRef.current?.focus();
      }
    };
    const updateViewport = () => {
      const isMobile = window.matchMedia('(max-width:760px)').matches;
      setMobile(isMobile);
      if (!isMobile) setNavOpen(false);
    };

    document.addEventListener('click', closeOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updateViewport);
    return () => {
      document.removeEventListener('click', closeOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updateViewport);
    };
  }, [actionOpen, navOpen]);

  const navVisible = !mobile || navOpen;
  return <>
    <header>
      <div className="brand-lockup">
        <img className="brand-logo" src="/spectropy-logo.png" alt="SPECTROPY logo" />
        <span className="brand-product">CRM</span>
      </div>
      <button
        id="navToggle"
        ref={navToggleRef}
        className="menu-toggle nav-toggle"
        type="button"
        aria-label={navOpen ? 'Close navigation' : 'Open navigation'}
        aria-controls="nav"
        aria-expanded={mobile && navOpen}
        onClick={() => {
          setNavOpen(open => !open);
          setActionOpen(false);
        }}
      ><span /><span /><span /></button>
      <div className="header-actions">
        <button
          id="actionToggle"
          ref={actionToggleRef}
          className="action-toggle"
          type="button"
          aria-label={actionOpen ? 'Close profile and alerts menu' : 'Open profile and alerts menu'}
          aria-controls="actionMenu"
          aria-expanded={actionOpen}
          onClick={() => {
            setActionOpen(open => !open);
            setNavOpen(false);
          }}
        >
          <img className="action-avatar" src={ui.avatarUrl || '/icon.png'} alt={`${ui.userName} profile picture`} />
          <span className="who-name">{ui.userName}</span>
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
    <nav
      id="nav"
      ref={navRef}
      className={mobile && navOpen ? 'open' : ''}
      aria-label="Main navigation"
      aria-hidden={!navVisible}
    >
      {ui.navItems.map(([key, label, href]) => <a
        key={key}
        href={href}
        className="nav-link"
        data-v={key}
        aria-current={key === ui.activeView ? 'page' : false}
        onClick={() => {
          if (mobile) setNavOpen(false);
          setActionOpen(false);
        }}
      >{label}</a>)}
    </nav>
    <div className="note" id="sync" aria-live="polite">{ui.syncText}</div>
    <main id="main" dangerouslySetInnerHTML={{ __html: ui.mainHtml }} />
  </>;
}
