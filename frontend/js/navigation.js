// navigation.js

// Define the valid routes for the application
const validRoutes = [
    'login',
    'register',
    'feed',
    'profile',
    // Add your other valid routes
];

// Check if a route is valid
function isValidRoute(route) {
    if (validRoutes.includes(route)) return true;
    // Special case for post details URLs
    if (route.startsWith('post/') && route.split('/').length >= 2) {
        const postId = route.split('/')[1];
        return !isNaN(postId) && postId.trim() !== '';
    }
    return false;
}

// Handle route navigation
function loadPage(page) {
    const mainContent = document.getElementById('main-content');
    mainContent.innerHTML = ''; // Clear current content
    
    // If no page specified, default to feed
    if (!page) {
        page = 'feed';
    }
    
    // Check if this is a valid route
    let isValid = false;
    
    if (validRoutes.includes(page)) {
        isValid = true;
    } else if (page.startsWith('post/')) {
        // Check if it's a post with a valid ID
        const postId = page.split('/')[1];
        if (postId && !isNaN(postId)) {
            isValid = true;
        }
    }
    
    if (!isValid) {
        // Invalid route - show 404 page
        loadNotFoundPage();
        if (window.location.pathname.substring(1) !== 'not-found') {
            history.pushState(null, null, '/not-found');
        }
        return;
    }
    
    // Valid route - handle as normal
    if (page === 'login') {
        loadLoginPage();
    } else if (page === 'register') {
        loadRegisterPage();
    } else if (page === 'feed') {
        loadFeedPage();
    } else if (page === 'profile') {
        loadProfilePage();
    } else if (page.startsWith('post/')) {
        const postId = page.split('/')[1];
        loadPostDetails(postId);
    }
    
    // Update URL if needed
    if (window.location.pathname.substring(1) !== page) {
        history.pushState(null, null, `/${page}`);
    }
}

// Parse the initial route on page load
function initializeRouter() {
    // Get current path from URL
    let path = window.location.pathname.substring(1);
    
    // Default to feed if no path
    if (!path) {
        path = 'feed';
    }
    
    // Load the appropriate page
    loadPage(path);
}

// Handle browser back/forward navigation
window.addEventListener('popstate', () => {
    const path = window.location.pathname.substring(1) || 'feed';
    loadPage(path);
});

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

// Expose functions globally
window.loadPage = loadPage;
window.initializeRouter = initializeRouter;
