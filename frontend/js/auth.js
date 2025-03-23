async function registerUser(userData) {
    const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData),
    });
    return response.json();
}

async function loginUser(credentials) {
    const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
    });
    return response.json();
}

async function logoutUser() {
    await fetch('/api/auth/logout', { method: 'POST' });
    updateNavLinks();
    navigateTo('/login');
}

async function checkSession() {
    const response = await fetch('/api/session');
    if (response.ok) {
        const user = await response.json();
        updateNavLinks(user);
        return user;
    } else {
        updateNavLinks();
        return null;
    }
}

function updateNavLinks(user = null) {
    const nav = document.getElementById('nav-links');
    nav.innerHTML = '';
    if (user) {
        nav.innerHTML = `
            <a href="/posts" data-link>Posts</a>
            <a href="/chat" data-link>Chat</a>
            <a href="/profile" data-link>Profile</a>
            <a href="#" id="logout-link">Logout</a>
        `;
        document.getElementById('logout-link').addEventListener('click', (e) => {
            e.preventDefault();
            logoutUser();
        });
    } else {
        nav.innerHTML = `
            <a href="/login" data-link>Login</a>
            <a href="/register" data-link>Register</a>
        `;
    }
}
