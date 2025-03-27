// navigation.js

// Ensure the view functions are available from the global scope
const routes = {
    login: window.loadLoginPage,
    register: window.loadRegisterPage,
    feed: window.loadFeedPage,
    profile: window.loadProfilePage
    // Remove chat route since it's now always visible
  };
  
  function loadPage(page) {
    const mainContent = document.getElementById('main-content');
    mainContent.innerHTML = ''; // Clear current content
  
    // Look up the view function by page key (default to login if not found)
    const viewFunction = routes[page] || window.loadLoginPage;
    viewFunction();
  }
  
  function updateNavbar(isAuthenticated, username = '') {
    const navbar = document.getElementById('navbar');
    if (isAuthenticated) {
        navbar.innerHTML = `
            <div class="nav-left">
                <button onclick="loadPage('feed')">Feed</button>
                <button onclick="loadPage('profile')">Profile</button>
            </div>
            <div class="nav-right">
                <span class="username-display">${username}</span>
                <button onclick="logout()">Logout</button>
            </div>
        `;
    } else {
        navbar.innerHTML = `
            <div class="nav-left">
                <button onclick="loadPage('login')">Login</button>
                <button onclick="loadPage('register')">Register</button>
            </div>
        `;
    }
}
  
  // Expose functions globally.
  window.loadPage = loadPage;
  window.updateNavbar = updateNavbar;
