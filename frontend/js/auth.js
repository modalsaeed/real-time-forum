// auth.js

// Load the Login view.
function loadLoginPage() {
    const mainContent = document.getElementById('main-content');
    mainContent.innerHTML = `
      <h2>Login</h2>
      <form id="login-form">
        <label for="identifier">Email or Nickname:</label>
        <input type="text" id="identifier" name="identifier" required>
        
        <label for="password">Password:</label>
        <input type="password" id="password" name="password" required>
        
        <button type="submit">Login</button>
      </form>
      <p>Don't have an account? <a href="#" onclick="loadPage('register')">Register here</a></p>
    `;
  
    const loginForm = document.getElementById('login-form');
    loginForm.addEventListener('submit', function(e) {
      e.preventDefault();
      const data = {
        identifier: loginForm.identifier.value,
        password: loginForm.password.value,
      };
  
      fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
        .then(response => response.json())
        .then(result => {
          if (result.success) {
            updateNavbar(true);
            loadPage('feed');
            // Establish websocket connection (handled in app.js)
          } else {
            alert('Login failed: ' + result.message);
          }
        })
        .catch(error => console.error('Login error:', error));
    });
  }
  
  // Load the Register view.
  function loadRegisterPage() {
    const mainContent = document.getElementById('main-content');
    mainContent.innerHTML = `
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
        
        <label for="firstName">First Name:</label>
        <input type="text" id="firstName" name="firstName" required>
        
        <label for="lastName">Last Name:</label>
        <input type="text" id="lastName" name="lastName" required>
        
        <label for="email">Email:</label>
        <input type="email" id="email" name="email" required>
        
        <label for="password">Password:</label>
        <input type="password" id="password" name="password" required>
        
        <button type="submit">Register</button>
      </form>
      <p>Already have an account? <a href="#" onclick="loadPage('login')">Login here</a></p>
    `;
  
    const registerForm = document.getElementById('register-form');
    registerForm.addEventListener('submit', function(e) {
      e.preventDefault();
      const data = {
        nickname: registerForm.nickname.value,
        age: registerForm.age.value,
        gender: registerForm.gender.value,
        firstName: registerForm.firstName.value,
        lastName: registerForm.lastName.value,
        email: registerForm.email.value,
        password: registerForm.password.value,
      };
  
      fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
        .then(response => response.json())
        .then(result => {
          if (result.success) {
            alert('Registration successful! Please login.');
            loadPage('login');
          } else {
            alert('Registration failed: ' + result.message);
          }
        })
        .catch(error => console.error('Registration error:', error));
    });
  }
  
  // Logout functionality.
  function logout() {
    fetch('/api/auth/logout', { method: 'POST' })
      .then(() => {
        updateNavbar(false);
        loadPage('login');
      })
      .catch(error => console.error('Logout error:', error));
  }
  
  // Check session on initial load.
  function checkSession() {
    fetch('/api/session')
      .then(response => response.json())
      .then(data => {
        if (data.isAuthenticated) {
          updateNavbar(true);
          loadPage('feed');
        } else {
          updateNavbar(false);
          loadPage('login');
        }
      })
      .catch(error => {
        console.error('Session error:', error);
        updateNavbar(false);
        loadPage('login');
      });
  }
  
  // Expose functions globally
  window.loadLoginPage = loadLoginPage;
  window.loadRegisterPage = loadRegisterPage;
  window.logout = logout;
  window.checkSession = checkSession;
  