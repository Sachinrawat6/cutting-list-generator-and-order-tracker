import React from 'react';
import { Link, useLocation } from 'react-router-dom';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/sku', label: 'SKU Scanner' },
  { to: '/orders', label: 'Orders' },
  { to: '/update-status', label: 'Update' },
  { to: '/sync-log', label: 'Sync Log' },
  { to: '/file', label: 'Inventory File' },
  { to: '/alteration', label: 'Alter Log' },
  { to: '/quick_cutting', label: 'Quick Cutting' },
  { to: '/track', label: 'Track Order' },
  { to: '/scan-qr', label: 'Scan QR Code' },
  { to: '/download-qr-with-url', label: 'Download MRP TAG' },
];

const Navbar = () => {
  const location = useLocation();
  const isActive = (path) => location.pathname === path;

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur border-b border-gray-200 shadow-sm py-4">
      <div className="max-w-screen-2xl mx-auto px-3 sm:px-6 lg:px-8">
        {/* Top row: brand + links (wrapped) */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
          {/* Brand */}
          <Link to="/" className="flex items-center gap-1 shrink-0">
            <span className="text-lg sm:text-xl font-extrabold tracking-tight text-gray-900">
              <span className="text-blue-600">Picklist</span> Scanner
            </span>
          </Link>

          {/* Links — always visible, wrap on small screens */}
          <ul className="flex flex-wrap items-center gap-1 sm:gap-1.5 text-sm">
            {NAV_LINKS.map(({ to, label }) => {
              const active = isActive(to);
              return (
                <li key={to}>
                  <Link
                    to={to}
                    className={`
                      inline-flex items-center px-2.5 py-1.5 rounded-md font-medium
                      transition-colors duration-150 whitespace-nowrap
                      ${
                        active
                          ? 'bg-blue-50 text-blue-700 shadow-sm ring-1 ring-blue-200'
                          : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                      }
                    `}
                  >
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
