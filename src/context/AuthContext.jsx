import React, { createContext, useContext, useState, useEffect } from 'react';
import { isFirebaseConfigured, db } from '../services/firebase';
import { doc, setDoc, getDoc, deleteDoc } from 'firebase/firestore';
import emailjs from '@emailjs/browser';

const AuthContext = createContext(null);

// Helper to enforce a timeout on promises (e.g. Firestore network requests)
const withTimeout = (promise, ms = 4000) => {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Firebase request timed out. Please check if Cloud Firestore is created and rules are set to test mode in the Firebase console."));
    }, ms);
    
    promise.then(
      (res) => {
        clearTimeout(timer);
        resolve(res);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
};

// Helper to send real emails via EmailJS (or fall back to local console/toast simulation)
const sendOTPEmail = async (email, name, otp, type) => {
  const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID?.trim();
  const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID?.trim();
  const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY?.trim();

  if (serviceId && templateId && publicKey) {
    try {
      const response = await emailjs.send(
        serviceId,
        templateId,
        {
          to_name: name,
          to_email: email,
          otp_code: otp,
          otp_type: type
        },
        { publicKey }
      );
      console.log(`Real OTP email successfully sent via EmailJS to: ${email}`, response);
      return { success: true };
    } catch (error) {
      console.error("Failed to send real OTP email via EmailJS:", error);
      const errMsg = error?.text || error?.message || "Unknown error";
      throw new Error(`EmailJS Error: ${errMsg}. Check your Service ID, Template ID, or Public Key settings.`);
    }
  } else {
    console.log(`[SIMULATED MAIL GATEWAY] To: ${email} | OTP: ${otp} | Phase: ${type}`);
    return { success: true, simulated: true };
  }
};

export const AuthProvider = ({ children }) => {
  // Local storage backup database for users (used in simulated fallback mode)
  const [localUsers, setLocalUsers] = useState(() => {
    const saved = localStorage.getItem('ecobin_users');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Error parsing backup database:", e);
      }
    }
    const defaultUsers = [{ email: 'admin@ecobin.com', password: 'admin123', name: 'Admin', active: true }];
    localStorage.setItem('ecobin_users', JSON.stringify(defaultUsers));
    return defaultUsers;
  });

  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return localStorage.getItem('ecobin_session') === 'active';
  });

  const [user, setUser] = useState(() => {
    if (localStorage.getItem('ecobin_session') === 'active') {
      return { 
        email: localStorage.getItem('ecobin_user_email') || 'admin@ecobin.com', 
        name: localStorage.getItem('ecobin_user_name') || 'Admin' 
      };
    }
    return null;
  });

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  
  // Pending authentication states
  const [pendingUser, setPendingUser] = useState(null); // Holds signup data
  const [pendingLogin, setPendingLogin] = useState(null); // Holds login data
  const [simulatedOtpNotification, setSimulatedOtpNotification] = useState(null);

  // Sync simulated local database
  useEffect(() => {
    localStorage.setItem('ecobin_users', JSON.stringify(localUsers));
  }, [localUsers]);

  // Name formatter tool: Capitalize first letters and lowercase the rest
  const formatName = (rawName) => {
    if (!rawName) return '';
    return rawName
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  // ================= SIGN UP PHASE FLOW =================

  // Sign Up Step 1 - Generate OTP and prompt verification (Firebase or Simulated)
  const signup = async (name, email, password) => {
    const formattedEmail = email.toLowerCase().trim();
    const formattedName = formatName(name);
    const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();

    if (isFirebaseConfigured && db) {
      try {
        // Check if user already active in Firestore
        const userDocSnap = await withTimeout(getDoc(doc(db, 'users', formattedEmail)), 4000);
        if (userDocSnap.exists()) {
          return { success: false, message: 'An account with this email already exists.' };
        }

        // Store pending credentials in Firestore pending_signup collection
        const pendingRef = doc(db, 'pending_signups', formattedEmail);
        await withTimeout(setDoc(pendingRef, {
          name: formattedName,
          email: formattedEmail,
          password: password,
          otp: generatedOtp,
          timestamp: Date.now()
        }), 4000);

        // Send OTP email
        await sendOTPEmail(formattedEmail, formattedName, generatedOtp, 'Account Registration');

        // Set pending signup state
        setPendingUser({ email: formattedEmail, password, otp: generatedOtp, name: formattedName });
        setSimulatedOtpNotification({
          email: formattedEmail,
          otp: generatedOtp,
          id: Date.now(),
          type: 'Registration'
        });

        return { success: true, email: formattedEmail };
      } catch (error) {
        console.warn("Firebase Signup failed/timed out:", error);
        if (error.message && error.message.includes("EmailJS")) {
          return { success: false, message: error.message };
        }
        return await fallbackLocalSignupStep1(formattedName, formattedEmail, password, generatedOtp);
      }
    } else {
      try {
        return await fallbackLocalSignupStep1(formattedName, formattedEmail, password, generatedOtp);
      } catch (error) {
        return { success: false, message: error.message };
      }
    }
  };

  const fallbackLocalSignupStep1 = async (name, email, password, generatedOtp) => {
    const userExists = localUsers.some(u => u.email.toLowerCase() === email);
    if (userExists) {
      return { success: false, message: 'An account with this email already exists.' };
    }

    // Try to send email before setting state (bubbles up EmailJS error if fail)
    await sendOTPEmail(email, name, generatedOtp, 'Account Registration');

    setPendingUser({ email, password, otp: generatedOtp, name });
    setSimulatedOtpNotification({
      email,
      otp: generatedOtp,
      id: Date.now(),
      type: 'Registration'
    });

    return { success: true, email };
  };

  // Sign Up Step 2 - Verify OTP and activate account (Firebase or Simulated)
  const verifySignupOTP = async (email, enteredOtp) => {
    const formattedEmail = email.toLowerCase().trim();

    if (!pendingUser || pendingUser.email.toLowerCase() !== formattedEmail) {
      return { success: false, message: 'No active registration session found. Please fill signup details again.' };
    }

    if (isFirebaseConfigured && db) {
      try {
        const pendingRef = doc(db, 'pending_signups', formattedEmail);
        const pendingSnap = await withTimeout(getDoc(pendingRef), 4000);

        if (pendingSnap.exists()) {
          const pendingData = pendingSnap.data();
          if (pendingData.otp === enteredOtp) {
            // Write active user document to users collection in Firestore
            await withTimeout(setDoc(doc(db, 'users', formattedEmail), {
              name: pendingData.name,
              email: formattedEmail,
              password: pendingData.password,
              active: true
            }), 4000);

            // Delete pending registration document from Firestore
            await withTimeout(deleteDoc(pendingRef), 4000);

            setPendingUser(null);
            setSimulatedOtpNotification(null);
            return { success: true };
          }
        }
        return { success: false, message: 'Incorrect verification code. Please check your email inbox.' };
      } catch (error) {
        console.warn("Firebase Signup verification failed/timed out, falling back to local simulation:", error);
        return fallbackLocalVerifySignup(formattedEmail, enteredOtp);
      }
    } else {
      return fallbackLocalVerifySignup(formattedEmail, enteredOtp);
    }
  };

  const fallbackLocalVerifySignup = (email, enteredOtp) => {
    if (pendingUser.otp === enteredOtp) {
      const newUser = {
        email: pendingUser.email,
        password: pendingUser.password,
        name: pendingUser.name,
        active: true
      };
      setLocalUsers(prev => [...prev, newUser]);
      setPendingUser(null);
      setSimulatedOtpNotification(null);
      return { success: true };
    }
    return { success: false, message: 'Incorrect verification code.' };
  };

  // Resend Signup OTP
  const resendSignupOTP = async (email) => {
    const formattedEmail = email.toLowerCase().trim();
    if (!pendingUser || pendingUser.email.toLowerCase() !== formattedEmail) {
      return { success: false, message: 'No registration session found.' };
    }

    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();

    if (isFirebaseConfigured && db) {
      try {
        const pendingRef = doc(db, 'pending_signups', formattedEmail);
        await withTimeout(setDoc(pendingRef, {
          ...pendingUser,
          otp: newOtp
        }, { merge: true }), 4000);

        await sendOTPEmail(formattedEmail, pendingUser.name, newOtp, 'Account Registration');

        setPendingUser(prev => ({ ...prev, otp: newOtp }));
        setSimulatedOtpNotification({
          email: formattedEmail,
          otp: newOtp,
          id: Date.now(),
          type: 'Registration'
        });
        return { success: true };
      } catch (error) {
        console.warn("Firebase resend signup OTP failed:", error);
        if (error.message && error.message.includes("EmailJS")) {
          return { success: false, message: error.message };
        }
        return await fallbackLocalResendSignup(formattedEmail, newOtp);
      }
    } else {
      try {
        return await fallbackLocalResendSignup(formattedEmail, newOtp);
      } catch (error) {
        return { success: false, message: error.message };
      }
    }
  };

  const fallbackLocalResendSignup = async (email, newOtp) => {
    await sendOTPEmail(email, pendingUser.name, newOtp, 'Account Registration');
    setPendingUser(prev => ({ ...prev, otp: newOtp }));
    setSimulatedOtpNotification({
      email,
      otp: newOtp,
      id: Date.now(),
      type: 'Registration'
    });
    return { success: true };
  };


  // ================= LOGIN PHASE FLOW =================

  // Login Step 1 - Check credentials and issue OTP (Firebase or Simulated)
  const login = async (email, password, rememberMe) => {
    const formattedEmail = email.toLowerCase().trim();
    const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();

    if (isFirebaseConfigured && db) {
      try {
        const userDocRef = doc(db, 'users', formattedEmail);
        const userSnap = await withTimeout(getDoc(userDocRef), 4000);
        
        if (userSnap.exists()) {
          const userData = userSnap.data();
          if (userData.password === password) {
            // Write temporary OTP token to a pending_logins collection in Firestore
            const pendingLoginRef = doc(db, 'pending_logins', formattedEmail);
            await withTimeout(setDoc(pendingLoginRef, {
              email: formattedEmail,
              otp: generatedOtp,
              rememberMe,
              timestamp: Date.now()
            }), 4000);

            // Send OTP email
            await sendOTPEmail(formattedEmail, userData.name, generatedOtp, 'Secure Login');

            // Set pending state context
            setPendingLogin({ email: formattedEmail, otp: generatedOtp, rememberMe, name: userData.name });
            setSimulatedOtpNotification({
              email: formattedEmail,
              otp: generatedOtp,
              id: Date.now(),
              type: 'Login'
            });

            return { success: true, otpRequired: true, email: formattedEmail };
          }
        }
        return { success: false, message: 'Invalid email or password.' };
      } catch (error) {
        console.warn("Firebase Login credentials validation failed/timed out:", error);
        if (error.message && error.message.includes("EmailJS")) {
          return { success: false, message: error.message };
        }
        return await fallbackLocalLoginStep1(formattedEmail, password, rememberMe, generatedOtp);
      }
    } else {
      try {
        return await fallbackLocalLoginStep1(formattedEmail, password, rememberMe, generatedOtp);
      } catch (error) {
        return { success: false, message: error.message };
      }
    }
  };

  // Helper for local login Step 1 fallback
  const fallbackLocalLoginStep1 = async (email, password, rememberMe, generatedOtp) => {
    const foundUser = localUsers.find(u => u.email.toLowerCase() === email);
    if (foundUser && foundUser.password === password) {
      // Send OTP email first (bubbles up EmailJS error if fail)
      await sendOTPEmail(email, foundUser.name, generatedOtp, 'Secure Login');

      setPendingLogin({ email, otp: generatedOtp, rememberMe, name: foundUser.name });
      setSimulatedOtpNotification({
        email,
        otp: generatedOtp,
        id: Date.now(),
        type: 'Login'
      });
      return { success: true, otpRequired: true, email };
    }
    return { success: false, message: 'Invalid email or password.' };
  };

  // Verify Login OTP Handler (Firebase or Simulated)
  const verifyLoginOTP = async (email, enteredOtp) => {
    const formattedEmail = email.toLowerCase().trim();

    if (!pendingLogin || pendingLogin.email.toLowerCase() !== formattedEmail) {
      return { success: false, message: 'No active login session found. Please enter credentials again.' };
    }

    if (isFirebaseConfigured && db) {
      try {
        const pendingRef = doc(db, 'pending_logins', formattedEmail);
        const pendingSnap = await withTimeout(getDoc(pendingRef), 4000);

        if (pendingSnap.exists()) {
          const pendingData = pendingSnap.data();
          if (pendingData.otp === enteredOtp) {
            // Credentials and OTP match! Get user profile
            const userSnap = await withTimeout(getDoc(doc(db, 'users', formattedEmail)), 4000);
            const userData = userSnap.data();

            // Delete temporary pending login doc
            await withTimeout(deleteDoc(pendingRef), 4000);

            // Authorize session
            setIsAuthenticated(true);
            const userProfile = { email: formattedEmail, name: userData.name };
            setUser(userProfile);
            localStorage.setItem('ecobin_session', 'active');
            localStorage.setItem('ecobin_user_email', userProfile.email);
            localStorage.setItem('ecobin_user_name', userProfile.name);
            if (pendingData.rememberMe) {
              localStorage.setItem('ecobin_remember_me', 'true');
            } else {
              localStorage.removeItem('ecobin_remember_me');
            }

            setPendingLogin(null);
            setSimulatedOtpNotification(null);
            return { success: true };
          }
        }
        return { success: false, message: 'Incorrect verification code. Please check your email inbox.' };
      } catch (error) {
        console.warn("Firebase OTP verification failed/timed out, falling back to local simulation:", error);
        return fallbackLocalVerifyLogin(formattedEmail, enteredOtp);
      }
    } else {
      return fallbackLocalVerifyLogin(formattedEmail, enteredOtp);
    }
  };

  // Helper for local OTP verification fallback
  const fallbackLocalVerifyLogin = (email, enteredOtp) => {
    if (pendingLogin.otp === enteredOtp) {
      setIsAuthenticated(true);
      const userProfile = { email, name: pendingLogin.name };
      setUser(userProfile);
      localStorage.setItem('ecobin_session', 'active');
      localStorage.setItem('ecobin_user_email', userProfile.email);
      localStorage.setItem('ecobin_user_name', userProfile.name);
      if (pendingLogin.rememberMe) {
        localStorage.setItem('ecobin_remember_me', 'true');
      } else {
        localStorage.removeItem('ecobin_remember_me');
      }

      setPendingLogin(null);
      setSimulatedOtpNotification(null);
      return { success: true };
    }
    return { success: false, message: 'Incorrect verification code.' };
  };

  // Resend Login OTP Handler
  const resendLoginOTP = async (email) => {
    const formattedEmail = email.toLowerCase().trim();
    if (!pendingLogin || pendingLogin.email.toLowerCase() !== formattedEmail) {
      return { success: false, message: 'No active login session found.' };
    }

    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();

    if (isFirebaseConfigured && db) {
      try {
        const pendingRef = doc(db, 'pending_logins', formattedEmail);
        await withTimeout(setDoc(pendingRef, {
          ...pendingLogin,
          otp: newOtp
        }, { merge: true }), 4000);

        await sendOTPEmail(formattedEmail, pendingLogin.name, newOtp, 'Secure Login');

        setPendingLogin(prev => ({ ...prev, otp: newOtp }));
        setSimulatedOtpNotification({
          email: formattedEmail,
          otp: newOtp,
          id: Date.now(),
          type: 'Login'
        });
        return { success: true };
      } catch (error) {
        console.warn("Firebase resend Login OTP failed:", error);
        if (error.message && error.message.includes("EmailJS")) {
          return { success: false, message: error.message };
        }
        return await fallbackLocalResendLogin(formattedEmail, newOtp);
      }
    } else {
      try {
        return await fallbackLocalResendLogin(formattedEmail, newOtp);
      } catch (error) {
        return { success: false, message: error.message };
      }
    }
  };

  // Helper for local resend login OTP fallback
  const fallbackLocalResendLogin = async (email, newOtp) => {
    await sendOTPEmail(email, pendingLogin.name, newOtp, 'Secure Login');
    setPendingLogin(prev => ({ ...prev, otp: newOtp }));
    setSimulatedOtpNotification({
      email,
      otp: newOtp,
      id: Date.now(),
      type: 'Login'
    });
    return { success: true };
  };

  const triggerLogoutConfirmation = () => {
    setShowLogoutModal(true);
  };

  const cancelLogout = () => {
    setShowLogoutModal(false);
  };

  const confirmLogout = () => {
    setIsAuthenticated(false);
    setUser(null);
    localStorage.removeItem('ecobin_session');
    localStorage.removeItem('ecobin_user_email');
    localStorage.removeItem('ecobin_user_name');
    setShowLogoutModal(false);
  };

  const updateProfile = async (newName, newPassword) => {
    if (!user) {
      return { success: false, message: 'You must be logged in to update your profile.' };
    }

    const formattedEmail = user.email.toLowerCase().trim();
    const formattedName = formatName(newName);

    if (isFirebaseConfigured && db) {
      try {
        const userDocRef = doc(db, 'users', formattedEmail);
        const userSnap = await withTimeout(getDoc(userDocRef), 4000);
        
        if (userSnap.exists()) {
          const userData = userSnap.data();
          
          // Check if same password
          if (newPassword && newPassword.trim()) {
            if (userData.password === newPassword) {
              return { success: false, message: 'You have entered your current password. Please choose a different password.' };
            }
          }

          const updates = { name: formattedName };
          if (newPassword && newPassword.trim()) {
            updates.password = newPassword;
          }
          await withTimeout(setDoc(userDocRef, updates, { merge: true }), 4000);
          
          // Update context state
          setUser(prev => ({ ...prev, name: formattedName }));
          localStorage.setItem('ecobin_user_name', formattedName);
          return { success: true };
        }
        return { success: false, message: 'User profile not found in database.' };
      } catch (error) {
        console.warn("Firebase update profile failed/timed out, falling back to local fallback:", error);
        return fallbackLocalUpdateProfile(formattedName, newPassword);
      }
    } else {
      return fallbackLocalUpdateProfile(formattedName, newPassword);
    }
  };

  const fallbackLocalUpdateProfile = (formattedName, newPassword) => {
    const emailToFind = user.email.toLowerCase().trim();
    let userFound = false;

    const foundUser = localUsers.find(u => u.email.toLowerCase() === emailToFind);
    if (foundUser && newPassword && newPassword.trim() && foundUser.password === newPassword) {
      return { success: false, message: 'You have entered your current password. Please choose a different password.' };
    }

    const updatedUsers = localUsers.map(u => {
      if (u.email.toLowerCase() === emailToFind) {
        userFound = true;
        const updated = { ...u, name: formattedName };
        if (newPassword && newPassword.trim()) {
          updated.password = newPassword;
        }
        return updated;
      }
      return u;
    });

    if (userFound) {
      setLocalUsers(updatedUsers);
      setUser(prev => ({ ...prev, name: formattedName }));
      localStorage.setItem('ecobin_user_name', formattedName);
      return { success: true };
    }

    return { success: false, message: 'User profile not found.' };
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        user,
        login,
        signup,
        verifySignupOTP,
        resendSignupOTP,
        verifyLoginOTP,
        resendLoginOTP,
        updateProfile,
        pendingUser,
        pendingLogin,
        simulatedOtpNotification,
        clearOtpNotification: () => setSimulatedOtpNotification(null),
        triggerLogoutConfirmation,
        confirmLogout,
        cancelLogout,
        showLogoutModal,
      }}
    >
      {children}
      
      {/* Logout modal overlay */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm transition-opacity animate-fade-in-up">
          <div className="w-full max-w-md p-6 glass-panel rounded-2xl shadow-2xl border border-white/20 mx-4">
            <div className="flex items-center space-x-3 text-red-500 mb-4">
              <span className="text-3xl">⚠️</span>
              <h3 className="text-xl font-bold font-display text-primary">Confirm Sign Out</h3>
            </div>
            <p className="text-slate-600 mb-6 text-sm">
              Are you sure you want to logout? This will terminate your current active dashboard session.
            </p>
            <div className="flex items-center justify-end space-x-3">
              <button
                onClick={cancelLogout}
                className="px-4 py-2 text-sm font-semibold rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors text-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={confirmLogout}
                className="px-4 py-2 text-sm font-semibold rounded-xl bg-red-600 text-white hover:bg-red-700 hover:shadow-lg transition-all"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
