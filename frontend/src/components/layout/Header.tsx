import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  ShoppingBag,
  Menu,
  X,
  Store,
  MessageCircle,
  User,
  LogOut,
  Package,
  PackageSearch,
  Pencil,
  ChevronDown,
  Phone,
  MapPin,
} from 'lucide-react';
import { api } from '../../lib/api';
import { FoodType } from '../../types';
import { useCart } from '../../context/CartContext';
import { useStorefront } from '../../context/StorefrontContext';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { useToast } from '../../context/ToastContext';
import { buildGenericWhatsAppUrl, formatINR, getDisplayLogoUrl } from '../../lib/utils';
import { FoodTypeBadge } from '../ui/VegBadge';

interface SearchSuggestion {
  _id: string;
  name: string;
  slug: string;
  foodType: FoodType;
  fromPrice: number;
}

export const Header: React.FC = () => {
  const { settings } = useStorefront();
  const { totalItemsCount, openDrawer, lastAddedTick } = useCart();
  const { customer, logout } = useCustomerAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const isHome = location.pathname === '/';
  const [scrolled, setScrolled] = useState(false);
  const [mobileHidden, setMobileHidden] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [cartBump, setCartBump] = useState(false);

  const accountRef = useRef<HTMLDivElement>(null);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      if (window.innerWidth < 768) {
        if (y > 90 && y > lastScrollY.current + 6) {
          setMobileHidden(true);
        } else if (y < lastScrollY.current - 6 || y < 50) {
          setMobileHidden(false);
        }
      } else {
        setMobileHidden(false);
      }
      lastScrollY.current = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    if (lastAddedTick === 0) return;
    setCartBump(true);
    const t = setTimeout(() => setCartBump(false), 350);
    return () => clearTimeout(t);
  }, [lastAddedTick]);

  // Debounced live search suggestions
  useEffect(() => {
    const q = searchTerm.trim();
    if (!searchOpen || q.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get<{ suggestions: SearchSuggestion[] }>(
          `/products/suggest?q=${encodeURIComponent(q)}`
        );
        setSuggestions(data.suggestions || []);
      } catch {
        setSuggestions([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchTerm, searchOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    setSuggestions([]);
    navigate(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop');
  };

  const handleLogout = async () => {
    setAccountOpen(false);
    setMobileMenuOpen(false);
    await logout();
    showToast('Signed out', 'info');
  };

  const transparentMode = isHome && !scrolled && !mobileMenuOpen && !searchOpen;

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `relative text-sm font-medium transition-colors py-1.5 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[2px] after:bg-gold-500 after:transition-all after:duration-200 ${
      isActive
        ? transparentMode
          ? 'text-gold-300 font-semibold after:w-full'
          : 'text-maroon-700 font-semibold after:w-full'
        : transparentMode
        ? 'text-cream-50 hover:text-gold-300 after:w-0 hover:after:w-full'
        : 'text-ink-900 hover:text-maroon-700 after:w-0 hover:after:w-full'
    }`;

  const lat = settings.latitude ?? 16.398106;
  const lng = settings.longitude ?? 77.362017;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

  return (
    <>
      <header
        className={`${
          isHome ? 'fixed top-0 inset-x-0' : 'sticky top-0'
        } z-40 transition-all duration-300 ease-out ${
          mobileHidden ? '-translate-y-full md:translate-y-0' : 'translate-y-0'
        } ${
          transparentMode
            ? 'bg-transparent border-b border-transparent'
            : 'bg-cream-50/95 backdrop-blur-md shadow-warm border-b border-gold-500/20'
        }`}
      >
        <div className="max-w-container mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between h-16 md:h-20 gap-3">
            <Link to="/" className="flex items-center gap-3 shrink-0 group">
              <img
                src={getDisplayLogoUrl(settings.logoUrl)}
                alt={`${settings.storeName} Logo`}
                width={84}
                height={56}
                className="h-11 sm:h-12 md:h-14 w-auto object-contain rounded-md"
              />
              <div className="hidden sm:block">
                <span
                  className={`font-heading text-base md:text-lg font-bold block leading-tight transition-colors ${
                    transparentMode ? 'text-cream-50' : 'text-maroon-700'
                  }`}
                >
                  {settings.storeName}
                </span>
                <span
                  className={`text-[11px] italic block transition-colors ${
                    transparentMode ? 'text-gold-300' : 'text-ink-600'
                  }`}
                >
                  {settings.tagline}
                </span>
              </div>
            </Link>

            <nav className="hidden lg:flex items-center gap-6" aria-label="Primary Navigation">
              <NavLink to="/" end className={navLinkClass}>
                Home
              </NavLink>
              <NavLink to="/shop" className={navLinkClass}>
                Shop Pickles
              </NavLink>
              <NavLink to="/about" className={navLinkClass}>
                About Us
              </NavLink>
              <NavLink to="/contact" className={navLinkClass}>
                Contact
              </NavLink>
              <NavLink to="/track-order" className={navLinkClass}>
                Track Order
              </NavLink>
            </nav>

            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setSearchOpen((v) => !v)}
                aria-label="Search pickles"
                className={`p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn transition-colors ${
                  transparentMode
                    ? 'text-cream-50 hover:bg-cream-50/15'
                    : 'text-ink-900 hover:bg-cream-100 hover:text-maroon-700'
                }`}
              >
                <Search className="w-5 h-5" />
              </button>

              {customer ? (
                <div className="relative" ref={accountRef}>
                  <button
                    type="button"
                    onClick={() => setAccountOpen((v) => !v)}
                    aria-expanded={accountOpen}
                    aria-label="Customer account menu"
                    className={`inline-flex items-center gap-1.5 rounded-btn border px-2.5 sm:px-3 py-2 min-h-[44px] md:min-h-[40px] text-xs font-semibold max-w-[200px] transition-colors ${
                      transparentMode
                        ? 'border-gold-300/50 bg-maroon-900/40 text-cream-50 hover:bg-maroon-900/60'
                        : 'border-maroon-700/20 bg-cream-100/70 text-maroon-700 hover:bg-cream-100'
                    }`}
                  >
                    <User className="w-4 h-4 shrink-0" />
                    <span className="hidden sm:inline truncate">
                      {customer.name || customer.email}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  </button>
                  {accountOpen && (
                    <div className="absolute right-0 mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-card bg-cream-50 border border-gold-500/35 shadow-warm-lg py-2 z-50">
                      <div className="px-4 py-2.5 border-b border-maroon-700/10">
                        {customer.name && (
                          <p className="text-xs font-bold text-maroon-700 truncate">
                            {customer.name}
                          </p>
                        )}
                        <p className="text-[11px] text-ink-600 truncate">{customer.email}</p>
                      </div>
                      <Link
                        to="/account"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-ink-900 hover:bg-cream-100 hover:text-maroon-700 min-h-[44px]"
                      >
                        <User className="w-4 h-4 shrink-0" />
                        My Profile
                      </Link>
                      <Link
                        to="/my-orders"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-ink-900 hover:bg-cream-100 hover:text-maroon-700 min-h-[44px]"
                      >
                        <Package className="w-4 h-4 shrink-0" />
                        My Orders
                      </Link>
                      <Link
                        to="/track-order"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-ink-900 hover:bg-cream-100 hover:text-maroon-700 min-h-[44px]"
                      >
                        <PackageSearch className="w-4 h-4 shrink-0" />
                        Track Orders
                      </Link>
                      <Link
                        to="/account?edit=true"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-ink-900 hover:bg-cream-100 hover:text-maroon-700 min-h-[44px]"
                      >
                        <Pencil className="w-4 h-4 shrink-0" />
                        Edit Profile
                      </Link>
                      <div className="border-t border-maroon-700/10 mt-1 pt-1">
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-nonveg-600 hover:bg-nonveg-600/10 text-left min-h-[44px]"
                        >
                          <LogOut className="w-4 h-4 shrink-0" />
                          Logout
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  to="/account"
                  aria-label="Sign In or Register"
                  className={`inline-flex items-center gap-1.5 rounded-btn border px-2.5 sm:px-3 py-2 min-h-[44px] md:min-h-[40px] text-xs font-semibold transition-colors ${
                    transparentMode
                      ? 'border-gold-300/50 bg-maroon-900/35 text-cream-50 hover:bg-maroon-900/60'
                      : 'border-maroon-700/20 text-maroon-700 hover:bg-cream-100'
                  }`}
                >
                  <User className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">Sign In</span>
                </Link>
              )}

              <button
                type="button"
                onClick={openDrawer}
                aria-label={`Open cart with ${totalItemsCount} items`}
                className={`relative p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn transition-transform duration-200 ${
                  transparentMode
                    ? 'bg-gold-500 text-maroon-900 hover:bg-gold-300'
                    : 'bg-maroon-700 text-cream-50 hover:bg-maroon-600'
                } ${cartBump ? 'scale-110' : 'scale-100'}`}
              >
                <ShoppingBag className="w-5 h-5" />
                {totalItemsCount > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full text-xs font-bold flex items-center justify-center shadow-sm transition-transform duration-200 ${
                      transparentMode
                        ? 'bg-maroon-900 text-cream-50'
                        : 'bg-gold-500 text-maroon-900'
                    } ${cartBump ? 'scale-125' : 'scale-100'}`}
                  >
                    {totalItemsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileMenuOpen}
                className={`lg:hidden p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn ${
                  transparentMode
                    ? 'text-cream-50 hover:bg-cream-50/15'
                    : 'text-maroon-700 hover:bg-cream-100'
                }`}
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>

          {/* Search Bar with Live Suggestions */}
          {searchOpen && (
            <div className="pb-4 pt-1 relative">
              <form onSubmit={handleSearchSubmit} className="flex gap-2">
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search Mango Avakai, Gongura, Chicken pickle..."
                  className="flex-1 rounded-btn border border-maroon-700/25 bg-cream-50 px-4 py-2.5 text-sm text-ink-900 focus:border-maroon-700 focus:outline-none"
                  autoFocus
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-btn bg-maroon-700 text-cream-50 text-sm font-medium hover:bg-maroon-600 min-h-[44px]"
                >
                  Search
                </button>
              </form>

              {suggestions.length > 0 && (
                <div className="mt-1.5 rounded-card bg-cream-50 border border-gold-500/35 shadow-warm-lg divide-y divide-maroon-700/10 overflow-hidden">
                  {suggestions.map((sug) => (
                    <Link
                      key={sug._id}
                      to={`/product/${sug.slug}`}
                      onClick={() => {
                        setSearchOpen(false);
                        setSuggestions([]);
                      }}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-cream-100 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FoodTypeBadge foodType={sug.foodType} compact />
                        <span className="text-sm font-medium text-ink-900 truncate">
                          {sug.name}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-maroon-700 shrink-0">
                        from {formatINR(sug.fromPrice)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-gold-500/20 bg-cream-50 px-4 py-4 space-y-1.5 shadow-warm-lg max-h-[80vh] overflow-y-auto">
            {customer && (
              <div className="px-4 py-3 rounded-btn bg-cream-100 text-xs mb-2">
                <span className="text-ink-600 block">Signed in as</span>
                {customer.name && (
                  <strong className="text-maroon-700 text-sm block">{customer.name}</strong>
                )}
                <span className="text-ink-900 font-medium break-all">{customer.email}</span>
              </div>
            )}
            {[
              { to: '/', label: 'Home' },
              { to: '/shop', label: 'Shop Pickles' },
              ...(customer
                ? [
                    { to: '/account', label: 'My Profile' },
                    { to: '/my-orders', label: 'My Orders' },
                    { to: '/track-order', label: 'Track Orders' },
                    { to: '/account?edit=true', label: 'Edit Profile' },
                  ]
                : [
                    { to: '/account', label: 'Sign In / Register' },
                    { to: '/my-orders', label: 'My Orders' },
                    { to: '/track-order', label: 'Track Order' },
                  ]),
              { to: '/about', label: 'About Us' },
              { to: '/contact', label: 'Contact Us' },
              { to: '/cart', label: 'My Cart' },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center px-4 py-2.5 min-h-[44px] rounded-btn text-base font-medium text-ink-900 hover:bg-cream-100 hover:text-maroon-700"
              >
                {item.label}
              </Link>
            ))}
            {customer && (
              <button
                type="button"
                onClick={handleLogout}
                className="w-full text-left px-4 py-2.5 min-h-[44px] rounded-btn text-base font-medium text-nonveg-600 hover:bg-nonveg-600/10"
              >
                Logout
              </button>
            )}
          </div>
        )}
      </header>

      {/* Sticky Mobile Action Bar (Call / WhatsApp / Map / Shop) */}
      <nav
        aria-label="Mobile quick actions"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-cream-50/95 backdrop-blur-md border-t border-gold-500/30 shadow-[0_-4px_20px_rgba(74,14,23,0.08)] grid grid-cols-4 h-16"
      >
        <Link
          to="/shop"
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-ink-900 hover:text-maroon-700"
        >
          <Store className="w-5 h-5 text-maroon-700" />
          <span>Shop</span>
        </Link>

        {settings.contactPhone ? (
          <a
            href={`tel:+91${settings.contactPhone.replace(/\D/g, '')}`}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-ink-900 hover:text-maroon-700"
          >
            <Phone className="w-5 h-5 text-maroon-700" />
            <span>Call</span>
          </a>
        ) : (
          <button
            type="button"
            onClick={openDrawer}
            className="relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-ink-900 hover:text-maroon-700"
          >
            <div className="relative">
              <ShoppingBag className="w-5 h-5 text-maroon-700" />
              {totalItemsCount > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-gold-500 text-maroon-900 text-[10px] font-bold flex items-center justify-center">
                  {totalItemsCount}
                </span>
              )}
            </div>
            <span>Cart</span>
          </button>
        )}

        <a
          href={buildGenericWhatsAppUrl(settings.whatsappNumber)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-veg-600"
        >
          <MessageCircle className="w-5 h-5" />
          <span>WhatsApp</span>
        </a>

        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-ink-900 hover:text-maroon-700"
        >
          <MapPin className="w-5 h-5 text-maroon-700" />
          <span>Map</span>
        </a>
      </nav>
    </>
  );
};
