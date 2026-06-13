import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  FiMail, 
  FiLock, 
  FiEye, 
  FiEyeOff, 
  FiCheck, 
  FiUserPlus, 
  FiUser,
  FiShield,
  FiArrowLeft,
  FiBell,
  FiX
} from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';

export const Login = () => {
  const { 
    login, 
    signup, 
    verifySignupOTP,
    resendSignupOTP,
    verifyLoginOTP, 
    resendLoginOTP,
    isAuthenticated, 
    simulatedOtpNotification,
    clearOtpNotification
  } = useAuth();
  
  const navigate = useNavigate();
  const location = useLocation();
  
  // View states: 'signin' | 'signup' | 'signup_otp' | 'login_otp'
  const [authMode, setAuthMode] = useState('signin');
  
  // Sign In Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  
  // Registration Form states
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  
  // OTP Verification state (used for Login 2FA and Signup Verification)
  const [otpCode, setOtpCode] = useState('');
  const [otpTimer, setOtpTimer] = useState(30);
  const [otpTargetEmail, setOtpTargetEmail] = useState('');
  
  // Messaging & loaders
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);

  // Redirect if authenticated
  useEffect(() => {
    if (isAuthenticated) {
      const origin = location.state?.from?.pathname || '/';
      navigate(origin, { replace: true });
    }
    
    // Auto-fill remembered email
    const rememberedEmail = localStorage.getItem('ecobin_user_email');
    const wasRemembered = localStorage.getItem('ecobin_remember_me') === 'true';
    if (wasRemembered && rememberedEmail && authMode === 'signin') {
      setEmail(rememberedEmail);
      setRememberMe(true);
    }
  }, [isAuthenticated, navigate, authMode]);

  // Resend OTP timer ticker
  useEffect(() => {
    let interval = null;
    if ((authMode === 'login_otp' || authMode === 'signup_otp') && otpTimer > 0) {
      interval = setInterval(() => {
        setOtpTimer(prev => prev - 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [authMode, otpTimer]);

  // Handle Sign In submission (triggers OTP 2FA)
  const handleSignInSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');
    
    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }

    setLoading(true);

    try {
      const result = await login(email, password, rememberMe);
      setLoading(false);
      
      if (result.success && result.otpRequired) {
        setSuccessMessage('Credentials verified. OTP sent to your email.');
        setOtpTargetEmail(result.email);
        setOtpTimer(30);
        setOtpCode('');
        // Transition to OTP verification mode for sign-in
        setAuthMode('login_otp');
      } else if (result.success) {
        // Direct login backup fallback
        const origin = location.state?.from?.pathname || '/';
        navigate(origin, { replace: true });
      } else {
        setError(result.message);
      }
    } catch (err) {
      setLoading(false);
      setError('Authentication server error. Check database logs.');
    }
  };

  // Handle Signup submission (triggers Signup OTP)
  const handleSignUpSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!signupName.trim() || !signupEmail.trim() || !signupPassword.trim()) {
      setError('Please fill in all fields');
      return;
    }

    if (signupPassword.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }

    setLoading(true);

    try {
      const result = await signup(signupName, signupEmail, signupPassword);
      setLoading(false);
      
      if (result.success) {
        setSuccessMessage('Registration verification code sent to your email.');
        setOtpTargetEmail(result.email);
        setOtpTimer(30);
        setOtpCode('');
        setAuthMode('signup_otp');
      } else {
        setError(result.message);
      }
    } catch (err) {
      setLoading(false);
      setError('Registration failed. Check database logs.');
    }
  };

  // Handle Login OTP verification
  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (otpCode.length !== 6) {
      setError('Please enter the complete 6-digit verification code');
      return;
    }

    setLoading(true);

    try {
      const result = await verifyLoginOTP(otpTargetEmail, otpCode);
      setLoading(false);

      if (result.success) {
        setSuccessMessage('Login authenticated. Redirecting to Dashboard...');
        clearOtpNotification();
      } else {
        setError(result.message);
      }
    } catch (err) {
      setLoading(false);
      setError('Failed to verify OTP code.');
    }
  };

  // Handle Signup OTP verification
  const handleSignupOtpSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (otpCode.length !== 6) {
      setError('Please enter the complete 6-digit verification code');
      return;
    }

    setLoading(true);

    try {
      const result = await verifySignupOTP(otpTargetEmail, otpCode);
      setLoading(false);

      if (result.success) {
        setSuccessMessage('Account verified successfully! You can now log in.');
        setEmail(otpTargetEmail); // Autofill on the sign-in card
        setSignupName('');     // Reset signup values
        setSignupEmail('');
        setSignupPassword('');
        setOtpCode('');
        setAuthMode('signin');
        clearOtpNotification();
      } else {
        setError(result.message);
      }
    } catch (err) {
      setLoading(false);
      setError('Failed to verify signup OTP code.');
    }
  };

  // Trigger resending Login OTP
  const handleResendOtp = async (e) => {
    e.preventDefault();
    if (otpTimer > 0) return;

    setError('');
    setSuccessMessage('');
    try {
      const result = await resendLoginOTP(otpTargetEmail);
      if (result.success) {
        setSuccessMessage('A new login verification code has been sent.');
        setOtpTimer(30);
        setOtpCode('');
      } else {
        setError(result.message);
      }
    } catch (err) {
      setError('Error resetting verification token.');
    }
  };

  // Trigger resending Signup OTP
  const handleResendSignupOtp = async (e) => {
    e.preventDefault();
    if (otpTimer > 0) return;

    setError('');
    setSuccessMessage('');
    try {
      const result = await resendSignupOTP(otpTargetEmail);
      if (result.success) {
        setSuccessMessage('A new registration verification code has been sent.');
        setOtpTimer(30);
        setOtpCode('');
      } else {
        setError(result.message);
      }
    } catch (err) {
      setError('Error resetting registration verification token.');
    }
  };

  return (
    <div className="min-h-screen w-screen flex flex-col items-center justify-center relative overflow-hidden bg-primary bg-radial-gradient from-primary-light to-primary-dark p-4">
      
      {/* Background Decorative Gradients */}
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] bg-accent/15 rounded-full blur-[100px] pointer-events-none"></div>
      <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] bg-accent-dark/10 rounded-full blur-[120px] pointer-events-none"></div>

      {/* ================= SIMULATED OTP TOAST NOTIFICATION ================= */}
      <AnimatePresence>
        {simulatedOtpNotification && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -50 }}
            className="fixed top-6 left-4 right-4 md:left-auto md:right-6 md:w-96 z-50 p-4.5 rounded-2xl bg-white text-slate-800 shadow-2xl border-l-4 border-l-accent flex items-start space-x-3.5 backdrop-blur-md"
          >
            <div className="p-2 bg-accent/25 text-primary rounded-xl shrink-0 mt-0.5">
              <FiBell className="w-5 h-5 text-primary animate-bounce" />
            </div>
            <div className="flex-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-primary font-display uppercase tracking-wider">Simulated Mail Gateway</span>
                <button 
                  onClick={clearOtpNotification}
                  className="text-slate-400 hover:text-slate-600 transition-colors p-0.5"
                >
                  <FiX className="w-4 h-4" />
                </button>
              </div>
              <p className="text-slate-500 font-medium mt-1 leading-normal">
                To: <strong className="text-slate-700">{simulatedOtpNotification.email}</strong>
              </p>
              <div className="mt-2.5 p-2 bg-primary/5 border border-primary/10 rounded-xl flex items-center justify-between">
                <span className="font-semibold text-slate-600">
                  {simulatedOtpNotification.type === 'Registration' ? 'Signup OTP Code:' : 'Login OTP Code:'}
                </span>
                <span className="font-mono font-black text-sm text-primary tracking-widest bg-accent/20 px-2 py-0.5 rounded">
                  {simulatedOtpNotification.otp}
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================= MAIN CARD CONTEXT CONTAINER ================= */}
      <motion.div 
        layout
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="w-full max-w-md p-8 rounded-3xl backdrop-blur-xl bg-white/[0.07] border border-white/10 shadow-2xl relative z-10 text-white"
      >
        {/* Branding header */}
        <div className="text-center mb-6">
          <motion.div 
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 200, delay: 0.1 }}
            className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-accent text-primary text-2xl mb-3.5 shadow-xl shadow-accent/20"
          >
            🗑️
          </motion.div>
          <h2 className="text-2xl font-black font-display tracking-tight text-white flex items-center justify-center gap-1.5">
            EcoBin
          </h2>
          <p className="text-accent text-[10px] font-extrabold uppercase tracking-widest mt-1">
            Smart Waste Intelligence Platform
          </p>
        </div>

        {/* Status Messages */}
        <div className="mb-4">
          {error && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-3 bg-red-500/20 border border-red-500/30 text-red-200 text-xs font-semibold rounded-xl text-center"
            >
              ⚠️ {error}
            </motion.div>
          )}
          {successMessage && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-3 bg-emerald-500/20 border border-emerald-500/30 text-emerald-200 text-xs font-semibold rounded-xl text-center"
            >
              ✔ {successMessage}
            </motion.div>
          )}
        </div>

        {/* Switch Auth mode triggers with transition animations */}
        <AnimatePresence mode="wait">
          
          {/* ================= VIEW: SIGN IN ================= */}
          {authMode === 'signin' && (
            <motion.div
              key="signin"
              initial={{ opacity: 0, x: -15 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 15 }}
              transition={{ duration: 0.25 }}
            >
              <form onSubmit={handleSignInSubmit} className="space-y-4">
                <p className="text-white/60 text-xs text-center pb-1">Enter your email and password to receive a login OTP code.</p>

                {/* Email field */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-white/80 uppercase tracking-widest block">Email Address</label>
                  <div className="relative flex items-center">
                    <FiMail className="absolute left-4 text-white/40 w-4 h-4" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@ecobin.com"
                      className="w-full pl-11 pr-4 py-2.5 bg-white/[0.05] border border-white/10 rounded-xl focus:border-accent focus:bg-white/[0.09] focus:outline-none transition-all text-xs text-white"
                    />
                  </div>
                </div>

                {/* Password field */}
                <div className="space-y-1">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-black text-white/80 uppercase tracking-widest block">Password</label>
                    <a 
                      href="#forgot" 
                      onClick={(e) => {
                        e.preventDefault();
                        alert('Contact credentials recovery support at support@ecobin.com.');
                      }}
                      className="text-[10px] text-accent hover:text-accent-light transition-colors font-semibold"
                    >
                      Forgot?
                    </a>
                  </div>
                  <div className="relative flex items-center">
                    <FiLock className="absolute left-4 text-white/40 w-4 h-4" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-11 pr-11 py-2.5 bg-white/[0.05] border border-white/10 rounded-xl focus:border-accent focus:bg-white/[0.09] focus:outline-none transition-all text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 text-white/40 hover:text-white transition-colors"
                    >
                      {showPassword ? <FiEyeOff className="w-4 h-4" /> : <FiEye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Remember me */}
                <div className="flex items-center">
                  <label className="flex items-center cursor-pointer select-none text-[11px] text-white/70 font-semibold">
                    <div className="relative mr-2">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="sr-only"
                      />
                      <div className={`w-4 h-4 rounded border border-white/20 flex items-center justify-center transition-all ${rememberMe ? 'bg-accent border-accent text-primary' : 'bg-transparent'}`}>
                        {rememberMe && <FiCheck className="w-3 h-3 font-bold" />}
                      </div>
                    </div>
                    Remember Me
                  </label>
                </div>

                {/* Action button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-accent text-primary hover:bg-accent-light py-2.5 rounded-xl font-bold text-xs tracking-wider shadow-lg shadow-accent/10 hover:shadow-accent/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? (
                    <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
                  ) : (
                    <span>Request Login Code</span>
                  )}
                </button>

                {/* Tab to Sign Up */}
                <div className="text-center pt-3 border-t border-white/10">
                  <p className="text-[11px] text-white/50">
                    Need a new operator account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setSuccessMessage('');
                        setAuthMode('signup');
                      }}
                      className="text-accent hover:text-accent-light font-bold underline transition-colors cursor-pointer"
                    >
                      Sign Up Here
                    </button>
                  </p>
                </div>
              </form>
            </motion.div>
          )}

          {/* ================= VIEW: SIGN UP ================= */}
          {authMode === 'signup' && (
            <motion.div
              key="signup"
              initial={{ opacity: 0, x: 15 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -15 }}
              transition={{ duration: 0.25 }}
            >
              <form onSubmit={handleSignUpSubmit} className="space-y-4">
                <p className="text-white/60 text-xs text-center pb-1">Create a new account. Name input will be formatted to Title Case.</p>

                {/* Full Name field */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-white/80 uppercase tracking-widest block">Full Name</label>
                  <div className="relative flex items-center">
                    <FiUser className="absolute left-4 text-white/40 w-4 h-4" />
                    <input
                      type="text"
                      required
                      value={signupName}
                      onChange={(e) => setSignupName(e.target.value)}
                      placeholder="e.g. harsh savnerkar"
                      className="w-full pl-11 pr-4 py-2.5 bg-white/[0.05] border border-white/10 rounded-xl focus:border-accent focus:bg-white/[0.09] focus:outline-none transition-all text-xs text-white"
                    />
                  </div>
                </div>

                {/* Signup email */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-white/80 uppercase tracking-widest block">Email Address</label>
                  <div className="relative flex items-center">
                    <FiMail className="absolute left-4 text-white/40 w-4 h-4" />
                    <input
                      type="email"
                      required
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      placeholder="operator@ecobin.com"
                      className="w-full pl-11 pr-4 py-2.5 bg-white/[0.05] border border-white/10 rounded-xl focus:border-accent focus:bg-white/[0.09] focus:outline-none transition-all text-xs text-white"
                    />
                  </div>
                </div>

                {/* Signup password */}
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-white/80 uppercase tracking-widest block">Choose Password</label>
                  <div className="relative flex items-center">
                    <FiLock className="absolute left-4 text-white/40 w-4 h-4" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full pl-11 pr-11 py-2.5 bg-white/[0.05] border border-white/10 rounded-xl focus:border-accent focus:bg-white/[0.09] focus:outline-none transition-all text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 text-white/40 hover:text-white transition-colors"
                    >
                      {showPassword ? <FiEyeOff className="w-4 h-4" /> : <FiEye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Action button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-accent text-primary hover:bg-accent-light py-2.5 rounded-xl font-bold text-xs tracking-wider shadow-lg shadow-accent/10 hover:shadow-accent/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? (
                    <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
                  ) : (
                    <span className="flex items-center gap-1.5">
                      <FiUserPlus className="w-3.5 h-3.5" />
                      Register Operator
                    </span>
                  )}
                </button>

                {/* Back to sign in link */}
                <div className="text-center pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setSuccessMessage('');
                      setAuthMode('signin');
                    }}
                    className="flex items-center justify-center gap-1.5 mx-auto text-[11px] text-white/50 hover:text-white transition-colors font-semibold cursor-pointer"
                  >
                    <FiArrowLeft className="w-3.5 h-3.5" />
                    Back to Sign In
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {/* ================= VIEW: OTP VERIFICATION (SIGNUP & LOGIN) ================= */}
          {(authMode === 'signup_otp' || authMode === 'login_otp') && (() => {
            const isSignupOtp = authMode === 'signup_otp';
            return (
              <motion.div
                key={authMode}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.25 }}
              >
                <form 
                  onSubmit={isSignupOtp ? handleSignupOtpSubmit : handleOtpSubmit} 
                  className="space-y-5"
                >
                  <div className="text-center space-y-1.5">
                    <div className="inline-flex p-2.5 rounded-full bg-accent/20 text-accent mb-1 animate-pulse">
                      <FiShield className="w-6 h-6" />
                    </div>
                    <h3 className="font-bold font-display text-sm">
                      {isSignupOtp ? 'Account Verification' : 'Two-Factor Authentication'}
                    </h3>
                    <p className="text-white/60 text-xs leading-normal">
                      {isSignupOtp 
                        ? `Enter the 6-digit verification code sent to your email to activate your account for ` 
                        : `Enter the 6-digit login OTP code sent to your email to authorize sign in for `
                      }
                      <strong className="text-white">{otpTargetEmail}</strong>.
                    </p>
                  </div>

                  {/* Verification Code input */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-white/80 uppercase tracking-widest text-center block">6-Digit OTP Code</label>
                    <input
                      type="text"
                      required
                      maxLength="6"
                      pattern="\d{6}"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="000000"
                      className="w-full text-center py-3 bg-white/[0.05] border border-white/10 rounded-xl focus:border-accent focus:bg-white/[0.09] focus:outline-none transition-all text-xl font-bold font-mono tracking-[0.6em] text-white placeholder-white/20"
                    />
                  </div>

                  {/* Action button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-accent text-primary hover:bg-accent-light py-2.5 rounded-xl font-bold text-xs tracking-wider shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {loading ? (
                      <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
                    ) : (
                      <span>{isSignupOtp ? 'Verify & Activate Account' : 'Verify Code & Sign In'}</span>
                    )}
                  </button>

                  {/* Countdown and resend handler */}
                  <div className="text-center pt-2 text-[11px] font-semibold">
                    {otpTimer > 0 ? (
                      <p className="text-white/40">
                        Resend code in <span className="text-accent font-bold font-mono">{otpTimer}s</span>
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={isSignupOtp ? handleResendSignupOtp : handleResendOtp}
                        className="text-accent hover:text-accent-light underline transition-colors cursor-pointer"
                      >
                        {isSignupOtp ? 'Resend Signup OTP' : 'Resend Login OTP'}
                      </button>
                    )}
                  </div>

                  {/* Back trigger */}
                  <div className="text-center pt-3 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setSuccessMessage('');
                        setAuthMode(isSignupOtp ? 'signup' : 'signin');
                        clearOtpNotification();
                      }}
                      className="flex items-center justify-center gap-1.5 mx-auto text-[11px] text-white/50 hover:text-white transition-colors font-semibold cursor-pointer"
                    >
                      <FiArrowLeft className="w-3.5 h-3.5" />
                      {isSignupOtp ? 'Back to Sign Up' : 'Back to Sign In'}
                    </button>
                  </div>
                </form>
              </motion.div>
            );
          })()}

        </AnimatePresence>

        {/* Footer credentials reminder */}
        {authMode === 'signin' && (
          <div className="mt-8 pt-5 border-t border-white/10 text-center">
            <p className="text-[10px] text-white/40">
              For initial demonstration use default admin credentials:
            </p>
            <div className="mt-2 bg-white/[0.03] border border-white/5 rounded-xl p-2.5 inline-block text-left text-[10px] font-mono text-accent-light space-y-0.5">
              <div>Email: admin@ecobin.com</div>
              <div>Pass:  admin123</div>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
