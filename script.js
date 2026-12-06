const projectUrl = "https://irepnmhnyolqzkyngzpw.supabase.co";
const anonKey = "sb_publishable_XzIYcHhEhypSYPhYMVL_4Q_jQpT_xOz"; // Ensure this is from irepnmhnyolqzkyngzpw

const supabaseClient = window.supabase
  ? window.supabase.createClient(projectUrl, anonKey)
  : null;

function updateUserUI(name, avatarUrl) {
  if (name) {
    sessionStorage.setItem('currentUser', name);
    const displayUsername = document.getElementById('displayUsername');
    if (displayUsername) displayUsername.textContent = name.toUpperCase();

    const accountUsernameText = document.getElementById('accountUsernameText');
    if (accountUsernameText) accountUsernameText.textContent = name.toUpperCase();
  }

  if (avatarUrl) {
    sessionStorage.setItem('userAvatar', avatarUrl);
    const avatarCircle = document.getElementById('avatarCircle');
    if (avatarCircle) {
      avatarCircle.innerHTML = `<img src="${avatarUrl}" alt="${name || 'User'}'s profile icon" referrerpolicy="no-referrer" />`;
    }
    const profileAvatarDisplay = document.getElementById('profileAvatarDisplay');
    if (profileAvatarDisplay) {
      profileAvatarDisplay.innerHTML = `<img src="${avatarUrl}" alt="${name || 'User'}'s profile icon" referrerpolicy="no-referrer" />`;
    }
  } else if (name) {
    const avatarInitial = document.getElementById('avatarInitial');
    if (avatarInitial) avatarInitial.textContent = name.charAt(0).toUpperCase();
  }
}

function syncUserFromSession(session) {
  if (!session?.user) return;
  const meta = session.user.user_metadata || {};
  const displayName =
    meta.full_name ||
    meta.name ||
    session.user.email?.split('@')[0] ||
    'USER';
  const avatarUrl = meta.avatar_url || meta.picture || '';

  sessionStorage.setItem('isLoggedIn', 'true');

  const finalName = sessionStorage.getItem('customUsername') || displayName;
  const finalAvatar = sessionStorage.getItem('customAvatar') || avatarUrl;

  updateUserUI(finalName, finalAvatar);
}

async function handleLogout() {
  if (supabaseClient) {
    try {
      await supabaseClient.auth.signOut();
    } catch (e) {
      console.error('Sign out error:', e);
    }
  }
  sessionStorage.clear();
  window.location.href = 'login.html';
}

