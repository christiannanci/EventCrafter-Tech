import { useEffect } from 'react';

// Lien direct (?booking=ID) : fait defiler jusqu'a l'element #booking-ID et le met en evidence.
export function useFocusFromUrl(param, ready, dep) {
  useEffect(() => {
    if (!ready || typeof window === 'undefined') return;
    const id = new URLSearchParams(window.location.search).get(param);
    if (!id) return;
    const t = setTimeout(() => {
      const el = document.getElementById(`${param}-${id}`);
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ring-2', 'ring-rose-500');
    }, 250);
    return () => clearTimeout(t);
  }, [ready, dep]);
}
