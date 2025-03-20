document.addEventListener("DOMContentLoaded", () => {
    const app = document.getElementById("app");
    const navMenu = document.getElementById("navigationMenu");
    let loginNavItem = null;
    let registerNavItem = null;

    // API Base URL (Update this with your actual backend URL)
    const API_BASE_URL = "http://localhost:8080/api/";

    function loadPage(page) {
        const token = sessionStorage.getItem("token");
        if (!token && page !== "login" && page !== "register") {
            page = "login";
        }

        let content = "";

        // Load content for different pages
        switch (page) {
            case "login":
                content = `
                    <div id="login-page">
                        <section class="login-page">
                            <h2>Login</h2>
                            <form id="login-form">
                                <label for="identifier">Email or Username:</label>
                                <input type="text" id="identifier" name="identifier" required>
                                <label for="password">Password:</label>
                                <input type="password" id="password" name="password" required>
                                <button type="submit">Login</button>
                            </form>
                            <p>Don't have an account? <a href="#register" onclick="navigateTo('register')">Register here</a></p>
                            <p id="login-error" class="error"></p>
                        </section>
                    </div>
                `;
                break;

            case "register":
                content = `
                    <div id="register-page">
                        <section class="register-page">
                            <h2>Register</h2>
                            <form id="register-form" method="post">
                                <label for="username">Username:</label>
                                <input type="text" id="username" name="username" required>
                                <label for="first-name">First Name:</label>
                                <input type="text" id="first-name" name="first_name" required>
                                <label for="last-name">Last Name:</label>
                                <input type="text" id="last-name" name="last_name" required>
                                <label for="gender">Gender:</label>
                                <select id="gender" name="gender" required>
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                </select>
                                <label for="birthdate">Birthdate:</label>
                                <input type="date" id="birthdate" name="birthdate" required>
                                <label for="email">E-mail:</label>
                                <input type="email" id="email" name="email" required>
                                <label for="password">Password:</label>
                                <input type="password" id="password" name="password" required>
                                <button type="submit">Register</button>
                            </form>
                            <p>Already have an account? <a href="#login" onclick="navigateTo('login')">Login here</a></p>
                            <p id="register-error" class="error"></p>
                        </section>
                    </div>
                `;
                break;

            case "feed":
                content = `
                    <div id="feed-page">
                        <section class="feed-page">
                            <h2>Posts Feed</h2>
                            <button onclick="navigateTo('create-post')">Create New Post</button>
                            <input type="text" id="search-bar" placeholder="Search posts..." oninput="debouncedSearchPosts()">
                            <select id="category-dropdown" onchange="filterByCategory()">
                                <option value="">All Categories</option>
                                <option value="1">Category 1</option>
                                <option value="2">Category 2</option>
                            </select>
                            <div id="posts-container">
                                <!-- Posts will be dynamically inserted here -->
                            </div>
                        </section>
                    </div>
                `;
                break;

            case "chat":
                content = `
                    <div id="chat-page">
                        <section class="chat-page">
                            <h2>Private Messages</h2>
                            <div id="chat-container">
                                <div id="user-list">
                                    <h3>Online Users</h3>
                                    <ul id="online-users">
                                        <!-- Users will be dynamically inserted here -->
                                    </ul>
                                </div>
                                <div id="chat-window">
                                    <div id="messages-container">
                                        <!-- Messages will be dynamically inserted here -->
                                    </div>
                                    <input type="text" id="message-input" placeholder="Type a message...">
                                    <button onclick="sendMessage()">Send</button>
                                </div>
                            </div>
                        </section>
                    </div>
                `;
                break;

            case "profile":
                content = `
                    <div id="profile-page">
                        <h2>Profile</h2>
                        <div id="user-profile">
                            <!-- User profile info goes here -->
                        </div>
                        <button onclick="logout()">Logout</button>
                    </div>
                `;
                break;

            case "logout":
                content = `
                    <div id="logout-page">
                        <h1>Logging out...</h1>
                    </div>
                `;
                logout();
                break;

            default:
                content = `
                    <div id="404-page">
                        <h1>Page not found</h1>
                    </div>
                `;
                break;
        }

        // Insert the content into the #app div
        app.innerHTML = content;
        attachPageEvents(page);
        toggleNavMenu(page);

        if (page === "feed") {
            fetchPosts();
        }
    }

    function attachPageEvents(page) {
        if (page === "login") {
            document.getElementById("login-form").addEventListener("submit", loginUser);
        } else if (page === "register") {
            document.getElementById("register-form").addEventListener("submit", registerUser);
        }
    }

    function toggleNavMenu(page) {
        if (page === "login" || page === "register") {
            navMenu.style.display = "none";
        } else {
            navMenu.style.display = "block";
        }
    }

    function toggleLoginNavItem() {
        loginNavItem = document.getElementById("login-nav-item");
        registerNavItem = document.getElementById("register-nav-item");
        const token = sessionStorage.getItem("token");
        if (token) {
            loginNavItem.style.display = "none";
            registerNavItem.style.display = "none";
        } else {
            loginNavItem.style.display = "block";
            registerNavItem.style.display = "block";
        }
    }

    async function loginUser(event) {
        event.preventDefault();
        const identifier = document.getElementById("identifier").value;
        const password = document.getElementById("password").value;
        const errorMsg = document.getElementById("login-error");

        try {
            const response = await fetch(`${API_BASE_URL}auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ identifier, password })
            });
            
            if (!response.ok) {
                const errorData = await response.json();
                console.log("Error details:", errorData);
                throw new Error("Login failed");
            }

            const data = await response.json();
            sessionStorage.setItem("token", data.token);
            toggleLoginNavItem();
            navigateTo("feed");
        } catch (error) {
            errorMsg.textContent = error.message;
        }
    }

    async function registerUser(event) {
        event.preventDefault();
        const username = document.getElementById("username").value;
        const firstName = document.getElementById("first-name").value;
        const lastName = document.getElementById("last-name").value;
        const gender = document.getElementById("gender").value;
        const birthdate = document.getElementById("birthdate").value;
        const email = document.getElementById("email").value;
        const password = document.getElementById("password").value;
        const errorMsg = document.getElementById("register-error");

        try {
            const response = await fetch(`${API_BASE_URL}auth/register`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, password, first_name: firstName, last_name: lastName, gender, birthdate, email })
            });

            console.log(JSON.stringify({ username, password, first_name: firstName, last_name: lastName, gender, birthdate, email }))

            if (!response.ok) {
                console.log("response status: ", response.ok)
                console.log("Error details:", response);
                throw new Error("Registration failed");
            }

            navigateTo("login");
        } catch (error) {
            errorMsg.textContent = error.message;
        }
    }

    async function logout() {
        const token = sessionStorage.getItem("token");
        try {
            const response = await fetch(`${API_BASE_URL}auth/logout`, {
                method: "POST",
                headers: { "Authorization": `Bearer ${token}` }
            });

            if (!response.ok) {
                throw new Error("Logout failed");
            }

            sessionStorage.removeItem("token");
            toggleLoginNavItem();
            navigateTo("login");
        } catch (error) {
            console.error("Logout error:", error);
        }
    }

    window.navigateTo = (page) => {
        history.pushState({ page }, "", `#${page}`);
        loadPage(page);
    };

    window.addEventListener("popstate", (event) => {
        if (event.state && event.state.page) {
            loadPage(event.state.page);
        }
    });

    const initialPage = location.hash.substring(1) || "login";
    loadPage(initialPage);
    checkAuth();
    toggleLoginNavItem();

    function checkAuth() {
        const token = sessionStorage.getItem("token");
        if (!token && location.hash !== "#login" && location.hash !== "#register") {
            navigateTo("login");
        }
    }

    window.logout = logout;
});
