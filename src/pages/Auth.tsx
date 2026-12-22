import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Mail, Lock, Loader2, Eye, EyeOff } from 'lucide-react';
import yodhaLogo from '@/assets/yodha-logo.jpg';
import { z } from 'zod';
import { isValidRedirectPath } from '@/lib/yodhaScoring';

const emailSchema = z.string().trim().email('Please enter a valid email address').max(255);
const passwordSchema = z.string().min(6, 'Password must be at least 6 characters');

type PasswordStrength = 'weak' | 'medium' | 'strong';

const getPasswordStrength = (password: string): { strength: PasswordStrength; score: number; feedback: string } => {
  if (!password) return { strength: 'weak', score: 0, feedback: '' };
  
  let score = 0;
  
  // Length checks
  if (password.length >= 6) score += 1;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  
  // Character variety checks
  if (/[a-z]/.test(password)) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^a-zA-Z0-9]/.test(password)) score += 1;
  
  if (score <= 2) return { strength: 'weak', score: 1, feedback: 'Add numbers and special characters' };
  if (score <= 4) return { strength: 'medium', score: 2, feedback: 'Add uppercase and special characters' };
  return { strength: 'strong', score: 3, feedback: 'Strong password!' };
};

type AuthMode = 'signin' | 'signup' | 'forgot' | 'reset';

