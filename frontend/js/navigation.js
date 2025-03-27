// navigation.js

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
