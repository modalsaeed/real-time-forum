// navigation.js

<<<<<<< HEAD
// Ensure the view functions are available before calling them
const routes = {
    login: () => window.loadLoginPage?.(),
    register: () => window.loadRegisterPage?.(),
    feed: () => window.loadFeedPage?.(),
    profile: () => window.loadProfilePage?.()
    // Chat route removed since it's now always visible
};

function loadPage(page) {
    const mainContent = document.getElementById('main-content');
    if (!mainContent) {
        console.error('Error: #main-content not found in the DOM.');
        return;
    }
    
    mainContent.replaceChildren(); // More efficient than innerHTML=''

    if (!(page in routes)) {
        console.warn(`Warning: Attempted to load unknown page "${page}". Redirecting to login.`);
    }

    const viewFunction = routes[page] || window.loadLoginPage;
    viewFunction();
}

function updateNavbar(isAuthenticated, username = '') {
    const navbar = document.getElementById('navbar');
    if (!navbar) {
        console.error('Error: #navbar not found in the DOM.');
        return;
    }

    navbar.innerHTML = ''; // Clear existing navbar

    const navLeft = document.createElement('div');
    navLeft.classList.add('nav-left');

    const navRight = document.createElement('div');
    navRight.classList.add('nav-right');

    if (isAuthenticated) {
        navLeft.appendChild(createNavButton('Feed', 'feed'));
        navLeft.appendChild(createNavButton('Profile', 'profile'));

        const usernameSpan = document.createElement('span');
        usernameSpan.classList.add('username-display');
        usernameSpan.textContent = username;

        const logoutButton = createNavButton('Logout');
        logoutButton.onclick = logout;

        navRight.appendChild(usernameSpan);
        navRight.appendChild(logoutButton);
    } else {
        navLeft.appendChild(createNavButton('Login', 'login'));
        navLeft.appendChild(createNavButton('Register', 'register'));
    }

    navbar.appendChild(navLeft);
    navbar.appendChild(navRight);
}

// Helper function to create navigation buttons
function createNavButton(text, page = null) {
    const button = document.createElement('button');
    button.textContent = text;
    if (page) {
        button.onclick = () => loadPage(page);
    }
    return button;
}

// Expose functions globally
window.loadPage = loadPage;
window.updateNavbar = updateNavbar;
=======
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
>>>>>>> 0df126d5040d2359cbbdb31d5e3eddba3e119d82
