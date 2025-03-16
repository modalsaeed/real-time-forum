document.addEventListener("DOMContentLoaded", () => {
    const app = document.getElementById("app");
    
    function loadPage(page) {
        let content = "";

        // Load content for different pages
        switch (page) {
            case "login":
                content = `
                    <div id="login-page">
                        <section class="login-page">
                        <h2>Login</h2>
                        <form id="login-form">
                        <label for="email">Email or Nickname:</label>
                        <input type="text" id="email" name="email" required>
                        <label for="password">Password:</label>
                        <input type="password" id="password" name="password" required>
                        <button type="submit">Login</button>
                        </form>
                        <p>Don't have an account? <a href="#register" onclick="navigateTo('register')">Register here</a></p>
                        </section>
                        </div>
                        `;
                break;

            case "register":
                content = `
                    <div id="register-page">
                       <section class="register-page">
                       <h2>Register</h2>
                       <form id="register-form">
                       <label for="nickname">Nickname:</label>
                       <input type="text" id="nickname" name="nickname" required>
                       <label for="age">Age:</label>
                       <input type="number" id="age" name="age" required>
                       <label for="gender">Gender:</label>
                       <select id="gender" name="gender" required>
                       <option value="male">Male</option>
                       <option value="female">Female</option>
                       <option value="other">Other</option>
                       </select>
                       <label for="first-name">First Name:</label>
                       <input type="text" id="first-name" name="first-name" required>
                       <label for="last-name">Last Name:</label>
                       <input type="text" id="last-name" name="last-name" required>
                       <label for="email">E-mail:</label>
                       <input type="email" id="email" name="email" required>
                       <label for="password">Password:</label>
                       <input type="password" id="password" name="password" required>
                       <button type="submit">Register</button>
                       </form>
                       <p>Already have an account? <a href="#login" onclick="navigateTo('login')">Login here</a></p>
                       </section>
                       </div>
                `;
                break;

            case "feed":
                content = `
                    <div id="feed-page">
                    <section class="feed-page">
                    <h2>Post Feed</h2>
                    <button onclick="navigateTo('create-post')">Create New Post</button>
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
                        <!-- Place profile page content here -->
                        <h1>Profile</h1>
                        <div id="user-profile">
                            <!-- User profile info goes here -->
                        </div>
                    </div>
                `;
                break;

            case "logout":
                content = `
                    <div id="logout-page">
                        <!-- Place logout page content here -->
                        <h1>Logout</h1>
                        <button>Logout</button>
                    </div>
                `;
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
});
