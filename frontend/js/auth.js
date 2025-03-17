document.addEventListener("DOMContentLoaded", () => {
    const loginForm = document.getElementById("login-form");
    const registerForm = document.getElementById("register-form");

    function checkAuth() {
        const token = localStorage.getItem("token");
        if (!token && location.hash !== "#login" && location.hash !== "#register") {
            navigateTo("login");
        }
    }

    function logout() {
        localStorage.removeItem("token");
        alert("Logged out successfully");
        navigateTo("login");
    }

    if (loginForm) {
        loginForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const identifier = document.getElementById("identifier").value;
            const password = document.getElementById("password").value;
            
            try {
                const response = await fetch("auth/login", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ identifier, password })
                });
                
                const data = await response.json();
                if (response.ok) {
                    localStorage.setItem("token", data.token);
                    alert("Login successful!");
                    navigateTo("feed");
                } else {
                    alert(data.message || "Login failed");
                }
            } catch (error) {
                console.error("Login error:", error);
            }
        });
    }
    
    if (registerForm) {
        registerForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const userData = {
                nickname: document.getElementById("nickname").value,
                age: document.getElementById("age").value,
                gender: document.getElementById("gender").value,
                first_name: document.getElementById("first-name").value,
                last_name: document.getElementById("last-name").value,
                email: document.getElementById("email").value,
                password: document.getElementById("password").value
            };
            
            try {
                const response = await fetch("/auth/register", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(userData)
                });
                
                const data = await response.json();
                if (response.ok) {
                    alert("Registration successful! Please log in.");
                    navigateTo("login");
                } else {
                    alert(data.message || "Registration failed");
                }
            } catch (error) {
                console.error("Registration error:", error);
            }
        });
    }
    
    document.addEventListener("navigate", checkAuth);
    checkAuth();

    window.logout = logout;
});
