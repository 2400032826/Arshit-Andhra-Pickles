import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

interface Crumb {
  label: string;
  to?: string;
}

export const Breadcrumbs: React.FC<{ items: Crumb[] }> = ({ items }) => (
  <nav aria-label="Breadcrumb" className="mb-5">
    <ol className="flex flex-wrap items-center gap-1.5 text-sm text-ink-600">
      <li>
        <Link to="/" className="hover:text-maroon-700 transition-colors">
          Home
        </Link>
      </li>
      {items.map((item, idx) => (
        <li key={idx} className="inline-flex items-center gap-1.5">
          <ChevronRight className="w-3.5 h-3.5 text-ink-600/60" />
          {item.to ? (
            <Link to={item.to} className="hover:text-maroon-700 transition-colors">
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-maroon-700">{item.label}</span>
          )}
        </li>
      ))}
    </ol>
  </nav>
);
