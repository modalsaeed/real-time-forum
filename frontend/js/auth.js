// form switching handling
document.addEventListener("DOMContentLoaded", () => {
    const loginForm = document.getElementById("login-form");
    const registerForm = document.getElementById("register-form");
    const showRegister = document.getElementById("show-register");
    const showLogin = document.getElementById("show-login");

    showRegister.addEventListener("click", () => {
        loginForm.style.display = "none";
        registerForm.style.display = "block";
    });

    showLogin.addEventListener("click", () => {
        registerForm.style.display = "none";
        loginForm.style.display = "block";
    });
});

// form validation
document.getElementById("login").addEventListener("submit", (e) => {
    e.preventDefault();
    
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value.trim();

    if (!email || !password) {
        alert("All fields are required!");
        return;
    }

    console.log("Login form is valid!");
});

document.getElementById("register").addEventListener("submit", (e) => {
    e.preventDefault();

    const nickname = document.getElementById("register-nickname").value.trim();
    const age = document.getElementById("register-age").value.trim();
    const email = document.getElementById("register-email").value.trim();
    const password = document.getElementById("register-password").value.trim();

    if (!nickname || !age || !email || !password) {
        alert("All fields are required!");
        return;
    }

    if (password.length < 6) {
        alert("Password must be at least 6 characters long!");
        return;
    }

    console.log("Registration form is valid!");
});