const Auth = () => {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const navigate = useNavigate();
  const { signIn, signUp, signInWithGoogle, resetPassword, updatePassword, user, loading } = useAuth();
  const { toast } = useToast();

  const rawRedirect = searchParams.get('redirect');
  const redirectTarget = isValidRedirectPath(rawRedirect) ? rawRedirect : '/dashboard';

  // Check URL for reset mode
  useEffect(() => {
    if (searchParams.get('mode') === 'reset') {
      setMode('reset');
    }
  }, [searchParams]);

  useEffect(() => {
    if (!loading && user && mode !== 'reset') {
      navigate(redirectTarget);
    }
  }, [user, loading, navigate, mode, redirectTarget]);

  const handleSignIn = async () => {
    const { error: signInError } = await signIn(email, password);
    if (signInError) {
      if (signInError.message.includes('Invalid login credentials')) {
        setError('Invalid email or password. Please try again.');
      } else {
        setError(signInError.message);
      }
    } else {
      toast({
        title: 'Welcome back!',
        description: 'You have been signed in successfully.',
      });
      navigate(redirectTarget);
    }
  };

  const handleSignUp = async () => {
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    const { data, error: signUpError } = await signUp(email, password, redirectTarget);
    if (signUpError) {
      if (signUpError.message.includes('already registered')) {
        setError('This email is already registered. Please sign in.');
      } else {
        setError(signUpError.message);
      }
    } else {
      if (data?.session) {
        toast({
          title: 'Welcome!',
          description: 'Your account has been created successfully.',
        });
        navigate(redirectTarget);
      } else {
        toast({
          title: 'Verification email sent!',
          description: 'Please check your inbox to verify your account.',
        });
        navigate(`/verify-email?email=${encodeURIComponent(email)}`);
      }
    }
  };

  const handleForgotPassword = async () => {
    const emailResult = emailSchema.safeParse(email);
    if (!emailResult.success) {
      setError(emailResult.error.errors[0].message);
      return;
    }

    const { error: resetError } = await resetPassword(email);
    if (resetError) {
      setError(resetError.message);
    } else {
      toast({
        title: 'Reset email sent!',
        description: 'Check your email for the password reset link.',
      });
      setMode('signin');
    }
  };

  const handleResetPassword = async () => {
    const passwordResult = passwordSchema.safeParse(password);
    if (!passwordResult.success) {
      setError(passwordResult.error.errors[0].message);
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    const { error: updateError } = await updatePassword(password);
    if (updateError) {
      setError(updateError.message);
    } else {
      toast({
        title: 'Password updated!',
        description: 'Your password has been reset successfully.',
      });
      navigate('/dashboard');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    // Validate email for modes that need it
    if (['signin', 'signup', 'forgot'].includes(mode)) {
      const emailResult = emailSchema.safeParse(email);
      if (!emailResult.success) {
        setError(emailResult.error.errors[0].message);
        return;
      }
    }
    
    // Validate password for modes that need it
    if (['signin', 'signup', 'reset'].includes(mode)) {
      const passwordResult = passwordSchema.safeParse(password);
      if (!passwordResult.success) {
        setError(passwordResult.error.errors[0].message);
        return;
      }
    }
    
    setIsLoading(true);
    
    try {
      switch (mode) {
        case 'signin':
          await handleSignIn();
          break;
        case 'signup':
          await handleSignUp();
          break;
        case 'forgot':
          await handleForgotPassword();
          break;
        case 'reset':
          await handleResetPassword();
          break;
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleBack = () => {
    if (mode === 'forgot') {
      setMode('signin');
    } else {
      navigate('/');
    }
  };

  const toggleMode = () => {
    setMode(mode === 'signin' ? 'signup' : 'signin');
    setError(null);
    setPassword('');
    setConfirmPassword('');
  };


  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const getHeaderContent = () => {
    switch (mode) {
      case 'signin':
        return { title: 'Sign In to Yodha Mode', subtitle: 'Access your workout tracker, music, and routines', icon: Mail };
      case 'signup':
        return { title: 'Create Yodha Mode Account', subtitle: 'Start tracking workouts with gamified progress and music', icon: Mail };
      case 'forgot':
        return { title: 'Reset Password', subtitle: 'Enter your email to receive a secure password reset link', icon: Lock };
      case 'reset':
        return { title: 'Set New Password', subtitle: 'Enter your new secure password', icon: Lock };
      default:
        return { title: '', subtitle: '', icon: Mail };
    }
  };

  const getButtonText = () => {
    if (isLoading) {
      switch (mode) {
        case 'signin': return 'Signing in...';
        case 'signup': return 'Creating account...';
        case 'forgot': return 'Sending...';
        case 'reset': return 'Updating...';
      }
    }
    switch (mode) {
      case 'signin': return 'Sign In';
      case 'signup': return 'Create Account';
      case 'forgot': return 'Send Reset Link';
      case 'reset': return 'Update Password';
    }
  };

  const isButtonDisabled = () => {
    if (isLoading) return true;
    switch (mode) {
      case 'signin': return !email || !password;
      case 'signup': return !email || !password || !confirmPassword;
      case 'forgot': return !email;
      case 'reset': return !password || !confirmPassword;
      default: return false;
    }
  };

  const { title, subtitle, icon: Icon } = getHeaderContent();

  return (
    <div className="min-h-screen bg-background flex flex-col px-6 py-8">
      {/* Back button */}
      <button
        onClick={handleBack}
        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-8"
      >
        <ArrowLeft className="w-5 h-5" />
        <span>Back</span>
      </button>

      <div className="flex-1 flex flex-col justify-center max-w-md mx-auto w-full">
        {/* Brand Logo & Icon */}
        <div className="flex flex-col items-center justify-center mb-6">
          <div className="w-16 h-16 rounded-2xl overflow-hidden shadow-lg shadow-primary/20 ring-2 ring-primary/40 mb-3">
            <img src={yodhaLogo} alt="Yodha Mode Logo" className="w-full h-full object-cover" />
          </div>
          <span className="text-sm font-semibold tracking-wider uppercase text-primary">Yodha Mode</span>
        </div>

        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">{title}</h1>
          <p className="text-muted-foreground">{subtitle}</p>
        </div>



        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email (signin, signup, forgot) */}
            {['signin', 'signup', 'forgot'].includes(mode) && (
              <div className="space-y-2">
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    className="h-14 pl-12 text-lg bg-muted/50 border-muted-foreground/20 rounded-xl text-foreground placeholder:text-muted-foreground/50"
                    disabled={isLoading}
                    autoFocus
                  />
                </div>
              </div>
            )}

            {/* Password (signin, signup, reset) */}
            {['signin', 'signup', 'reset'].includes(mode) && (
              <div className="space-y-2">
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder={mode === 'reset' ? 'New password' : 'Password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    className="h-14 pl-12 pr-12 text-lg bg-muted/50 border-muted-foreground/20 rounded-xl text-foreground placeholder:text-muted-foreground/50"
                    disabled={isLoading}
                    autoFocus={mode === 'reset'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                
                {/* Password Strength Indicator */}
                {['signup', 'reset'].includes(mode) && password && (
                  <div className="mt-2 space-y-1">
                    <div className="flex gap-1">
                      {[1, 2, 3].map((level) => {
                        const { score, strength } = getPasswordStrength(password);
                        const isActive = level <= score;
                        const colorClass = 
                          strength === 'weak' ? 'bg-destructive' :
                          strength === 'medium' ? 'bg-yellow-500' :
                          'bg-green-500';
                        return (
                          <div
                            key={level}
                            className={`h-1 flex-1 rounded-full transition-all ${
                              isActive ? colorClass : 'bg-muted-foreground/20'
                            }`}
                          />
                        );
                      })}
                    </div>
                    <p className={`text-xs ${
                      getPasswordStrength(password).strength === 'weak' ? 'text-destructive' :
                      getPasswordStrength(password).strength === 'medium' ? 'text-yellow-500' :
                      'text-green-500'
                    }`}>
                      {getPasswordStrength(password).feedback}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Confirm Password (signup, reset) */}
            {['signup', 'reset'].includes(mode) && (
              <div className="space-y-2">
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    id="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Confirm password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    className="h-14 pl-12 text-lg bg-muted/50 border-muted-foreground/20 rounded-xl text-foreground placeholder:text-muted-foreground/50"
                    disabled={isLoading}
                  />
                </div>
              </div>
            )}

            {/* Error */}
            {error && (
              <p className="text-sm text-destructive font-medium text-center">{error}</p>
            )}

            {/* Forgot Password Link (signin only) */}
            {mode === 'signin' && (
              <div className="text-right">
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setError(null);
                  }}
                  className="text-sm text-primary hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {/* Submit Button */}
            <Button
              type="submit"
              className="w-full h-14 text-lg font-bold bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl mt-6"
              disabled={isButtonDisabled()}
            >
              {isLoading && <Loader2 className="w-5 h-5 mr-2 animate-spin" />}
              {getButtonText()}
            </Button>
          </form>

        {/* Toggle mode (signin/signup only) */}
        {['signin', 'signup'].includes(mode) && (
          <div className="text-center mt-6 space-y-4">
            <p className="text-muted-foreground">
              {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
              <button
                type="button"
                onClick={toggleMode}
                className="text-primary font-medium hover:underline"
                disabled={isLoading}
              >
                {mode === 'signin' ? 'Sign up' : 'Sign in'}
              </button>
            </p>

            <div className="pt-4 border-t border-border/40 text-xs text-muted-foreground/80 space-y-2">
              <p>
                By continuing, you agree to Yodha Mode's{' '}
                <a href="/terms" className="underline hover:text-foreground">Terms of Service</a>{' '}
                and{' '}
                <a href="/privacy" className="underline hover:text-foreground">Privacy Policy</a>.
              </p>
              <div className="flex justify-center gap-4 text-xs pt-1">
                <a href="/" className="hover:text-primary transition-colors">Home</a>
                <span>•</span>
                <a href="/about" className="hover:text-primary transition-colors">About</a>
                <span>•</span>
                <a href="/contact" className="hover:text-primary transition-colors">Support</a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Auth;