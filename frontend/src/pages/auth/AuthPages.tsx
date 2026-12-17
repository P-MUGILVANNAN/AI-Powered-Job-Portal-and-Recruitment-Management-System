import React, { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Button, Card, Modal, useToast } from '../../components/ui';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const { setAuth } = useAuthStore();
  const navigate = useNavigate();
  const toast = useToast();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email, password, rememberMe });
      const { user, accessToken, refreshToken } = res.data.data;
      setAuth(user, accessToken, refreshToken);
      toast.success(`Welcome back, ${user.fullName}!`);
      if (user.role === 'super_admin') navigate('/admin');
      else if (user.role === 'employer') navigate('/employer');
      else navigate('/candidate');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/auth/forgot-password', { email: forgotEmail });
      toast.success('If an account exists, reset instructions have been sent.');
      setForgotOpen(false);
    } catch {
      toast.error('Unable to process request');
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md p-7">
        <div className="text-center mb-6">
          <div className="w-11 h-11 rounded-xl bg-primary text-white flex items-center justify-center mx-auto mb-3">
            <Sparkles className="w-6 h-6 text-accent" />
          </div>
          <h1 className="text-2xl font-bold text-primary">Sign In to TalentSphere AI</h1>
          <p className="text-xs text-text-secondary mt-1">Access your personalized recruitment workspace</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-text-primary mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-text-primary mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary"
              placeholder="••••••••"
            />
          </div>
          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-2 text-text-secondary">
              <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
              Remember me
            </label>
            <button type="button" onClick={() => setForgotOpen(true)} className="text-secondary hover:underline">
              Forgot password?
            </button>
          </div>
          <Button type="submit" loading={loading} className="w-full">
            Sign In
          </Button>
        </form>

        {import.meta.env.DEV && (
          <div className="mt-5 pt-4 border-t border-surface-border">
            <p className="text-[11px] font-semibold text-text-secondary uppercase mb-2">Demo Accounts (Dev Only)</p>
            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => { setEmail('candidate@jobportal.demo'); setPassword('Candidate@123'); }}
              >
                Candidate
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => { setEmail('recruiter@jobportal.demo'); setPassword('Recruiter@123'); }}
              >
                Employer
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => { setEmail('admin@jobportal.demo'); setPassword('Admin@123'); }}
              >
                Admin
              </Button>
            </div>
          </div>
        )}

        <p className="text-center text-xs text-text-secondary mt-5">
          Don't have an account?{' '}
          <Link to="/register" className="text-secondary font-semibold hover:underline">
            Register here
          </Link>
        </p>
      </Card>

      <Modal open={forgotOpen} onClose={() => setForgotOpen(false)} title="Reset Password">
        <form onSubmit={handleForgot} className="space-y-4">
          <p className="text-xs text-text-secondary">Enter your registered email address to receive a password reset token.</p>
          <input
            type="email"
            required
            value={forgotEmail}
            onChange={(e) => setForgotEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg"
          />
          <Button type="submit" className="w-full">Send Reset Link</Button>
        </form>
      </Modal>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [roleTab, setRoleTab] = useState<'job_seeker' | 'employer'>(
    searchParams.get('role') === 'employer' ? 'employer' : 'job_seeker'
  );
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  const [candForm, setCandForm] = useState({ fullName: '', email: '', password: '', confirmPassword: '', phone: '', currentLocation: '', acceptTerms: false });
  const [empForm, setEmpForm] = useState({
    fullName: '',
    email: '',
    password: '',
    designation: '',
    companyName: '',
    industry: 'Information Technology',
    companySize: '50-200',
    headquarters: '',
    website: '',
    description: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (roleTab === 'job_seeker') {
      if (candForm.password !== candForm.confirmPassword) {
        toast.error('Passwords do not match');
        return;
      }
      if (!candForm.acceptTerms) {
        toast.error('Please accept the Terms and Conditions');
        return;
      }
    }
    setLoading(true);
    try {
      if (roleTab === 'job_seeker') {
        await api.post('/auth/register/job-seeker', {
          fullName: candForm.fullName,
          email: candForm.email,
          password: candForm.password,
          phone: candForm.phone,
          currentLocation: candForm.currentLocation,
        });
      } else {
        await api.post('/auth/register/employer', empForm);
      }
      toast.success('Registration successful! Please sign in.');
      navigate('/login');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <Card className="w-full max-w-xl p-7">
        <h1 className="text-2xl font-bold text-primary text-center">Create Your Account</h1>
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg my-5">
          <button
            type="button"
            onClick={() => setRoleTab('job_seeker')}
            className={`py-2 text-sm font-medium rounded-md transition-colors ${
              roleTab === 'job_seeker' ? 'bg-white text-primary shadow-sm' : 'text-text-secondary'
            }`}
          >
            Job Seeker
          </button>
          <button
            type="button"
            onClick={() => setRoleTab('employer')}
            className={`py-2 text-sm font-medium rounded-md transition-colors ${
              roleTab === 'employer' ? 'bg-white text-primary shadow-sm' : 'text-text-secondary'
            }`}
          >
            Employer / Recruiter
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {roleTab === 'job_seeker' ? (
            <>
              <input required placeholder="Full Name *" value={candForm.fullName} onChange={(e) => setCandForm({ ...candForm, fullName: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              <input required type="email" placeholder="Email Address *" value={candForm.email} onChange={(e) => setCandForm({ ...candForm, email: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              <input required type="password" placeholder="Password (min 8 chars, upper+lower+number) *" value={candForm.password} onChange={(e) => setCandForm({ ...candForm, password: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              <input required type="password" placeholder="Confirm Password *" value={candForm.confirmPassword} onChange={(e) => setCandForm({ ...candForm, confirmPassword: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Mobile Number" value={candForm.phone} onChange={(e) => setCandForm({ ...candForm, phone: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
                <input placeholder="Current Location" value={candForm.currentLocation} onChange={(e) => setCandForm({ ...candForm, currentLocation: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              </div>
              <label className="flex items-center gap-2 text-xs text-text-secondary">
                <input type="checkbox" checked={candForm.acceptTerms} onChange={(e) => setCandForm({ ...candForm, acceptTerms: e.target.checked })} />
                <span>I agree to the <Link to="/terms" className="text-secondary underline">Terms & Conditions</Link> and <Link to="/privacy-policy" className="text-secondary underline">Privacy Policy</Link></span>
              </label>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Your Full Name *" value={empForm.fullName} onChange={(e) => setEmpForm({ ...empForm, fullName: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
                <input required placeholder="Your Designation *" value={empForm.designation} onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required type="email" placeholder="Work Email *" value={empForm.email} onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
                <input required type="password" placeholder="Password *" value={empForm.password} onChange={(e) => setEmpForm({ ...empForm, password: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Company Name *" value={empForm.companyName} onChange={(e) => setEmpForm({ ...empForm, companyName: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
                <input required placeholder="Headquarters City *" value={empForm.headquarters} onChange={(e) => setEmpForm({ ...empForm, headquarters: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Industry *" value={empForm.industry} onChange={(e) => setEmpForm({ ...empForm, industry: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
                <input required placeholder="Company Size (e.g. 50-200) *" value={empForm.companySize} onChange={(e) => setEmpForm({ ...empForm, companySize: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              </div>
              <textarea required rows={3} placeholder="Company Description *" value={empForm.description} onChange={(e) => setEmpForm({ ...empForm, description: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
            </>
          )}
          <Button type="submit" loading={loading} className="w-full">
            Create {roleTab === 'job_seeker' ? 'Candidate' : 'Employer'} Account
          </Button>
        </form>

        <p className="text-center text-xs text-text-secondary mt-4">
          Already registered?{' '}
          <Link to="/login" className="text-secondary font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
};
