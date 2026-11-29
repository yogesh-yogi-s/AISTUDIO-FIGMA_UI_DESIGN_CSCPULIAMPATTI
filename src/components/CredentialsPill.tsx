import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { Icon } from './Icon';

export function CredentialsPill() {
  const { pathname } = useLocation();
  const isHome = pathname === '/';
  const [visible, setVisible] = useState(!isHome);
  const [expanded, setExpanded] = useState(false);
  const [pinned, setPinned] = useState(false);
  const pillRef = useRef<HTMLDivElement>(null);

  // Show on non-home routes immediately; on `/` show only once `#hero-credentials` scrolls out of view
  useEffect(() => {
    setExpanded(false);
    setPinned(false);
    if (!isHome) {
      setVisible(true);
      return;
    }

    setVisible(false);
    let observer: IntersectionObserver | null = null;
    let raf = 0;
    let tries = 0;

    const attach = () => {
      const target = document.getElementById('hero-credentials');
      if (!target) {
        if (tries++ < 45) raf = requestAnimationFrame(attach);
        return;
      }
      observer = new IntersectionObserver(
        ([entry]) => {
          setVisible(!entry.isIntersecting);
        },
        { threshold: 0.05 },
      );
      observer.observe(target);
    };

    attach();
    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
    };
  }, [isHome, pathname]);

  // Collapse on Escape or outside click/tap
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpanded(false);
        setPinned(false);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (pillRef.current && !pillRef.current.contains(e.target as Node)) {
        setExpanded(false);
        setPinned(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [expanded]);

  const onEnter = () => {
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      setExpanded(true);
    }
  };

  const onLeave = () => {
    if (!pinned && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      setExpanded(false);
    }
  };

  const onClick = () => {
    setPinned((prev) => {
      const next = !prev;
      setExpanded(next);
      return next;
    });
  };

  return (
    <div
      ref={pillRef}
      className={`cred-pill-wrap ${visible ? 'is-visible' : ''} ${expanded ? 'is-expanded' : ''}`}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
    >
      <button
        type="button"
        className="cred-pill"
        aria-expanded={expanded}
        aria-label="ISO 9001:2015 Approved and Recognized Certification details"
        onClick={onClick}
        onFocus={() => setExpanded(true)}
        onBlur={(e) => {
          if (!pinned && !pillRef.current?.contains(e.relatedTarget as Node)) {
            setExpanded(false);
          }
        }}
      >
        <span className="cred-icons" aria-hidden="true">
          <Icon name="award" size={14} />
          <Icon name="verified" size={14} />
        </span>
        <span className="cred-body">
          <span className="cred-compact">
            <span className="cred-short-desktop">ISO 9001:2015 · Recognized</span>
            <span className="cred-short-mobile">ISO</span>
          </span>
          <span className="cred-detail" aria-hidden={!expanded}>
            <strong>ISO 9001:2015 Approved</strong>
            <span>Recognized Certification — valid for government &amp; private sectors</span>
          </span>
        </span>
      </button>
    </div>
  );
}
