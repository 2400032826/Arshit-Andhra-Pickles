import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { Footer } from './Footer';
import { FloatingWhatsApp } from './FloatingWhatsApp';
import { MiniCartDrawer } from '../cart/MiniCartDrawer';

export const StorefrontLayout: React.FC = () => {
  const location = useLocation();
  return (
    <div className="min-h-screen flex flex-col bg-cream-50 text-ink-900">
      <Header />
      <main key={location.pathname} className="flex-1 animate-[fadeIn_220ms_ease-out]">
        <Outlet />
      </main>
      <Footer />
      <FloatingWhatsApp />
      <MiniCartDrawer />
    </div>
  );
};
