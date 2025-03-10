document.addEventListener("DOMContentLoaded", () => {
    const loginForm = document.getElementById("login-form");
    const registerForm = document.getElementById("register-form");
    const showRegister = document.getElementById("show-register");
    const showLogin = document.getElementById("show-login");
    const logoutButton = document.getElementById("logout-btn");

    if (showRegister && showLogin) {
        showRegister.addEventListener("click", () => {
            loginForm.style.display = "none";
            registerForm.style.display = "block";
        });

        showLogin.addEventListener("click", () => {
            registerForm.style.display = "none";
            loginForm.style.display = "block";
        });
    }

    // Check if login form exists before adding event listener
    const loginFormElement = document.getElementById("login");
    if (loginFormElement) {
        loginFormElement.addEventListener("submit", (e) => {
            e.preventDefault();

            const email = document.getElementById("login-email")?.value.trim();
            const password = document.getElementById("login-password")?.value.trim();

            if (!email || !password) {
                alert("All fields are required!");
                return;
            }

            fetch("http://localhost:8000/auth/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password })
            })
            .then(response => response.json())
            .then(data => {
                if (data.token) {
                    localStorage.setItem("authToken", data.token);
                    alert("Login successful!");
                    window.location.href = "index.html"; // Redirect to homepage
                } else {
                    alert("Login failed: " + data.message);
                }
            })
            .catch(error => console.error("Error:", error));
        });
    }

    // Check if register form exists before adding event listener
    const registerFormElement = document.getElementById("register");
    if (registerFormElement) {
        registerFormElement.addEventListener("submit", (e) => {
            e.preventDefault();

            const nickname = document.getElementById("register-nickname")?.value.trim();
            const age = document.getElementById("register-age")?.value.trim();
            const email = document.getElementById("register-email")?.value.trim();
            const password = document.getElementById("register-password")?.value.trim();

            if (!nickname || !age || !email || !password) {
                alert("All fields are required!");
                return;
            }

            if (password.length < 6) {
                alert("Password must be at least 6 characters long!");
                return;
            }

            fetch("http://localhost:8000/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ nickname, age, email, password })
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    alert("Registration successful! You can now log in.");
                    window.location.href = "index.html"; // Redirect to login page
                } else {
                    alert("Registration failed: " + data.message);
                }
            })
            .catch(error => console.error("Error:", error));
        });
    }

    // Check if logout button exists before adding event listener
    if (logoutButton) {
        logoutButton.addEventListener("click", () => {
            localStorage.removeItem("authToken"); // Remove session token
            alert("You have been logged out.");
            window.location.href = "index.html"; // Redirect to homepage
        });
    }
});
