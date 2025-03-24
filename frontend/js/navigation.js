// navigation.js

// Declare routes at the top so they are available for loadPage() calls.
const routes = {
    login: loadLoginPage,    // Defined in auth.js (make sure auth.js exposes these functions)
    register: loadRegisterPage,
    feed: loadFeedPage,      // Defined in posts.js
    chat: loadChatPage,      // Defined in chat.js
    profile: loadProfilePage // (Assume a profile view; implement accordingly)
  };
  
  function loadPage(page) {
    const mainContent = document.getElementById('main-content');
    mainContent.innerHTML = ''; // Clear the content area
  
    // Use the corresponding route function; default to login if not found.
    const viewFunction = routes[page] || loadLoginPage;
    viewFunction();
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
  
  // Expose functions globally.
  window.loadPage = loadPage;
  window.updateNavbar = updateNavbar;
  