import React, { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { Menu, X, Sparkles, Briefcase } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { Button, GLOBAL_CONTAINER } from '../components/ui';

export const PublicLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const dashboardPath =
    user?.role === 'super_admin'
      ? '/admin'
      : user?.role === 'employer'
        ? '/employer'
        : '/candidate';

  return (
    <div className="min-h-screen flex flex-col bg-surface-bg overflow-x-hidden">
      <header className="sticky top-0 z-30 bg-white border-b border-surface-border">
        <div className={`${GLOBAL_CONTAINER} h-16 flex items-center justify-between`}>
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center text-white">
              <Sparkles className="w-5 h-5 text-accent" />
            </div>
            <span className="font-bold text-lg text-primary tracking-tight">
              TalentSphere <span className="text-secondary">AI</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-text-secondary">
            <Link to="/jobs" className="hover:text-primary transition-colors">
              Browse Jobs
            </Link>
            <Link to="/companies" className="hover:text-primary transition-colors">
              Companies
            </Link>
            <Link to="/how-it-works" className="hover:text-primary transition-colors">
              How It Works
            </Link>
            <Link to="/career-resources" className="hover:text-primary transition-colors">
              Career Resources
            </Link>
            <Link to="/about" className="hover:text-primary transition-colors">
              About Us
            </Link>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <Button onClick={() => navigate(dashboardPath)}>Go to Dashboard</Button>
            ) : (
              <>
                <Button variant="ghost" onClick={() => navigate('/login')}>
                  Sign In
                </Button>
                <Button onClick={() => navigate('/register')}>Get Started</Button>
              </>
            )}
          </div>

          <button
            className="md:hidden p-2 text-text-primary"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-surface-border bg-white px-4 py-4 space-y-3">
            <Link to="/jobs" onClick={() => setMobileOpen(false)} className="block text-sm font-medium text-text-primary">
              Browse Jobs
            </Link>
            <Link to="/companies" onClick={() => setMobileOpen(false)} className="block text-sm font-medium text-text-primary">
              Companies
            </Link>
            <Link to="/how-it-works" onClick={() => setMobileOpen(false)} className="block text-sm font-medium text-text-primary">
              How It Works
            </Link>
            <Link to="/career-resources" onClick={() => setMobileOpen(false)} className="block text-sm font-medium text-text-primary">
              Career Resources
            </Link>
            <Link to="/about" onClick={() => setMobileOpen(false)} className="block text-sm font-medium text-text-primary">
              About Us
            </Link>
            <div className="pt-2 border-t border-surface-border flex gap-2">
              {user ? (
                <Button className="w-full" onClick={() => navigate(dashboardPath)}>
                  Dashboard
                </Button>
              ) : (
                <>
                  <Button variant="outline" className="flex-1" onClick={() => navigate('/login')}>
                    Sign In
                  </Button>
                  <Button className="flex-1" onClick={() => navigate('/register')}>
                    Register
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-primary text-slate-300 border-t border-slate-800 mt-16">
        <div className={`${GLOBAL_CONTAINER} py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8`}>
          <div>
            <div className="flex items-center gap-2 text-white font-bold text-lg mb-3">
              <Briefcase className="w-5 h-5 text-accent" />
              TalentSphere AI
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              Intelligent job discovery, explainable AI candidate matching, and end-to-end recruitment management.
            </p>
          </div>
          <div>
            <h4 className="text-white font-semibold text-sm mb-3">For Candidates</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/jobs" className="hover:text-white">Browse Jobs</Link></li>
              <li><Link to="/companies" className="hover:text-white">Top Companies</Link></li>
              <li><Link to="/career-resources" className="hover:text-white">Career Resources</Link></li>
              <li><Link to="/register" className="hover:text-white">Create Profile</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-semibold text-sm mb-3">For Employers</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/register?role=employer" className="hover:text-white">Register Company</Link></li>
              <li><Link to="/how-it-works" className="hover:text-white">AI Screening & ATS</Link></li>
              <li><Link to="/faqs" className="hover:text-white">FAQs</Link></li>
              <li><Link to="/contact" className="hover:text-white">Contact Support</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-semibold text-sm mb-3">Legal & Trust</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-white">Terms & Conditions</Link></li>
              <li><Link to="/about" className="hover:text-white">About Us</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800 py-5 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} TalentSphere AI. All rights reserved.
        </div>
      </footer>
    </div>
  );
};
