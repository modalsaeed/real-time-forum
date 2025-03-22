function navigateTo(page) {
    history.pushState({ page }, "", `#${page}`);
    loadPage(page);
}

function loadPage(page) {
    const app = document.getElementById("app");
    const token = sessionStorage.getItem("token");
    if (!token && page !== "login" && page !== "register") {
        page = "login";
    }

    let content = "";

    switch (page) {
        case "login":
            content = getLoginPageContent();
            break;
        case "register":
            content = getRegisterPageContent();
            break;
        case "feed":
            content = getFeedPageContent();
            break;
        case "chat":
            content = getChatPageContent();
            break;
        case "profile":
            content = getProfilePageContent();
            break;
        case "create-post":
            content = getCreatePostPageContent();
            break;
        case "logout":
            content = getLogoutPageContent();
            logout();
            break;
        default:
            content = get404PageContent();
            break;
    }

    app.innerHTML = content;
    attachPageEvents(page);
    toggleNavMenu(page);

    if (page === "feed") {
        fetchPosts();
    } else if (page === "create-post") {
        fetchCategories();
    }
}

function attachPageEvents(page) {
    if (page === "login") {
        document.getElementById("login-form").addEventListener("submit", loginUser);
    } else if (page === "register") {
        document.getElementById("register-form").addEventListener("submit", registerUser);
    } else if (page === "create-post") {
        document.getElementById("create-post-form").addEventListener("submit", createPost);
    }
}

function toggleNavMenu(page) {
    const navMenu = document.getElementById("navigationMenu");
    if (page === "login" || page === "register") {
        navMenu.style.display = "none";
    } else {
        navMenu.style.display = "block";
    }
}

function toggleLoginNavItem() {
    const loginNavItem = document.getElementById("login-nav-item");
    const registerNavItem = document.getElementById("register-nav-item");
    const token = sessionStorage.getItem("token");
    if (token) {
        loginNavItem.style.display = "none";
        registerNavItem.style.display = "none";
        initializeChat(); // Initialize WebSocket connection after login
    } else {
        loginNavItem.style.display = "block";
        registerNavItem.style.display = "block";
    }
    toggleChatContainer(location.hash.substring(1) || "login");
}