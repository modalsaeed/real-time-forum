const API_BASE_URL = "http://localhost:8080/api/";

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

        if (!response.ok) {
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

function checkAuth() {
    const token = sessionStorage.getItem("token");
    if (!token && location.hash !== "#login" && location.hash !== "#register") {
        navigateTo("login");
    }
}