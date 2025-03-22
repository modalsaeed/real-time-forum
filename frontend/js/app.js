document.addEventListener("DOMContentLoaded", () => {
    const app = document.getElementById("app");
    const navMenu = document.getElementById("navigationMenu");
    let loginNavItem = null;
    let registerNavItem = null;

    // API Base URL (Update this with your actual backend URL)
    const API_BASE_URL = "http://localhost:8080/api/";

    let socket = null;

    function toggleChatContainer(page) {
        const chatContainer = document.getElementById("chat-container");
        if (page === "login" || page === "register") {
            chatContainer.style.display = "none";
        } else {
            chatContainer.style.display = "block";
        }
    }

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
                                    <div id="message-input-container">
                                        <input type="text" id="message-input" placeholder="Type a message...">
                                        <button id="send-message-button" onclick="sendMessage()">Send</button>
                                    </div>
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
                            <img src="" alt="Profile Image" id="profile-image">
                            <p><strong>Username:</strong> <span id="profile-username"></span></p>
                            <p><strong>Email:</strong> <span id="profile-email"></span></p>
                            <p><strong>Birthdate:</strong> <span id="profile-birthdate"></span></p>
                            <p><strong>Gender:</strong> <span id="profile-gender"></span></p>
                            <p><strong>First Name:</strong> <span id="profile-first-name"></span></p>
                            <p><strong>Last Name:</strong> <span id="profile-last-name"></span></p>
                            <p><strong>Join Date:</strong> <span id="profile-join-date"></span></p>
                        </div>
                        <button onclick="logout()">Logout</button>
                    </div>
                `;
                break;

            case "create-post":
                content = `
                    <div id="create-post-page">
                        <h2>Create New Post</h2>
                        <form id="create-post-form">
                            <input type="text" id="post-title" name="title" placeholder="Title" required>
                            <textarea id="post-content" name="content" placeholder="Content" required></textarea>
                            <div id="categories-container">
                                <label for="post-categories">Categories:</label>
                                <select id="post-categories" name="categories" multiple required>
                                    <!-- Categories will be dynamically inserted here -->
                                </select>
                            </div>
                            <button type="submit">Create Post</button>
                        </form>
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
        toggleChatContainer(page);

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
            initializeChat(); // Initialize WebSocket connection after login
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

    function renderProfilePage(user) {
        return `
            <div id="profile-page">
                <h1>Profile</h1>
                <img src="${user.image_path}" alt="Profile Image">
                <p><strong>Username:</strong> <span id="profile-username">${user.username}</span></p>
                <p><strong>Email:</strong> <span id="profile-email">${user.email}</span></p>
                <p><strong>Birthdate:</strong> <span id="profile-birthdate">${user.birthdate}</span></p>
                <p><strong>Gender:</strong> <span id="profile-gender">${user.gender}</span></p>
                <p><strong>First Name:</strong> <span id="profile-first-name">${user.first_name}</span></p>
                <p><strong>Last Name:</strong> <span id="profile-last-name">${user.last_name}</span></p>
                <p><strong>Join Date:</strong> <span id="profile-join-date">${user.join_date}</span></p>
            </div>
        `;
    }

    async function fetchCategories() {
        const token = sessionStorage.getItem("token");
        try {
            const response = await fetch(`${API_BASE_URL}categories`, {
                method: "GET",
                headers: { "Authorization": `Bearer ${token}` }
            });

            if (!response.ok) {
                throw new Error("Failed to fetch categories");
            }

            const categories = await response.json();
            console.log("Fetched categories:", categories); // Log the fetched categories

            // Ensure categories is an array
            if (!Array.isArray(categories)) {
                throw new Error("Categories response is not an array");
            }

            displayCategories(categories);
        } catch (error) {
            console.error("Fetch categories error:", error);
        }
    }

    function displayCategories(categories) {
        const categoriesSelect = document.getElementById("post-categories");
        categoriesSelect.innerHTML = categories.map(category => `
            <option value="${category.id}">${category.name}</option>
        `).join('');
    }

    async function createPost(event) {
        event.preventDefault();
        const token = sessionStorage.getItem("token");
        if (!token) {
            alert("You need to be logged in to create a post.");
            navigateTo("login");
            return;
        }

        const title = document.getElementById("post-title").value;
        const content = document.getElementById("post-content").value;
        const categoriesSelect = document.getElementById("post-categories");
        const categories = Array.from(categoriesSelect.selectedOptions).map(option => option.value);

        try {
            const response = await fetch(`${API_BASE_URL}posts`, {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ title, content, categories })
            });

            if (response.status === 401) {
                alert("Session expired. Please log in again.");
                navigateTo("login");
                return;
            }

            if (!response.ok) {
                const errorData = await response.json();
                console.error("Error details:", errorData);
                throw new Error("Failed to create post");
            }

            navigateTo("feed");
        } catch (error) {
            console.error("Create post error:", error);
        }
    }

    function initializeChat() {
        const token = sessionStorage.getItem("token");
        if (!token) {
            alert("You need to be logged in to use the chat.");
            navigateTo("login");
            return;
        }

        socket = new WebSocket(`ws://localhost:8080/api/chat`);

        socket.onopen = () => {
            console.log("WebSocket connection established");
            socket.send(JSON.stringify({ type: "user_list_request", sender_id: getUserId() }));
        };

        socket.onmessage = (event) => {
            const message = JSON.parse(event.data);
            handleMessage(message);
        };

        socket.onclose = () => {
            console.log("WebSocket connection closed");
        };

        socket.onerror = (error) => {
            console.error("WebSocket error:", error);
        };
    }

    function handleMessage(message) {
        switch (message.type) {
            case "user_list_response":
                displayOnlineUsers(JSON.parse(message.content));
                break;
            case "chat":
                displayMessage(message);
                break;
        }
    }

    function displayOnlineUsers(users) {
        const onlineUsersList = document.getElementById("online-users");
        onlineUsersList.innerHTML = users.map(user => `
            <li onclick="startChat('${user.id}')">${user.username}</li>
        `).join('');
    }

    function displayMessage(message, isOwnMessage = false) {
        const messagesContainer = document.getElementById("messages-container");
        const messageElement = document.createElement("div");
        messageElement.classList.add("chat-message");
        if (isOwnMessage) {
            messageElement.classList.add("own-message");
        }
        messageElement.textContent = message.content;
        messagesContainer.appendChild(messageElement);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    function fetchOnlineUsers() {
        const token = sessionStorage.getItem("token");
        fetch(`${API_BASE_URL}users/online`, {
            method: "GET",
            headers: { "Authorization": `Bearer ${token}` }
        })
        .then(response => response.json())
        .then(users => {
            const onlineUsersList = document.getElementById("online-users");
            onlineUsersList.innerHTML = users.map(user => `
                <li onclick="startChat('${user.id}')">${user.username}</li>
            `).join('');
        })
        .catch(error => {
            console.error("Error fetching online users:", error);
        });
    }

    function startChat(userId) {
        const chatWindow = document.getElementById("chat-window");
        chatWindow.dataset.userId = userId;
        document.getElementById("messages-container").innerHTML = "";
    }

    function sendMessage() {
        const messageInput = document.getElementById("message-input");
        const message = messageInput.value;
        const userId = document.getElementById("chat-window").dataset.userId;

        if (message && userId) {
            const msg = {
                receiver_id: userId,
                content: message,
                type: "chat"
            };
            socket.send(JSON.stringify(msg));
            messageInput.value = "";
            displayMessage(msg, true);
        }
    }

    function debouncedSearchPosts() {
        // Implement debounced search posts functionality
    }

    function fetchPosts() {
        // Implement fetch posts functionality
    }

    function fetchComments() {
        // Implement fetch comments functionality
    }

    function editPost() {
        // Implement edit post functionality
    }

    function deletePost() {
        // Implement delete post functionality
    }

    function createCategory() {
        // Implement create category functionality
    }

    function editCategory() {
        // Implement edit category functionality
    }

    function deleteCategory() {
        // Implement delete category functionality
    }

    function fetchPostsByCategory() {
        // Implement fetch posts by category functionality
    }

    function searchPosts() {
        // Implement search posts functionality
    }

    function filterByCategory() {
        // Implement filter by category functionality
    }

    window.sendMessage = sendMessage;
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
    window.startChat = startChat;
    window.sendMessage = sendMessage;
    window.debouncedSearchPosts = debouncedSearchPosts;
    window.fetchPosts = fetchPosts;
    window.fetchComments = fetchComments;
    window.createPost = createPost;
    window.editPost = editPost;
    window.deletePost = deletePost;
    window.fetchCategories = fetchCategories;
    window.createCategory = createCategory;
    window.editCategory = editCategory;
    window.deleteCategory = deleteCategory;
    window.fetchPostsByCategory = fetchPostsByCategory;
    window.searchPosts = searchPosts;
    window.filterByCategory = filterByCategory;
});
