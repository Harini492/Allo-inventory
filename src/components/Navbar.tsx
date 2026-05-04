'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function Navbar() {
  const router = useRouter();
  const [user, setUser] = useState<{ id: string; email: string; name?: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Get user from cookie
    const userCookie = document.cookie
      .split('; ')
      .find(row => row.startsWith('user='));
    
    if (userCookie) {
      try {
        const userData = JSON.parse(decodeURIComponent(userCookie.substring(5)));
        setUser(userData);
      } catch (err) {
        console.error('Failed to parse user cookie:', err);
      }
    }
    setLoading(false);
  }, []);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      // Update state immediately for better UX
      setUser(null);
      router.push('/auth');
    } catch (err) {
      console.error('Logout failed:', err);
    }
  };

  if (loading) {
    return null;
  }

  return (
    <nav className="bg-slate-900 text-white shadow-md">
      <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
        {/* Logo and Branding - Changed bg-blue-600 to bg-red-600 */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-8 h-8 bg-red-600 rounded-lg flex items-center justify-center font-serif text-lg font-bold transition-transform group-hover:scale-105">
            A
          </div>
          <div className="flex flex-col">
            <span className="font-serif text-xl font-bold leading-tight">Allo</span>
            <span className="text-xs text-slate-400 uppercase tracking-wider">Inventory Platform</span>
          </div>
        </Link>

        {/* Auth Section */}
        <div className="flex items-center gap-4">
          {user ? (
            <>
              <div className="hidden md:block text-slate-300">
                <p className="text-sm">Welcome, <span className="font-semibold text-white">{user.name || user.email}</span></p>
              </div>
              <button
                onClick={handleLogout}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition font-medium active:scale-95"
              >
                Logout
              </button>
            </>
          ) : (
            /* Updated Sign In button from blue to red to match the theme */
            <Link
              href="/auth"
              className="px-6 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition font-medium active:scale-95"
            >
              Sign In / Sign Up
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}