document.addEventListener('DOMContentLoaded', async () => {
  // =========================================
  // 0. CATCH OAUTH REDIRECT ERRORS EARLY
  // =========================================
  const urlParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const oauthError = urlParams.get('error_description') || hashParams.get('error_description');

  if (oauthError) {
    console.error('Google OAuth Error:', oauthError);
    if (!document.getElementById('loginForm')) {
      sessionStorage.setItem('oauthErrorMsg', `Google login failed: ${oauthError}`);
      window.location.href = 'login.html';
      return;
    }
  }

  // =========================================
  // 1. SYNC SUPABASE OAUTH SESSION FIRST
  // =========================================
  if (supabaseClient) {
    supabaseClient.auth.onAuthStateChange((_event, session) => {
      if (session) syncUserFromSession(session);
    });

    try {
      const { data: { session } } = await supabaseClient.auth.getSession();
      if (session) syncUserFromSession(session);
    } catch (err) {
      console.error('Supabase session sync error:', err);
    }
  }

  // =========================================
  // 2. LOGIN PAGE & SOCIAL OAUTH
  // =========================================
  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const rememberMeCheckbox = document.getElementById('rememberMe');
    const togglePasswordBtn = document.getElementById('togglePassword');
    const forgotPasswordLink = document.getElementById('forgotPasswordLink');
    const formMessage = document.getElementById('formMessage');
    const googleBtn = document.querySelector('.social-btn[data-provider="Google"]');

    const showMessage = (text, type) => {
      formMessage.textContent = text;
      formMessage.className = `form-message ${type}`;
    };

    const pendingOAuthError = sessionStorage.getItem('oauthErrorMsg');
    if (pendingOAuthError) {
      showMessage(pendingOAuthError, 'error');
      sessionStorage.removeItem('oauthErrorMsg');
    }

    const savedUsername = localStorage.getItem('savedUsername');
    if (savedUsername) {
      usernameInput.value = savedUsername;
      rememberMeCheckbox.checked = true;
    }

    togglePasswordBtn.addEventListener('click', () => {
      const isPassword = passwordInput.type === 'password';
      passwordInput.type = isPassword ? 'text' : 'password';
      togglePasswordBtn.textContent = isPassword ? 'Hide' : 'Show';
    });

    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const username = usernameInput.value.trim();
      const password = passwordInput.value.trim();

      if (!username || !password) {
        return showMessage('Please fill in both username and password.', 'error');
      }
      if (password.length < 6) {
        return showMessage('Password must be at least 6 characters.', 'error');
      }

      if (rememberMeCheckbox.checked) {
        localStorage.setItem('savedUsername', username);
      } else {
        localStorage.removeItem('savedUsername');
      }

      showMessage(`Welcome, ${username}! Logging in...`, 'success');
      setTimeout(() => {
        sessionStorage.setItem('isLoggedIn', 'true');
        sessionStorage.setItem('currentUser', username);
        window.location.href = 'index.html';
      }, 800);
    });

    forgotPasswordLink.addEventListener('click', (e) => {
      e.preventDefault();
      const username = usernameInput.value.trim();
      if (username) {
        showMessage(`Password reset link sent to ${username}.`, 'success');
      } else {
        showMessage('Enter your username first to reset your password.', 'error');
        usernameInput.focus();
      }
    });

    if (googleBtn) {
      googleBtn.addEventListener('click', async () => {
        if (!supabaseClient) {
          return showMessage('Supabase SDK not loaded. Check your internet connection.', 'error');
        }
        if (window.location.protocol === 'file:') {
          return showMessage('Open this site using Live Server or Netlify, not file://.', 'error');
        }

        showMessage('Redirecting to Google...', 'success');

        const redirectUrl = window.location.hostname.includes('netlify.app')
          ? 'https://tangy-commission-website.netlify.app/index.html'
          : `${window.location.origin}/index.html`;

        const { error } = await supabaseClient.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: redirectUrl }
        });

        if (error) {
          showMessage(`Google sign-in failed: ${error.message}`, 'error');
        }
      });
    }
  }

  // =========================================
  // 3. NAVBAR USER PROFILE & DROPDOWN
  // =========================================
  const userProfileBtn = document.getElementById('userProfile');
  const userDropdown = document.getElementById('userDropdown');
  const logoutBtn = document.getElementById('logoutBtn');

  if (userProfileBtn && userDropdown) {
    const savedUser = sessionStorage.getItem('currentUser');
    const savedAvatar = sessionStorage.getItem('userAvatar');

    if (savedUser) {
      updateUserUI(savedUser, savedAvatar);
    }

    userProfileBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = userDropdown.classList.toggle('open');
      userProfileBtn.setAttribute('aria-expanded', isOpen);
    });

    userProfileBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        userProfileBtn.click();
      }
    });

    document.addEventListener('click', (e) => {
      if (!userDropdown.contains(e.target) && !userProfileBtn.contains(e.target)) {
        userDropdown.classList.remove('open');
        userProfileBtn.setAttribute('aria-expanded', 'false');
      }
    });

    if (logoutBtn) logoutBtn.addEventListener('click', handleLogout);
  }

  // =========================================
  // 4. PORTFOLIO CAROUSEL
  // =========================================
  const activeImg = document.getElementById('activeImg');
  if (activeImg) {
    const portfolioData = {
      character: [
        'images/artfight.aslan.png',
        'images/artfight.davinita.png',
        'images/artfight.lydia.png',
        'images/artfight.kala.png',
        'images/persona.artfight.png'
      ],
      scenic: [
        'images/he.png',
        'images/kleinmywife.png',
        'images/peak.png',
        'images/ruikasa.png',
        'images/tsukasa.png'
      ],
      commissioned: [
        "images/@bondrood's coms.png",
        "images/@moonie's coms.png",
        "images/@mygraineum coms.png",
        'images/bars.png',
        'images/febs coms1.png'
      ]
    };

    let currentCategory = 'character';
    let currentIndex = 0;

    const catButtons = document.querySelectorAll('.cat-pill');
    const prevImg = document.getElementById('prevImg');
    const nextImg = document.getElementById('nextImg');
    const dotsContainer = document.getElementById('carouselDots');
    const activeCard = document.getElementById('activeCard');
    const prevCard = document.getElementById('prevCard');
    const nextCard = document.getElementById('nextCard');

    const stepSlide = (delta, dir) => {
      const total = portfolioData[currentCategory].length;
      currentIndex = (currentIndex + delta + total) % total;
      renderCarousel(dir);
    };

    function renderCarousel(direction = 'fade') {
      const items = portfolioData[currentCategory];
      const total = items.length;

      prevImg.src = items[(currentIndex - 1 + total) % total];
      activeImg.src = items[currentIndex];
      nextImg.src = items[(currentIndex + 1) % total];

      const animClass = `anim-${direction}`;
      [activeCard, prevCard, nextCard].forEach((card) => {
        card.classList.remove('anim-next', 'anim-prev', 'anim-fade');
        void card.offsetWidth;
        card.classList.add(animClass);
      });

      dotsContainer.innerHTML = '';
      items.forEach((_, idx) => {
        const dot = document.createElement('button');
        dot.className = `dot ${idx === currentIndex ? 'active' : ''}`;
        dot.setAttribute('aria-label', `Slide ${idx + 1}`);
        dot.addEventListener('click', () => {
          const dir = idx > currentIndex ? 'next' : idx < currentIndex ? 'prev' : 'fade';
          currentIndex = idx;
          renderCarousel(dir);
        });
        dotsContainer.appendChild(dot);
      });
    }

    catButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        catButtons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        currentCategory = btn.getAttribute('data-category');
        currentIndex = 0;
        renderCarousel('fade');
      });
    });

    document.getElementById('prevBtn').addEventListener('click', () => stepSlide(-1, 'prev'));
    document.getElementById('nextBtn').addEventListener('click', () => stepSlide(1, 'next'));
    prevCard.addEventListener('click', () => stepSlide(-1, 'prev'));
    nextCard.addEventListener('click', () => stepSlide(1, 'next'));

    document.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') stepSlide(1, 'next');
      if (e.key === 'ArrowLeft') stepSlide(-1, 'prev');
    });

    renderCarousel('fade');
  }

  // =========================================
  // 5. ACCOUNT / PROFILE PAGE
  // =========================================
  const accountUsernameText = document.getElementById('accountUsernameText');
  if (accountUsernameText) {
    const accountUsernameInput = document.getElementById('accountUsernameInput');
    const editUsernameBtn = document.getElementById('editUsernameBtn');
    const avatarUploadInput = document.getElementById('avatarUploadInput');
    const profileAvatarDisplay = document.getElementById('profileAvatarDisplay');
    const accountDescription = document.getElementById('accountDescription');
    const accountStatusMsg = document.getElementById('accountStatusMsg');
    const accountLogoutBtn = document.getElementById('accountLogoutBtn');

    const currentUser = sessionStorage.getItem('currentUser') || 'USERNAME';
    const savedAvatar = sessionStorage.getItem('userAvatar');

    accountUsernameText.textContent = currentUser.toUpperCase();
    accountDescription.value = sessionStorage.getItem('userDescription') || '';

    if (savedAvatar) {
      profileAvatarDisplay.innerHTML = `<img src="${savedAvatar}" alt="${currentUser}'s profile icon" referrerpolicy="no-referrer" />`;
    }

    const flashStatus = (msg) => {
      accountStatusMsg.textContent = msg;
      setTimeout(() => { accountStatusMsg.textContent = ''; }, 2000);
    };

    avatarUploadInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        sessionStorage.setItem('customAvatar', reader.result);
        updateUserUI(sessionStorage.getItem('currentUser'), reader.result);
        flashStatus('Profile icon updated!');
      };
      reader.readAsDataURL(file);
    });

    editUsernameBtn.addEventListener('click', () => {
      const isEditing = !accountUsernameInput.classList.contains('hidden');

      if (!isEditing) {
        accountUsernameInput.value = accountUsernameText.textContent;
        accountUsernameText.classList.add('hidden');
        accountUsernameInput.classList.remove('hidden');
        editUsernameBtn.textContent = 'save username';
        accountUsernameInput.focus();
      } else {
        const newName = accountUsernameInput.value.trim();
        if (newName) {
          sessionStorage.setItem('customUsername', newName);
          if (localStorage.getItem('savedUsername')) {
            localStorage.setItem('savedUsername', newName);
          }
          updateUserUI(newName, sessionStorage.getItem('userAvatar'));
          flashStatus('Username saved!');
        }
        accountUsernameInput.classList.add('hidden');
        accountUsernameText.classList.remove('hidden');
        editUsernameBtn.textContent = 'edit username';
      }
    });

    accountUsernameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        editUsernameBtn.click();
      }
    });

    accountDescription.addEventListener('input', () => {
      sessionStorage.setItem('userDescription', accountDescription.value);
    });

    accountLogoutBtn.addEventListener('click', handleLogout);
  }

  // =========================================
  // 6. DARK / LIGHT MODE TOGGLE
  // =========================================
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const homeHeroImg = document.getElementById('homeHeroImg');
  const aboutAvatarImg = document.getElementById('aboutAvatarImg');
  const portfolioHeroImg = document.getElementById('portfolioHeroImg');
  const commissionsHeroImg = document.getElementById('commissionsHeroImg');
  const pricingModelImg = document.getElementById('pricingModelImg');

  function applyTheme(isDark) {
    document.body.classList.toggle('dark-mode', isDark);
    if (themeToggleBtn) {
      themeToggleBtn.textContent = isDark ? '☀️' : '🌙';
    }
    [
      homeHeroImg,
      aboutAvatarImg,
      portfolioHeroImg,
      commissionsHeroImg,
      pricingModelImg
    ].forEach((img) => {
      if (!img) return;
      const nextSrc = isDark
        ? img.getAttribute('data-dark-src')
        : img.getAttribute('data-light-src');
      if (nextSrc) img.src = nextSrc;
    });
  }

  applyTheme(localStorage.getItem('theme') === 'dark');

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const nextIsDark = !document.body.classList.contains('dark-mode');
      localStorage.setItem('theme', nextIsDark ? 'dark' : 'light');
      applyTheme(nextIsDark);
    });
  }
});