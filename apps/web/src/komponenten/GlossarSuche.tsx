import { useNavigate } from '@tanstack/react-router';
import { useId, useState } from 'react';
import { knopfUmriss } from './knopf.ts';

/** Suchfeld, das ins Glossar führt (Akademie, Mentor-Panel). */
export function GlossarSuche({ beschriftung = 'Begriff oder Abkürzung suchen' }: { beschriftung?: string }) {
  const id = useId();
  const navigate = useNavigate();
  const [suche, setSuche] = useState('');
  return (
    <form
      className="mt-2 flex max-w-md flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const q = suche.trim();
        void navigate({ to: '/glossar', search: q ? { suche: q } : {} });
      }}
    >
      <label htmlFor={id} className="w-full font-medium">
        {beschriftung}
      </label>
      <input
        id={id}
        type="search"
        value={suche}
        onChange={(e) => setSuche(e.target.value)}
        className="min-h-11 min-w-0 flex-1 rounded-bedien border border-border-control bg-raised px-3"
      />
      <button type="submit" className={knopfUmriss}>
        Suchen
      </button>
    </form>
  );
}
