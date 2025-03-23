const routes = {
    '/': showHomePage,
    '/login': showLoginPage,
    '/register': showRegisterPage,
    '/posts': showPostsPage,
    '/chat': showChatPage,
    '/profile': showProfilePage,
};

function router() {
    const path = window.location.pathname;
    const route = routes[path] || showNotFoundPage;
    route();
}

function navigateTo(path) {
    window.history.pushState({}, path, window.location.origin + path);
    router();
}

window.addEventListener('popstate', router);

document.addEventListener('DOMContentLoaded', () => {
    document.body.addEventListener('click', (e) => {
        if (e.target.matches('[data-link]')) {
            e.preventDefault();
            navigateTo(e.target.href);
        }
    });
    router();
});
