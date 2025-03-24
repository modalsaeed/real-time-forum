// navigation.js

// Ensure the view functions are available from the global scope
const routes = {
    login: window.loadLoginPage,
    register: window.loadRegisterPage,
    feed: window.loadFeedPage,
    chat: window.loadChatPage,
    // If a profile view is not implemented, you can default to feed:
    profile: window.loadProfilePage || window.loadFeedPage
  };
  
  function loadPage(page) {
    const mainContent = document.getElementById('main-content');
    mainContent.innerHTML = ''; // Clear current content
  
    // Look up the view function by page key (default to login if not found)
    const viewFunction = routes[page] || window.loadLoginPage;
    viewFunction();
  }
  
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
  
  // Expose functions globally.
  window.loadPage = loadPage;
  window.updateNavbar = updateNavbar;
  