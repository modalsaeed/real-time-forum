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
  
    document.getElementById('login-form').addEventListener('submit', function(e) {
      e.preventDefault();
      const data = {
        identifier: e.target.identifier.value,
        password: e.target.password.value,
      };
  
      fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
        .then(response => response.json())
        .then(result => {
          console.log('Login response:', result);
          // Check for a success status in the response.
          if (result.status === 'success') {
            updateNavbar(true);
            loadPage('feed');
            // Optionally store result.data.token if needed.
          } else {
            alert('Login failed: ' + (result.data ? result.data.message : 'Unknown error'));
          }
        })
        .catch(error => {
          console.error('Login error:', error);
          alert('Login failed: ' + error);
        });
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
  
    document.getElementById('register-form').addEventListener('submit', function(e) {
      e.preventDefault();
      const data = {
        nickname: e.target.nickname.value,
        age: e.target.age.value,
        gender: e.target.gender.value,
        firstName: e.target.firstName.value,
        lastName: e.target.lastName.value,
        email: e.target.email.value,
        password: e.target.password.value,
      };
  
      fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
        .then(response => response.json())
        .then(result => {
          console.log('Register response:', result);
          if (result.status === 'success') {
            alert(result.data.message);
            loadPage('login');
          } else {
            alert('Registration failed: ' + (result.data ? result.data.message : 'Unknown error'));
          }
        })
        .catch(error => {
          console.error('Registration error:', error);
          alert('Registration failed: ' + error);
        });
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
      .then(response => {
        if (!response.ok) {
          throw new Error('Unauthorized');
        }
        return response.json();
      })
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
  
  // Expose functions globally.
  window.loadLoginPage = loadLoginPage;
  window.loadRegisterPage = loadRegisterPage;
  window.logout = logout;
  window.checkSession = checkSession;
  