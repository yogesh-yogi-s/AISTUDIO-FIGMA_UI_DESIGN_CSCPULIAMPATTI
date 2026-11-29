import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router';
import { CredentialsPill } from '../components/CredentialsPill';
import { Cursor } from '../components/Cursor';
import { Footer } from '../components/Footer';
import { Nav } from '../components/Nav';
import { ScrollFX } from '../motion/ScrollFX';
import { SmoothScroll, useLenis } from '../motion/SmoothScroll';

function ScrollManager() {
  const { pathname, hash } = useLocation();
  const lenis = useLenis();

  useEffect(() => {
    if (!hash) {
      if (lenis) {
        lenis.scrollTo(0, { immediate: true });
      } else {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }
      return;
    }
    let tries = 0;
    let frame = 0;
    const find = () => {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        if (lenis) {
          lenis.scrollTo(el, { offset: -84 });
        } else {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      } else if (tries++ < 30) {
        frame = requestAnimationFrame(find);
      }
    };
    find();
    return () => cancelAnimationFrame(frame);
  }, [pathname, hash, lenis]);

  return null;
}

export function Root() {
  return (
    <SmoothScroll>
      <ScrollManager />
      <ScrollFX />
      <Cursor />
      <div className="grain" aria-hidden="true" />
      <Nav />
      <Outlet />
      <Footer />
      <CredentialsPill />
    </SmoothScroll>
  );
}
