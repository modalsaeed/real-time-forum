// navigation.js

// Simple router: map page names to view functions.
const routes = {
    login: loadLoginPage,
    register: loadRegisterPage,
    feed: loadFeedPage,
    chat: loadChatPage,
    profile: loadProfilePage,
  };
  
  // Load a given page by its key.
  function loadPage(page) {
    // Clear main content area.
    const mainContent = document.getElementById('main-content');
    mainContent.innerHTML = '';
  
    // Call the corresponding view function (or default to login).
    (routes[page] || loadLoginPage)();
  }
  
  // Update the navigation bar based on authentication status.
  function updateNavbar(isAuthenticated) {
    const navbar = document.getElementById('navbar');
    if (isAuthenticated) {
      navbar.innerHTML = `
        <button onclick="loadPage('feed')">Feed</button>
        <button onclick="loadPage('chat')">Chat</button>
        <button onclick="loadPage('profile')">Profile</button>
        <button onclick="logout()">Logout</button>
      `;
    } else {
      navbar.innerHTML = `
        <button onclick="loadPage('login')">Login</button>
        <button onclick="loadPage('register')">Register</button>
      `;
    }
  }
  
  // Expose navigation functions globally.
  window.loadPage = loadPage;
  window.updateNavbar = updateNavbar;
  