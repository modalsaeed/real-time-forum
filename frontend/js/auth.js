// auth.js

// Load the Login view.
function loadLoginPage() {
    const mainContent = document.getElementById('main-content');
    mainContent.innerHTML = `
        <div class="auth-container">
            <h2>Login</h2>
            <div id="login-error" class="error-message" style="display: none;"></div>
            <form id="login-form">
                <div class="form-group">
                    <label for="identifier">Email or Nickname:</label>
                    <input type="text" id="identifier" name="identifier" required>
                </div>
                
                <div class="form-group">
                    <label for="password">Password:</label>
                    <input type="password" id="password" name="password" required>
                </div>
                
                <button type="submit">Login</button>
            </form>
            <p>Don't have an account? <a href="#" onclick="loadPage('register')">Register here</a></p>
        </div>
    `;

    document.getElementById('login-form').addEventListener('submit', function(e) {
        e.preventDefault();
        
        const errorDiv = document.getElementById('login-error');
        const identifier = e.target.identifier.value.trim();
        const password = e.target.password.value.trim();
        
        // Clear previous error messages
        errorDiv.style.display = 'none';
        errorDiv.textContent = '';

        // Basic validation
        if (!identifier || !password) {
            errorDiv.textContent = 'Please fill in all fields';
            errorDiv.style.display = 'block';
            return;
        }

        fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ identifier, password }),
        })
        .then(response => response.json())
        .then(result => {
            if (result.status === 'success') {
                handleSuccessfulLogin(result.data);
                fetchCurrentUserProfile();
            } else {
                errorDiv.textContent = result.message || 'Invalid username/email or password';
                errorDiv.style.display = 'block';
            }
        })
        .catch(error => {
            console.error('Login error:', error);
            errorDiv.textContent = 'An error occurred while trying to log in. Please try again.';
            errorDiv.style.display = 'block';
        });
    });
}

// Load the Register view.
function loadRegisterPage() {
    const mainContent = document.getElementById('main-content');
    mainContent.innerHTML = `
      <h2>Register</h2>
      <form id="register-form">
        <label for="username">Nickname:</label>
        <input type="text" id="username" name="username" required>
        
        <label for="birthdate">Birth Date:</label>
        <input type="date" id="birthdate" name="birthdate" required>
        
        <label for="gender">Gender:</label>
        <select id="gender" name="gender" required>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
        </select>
        
        <label for="first_name">First Name:</label>
        <input type="text" id="first_name" name="first_name" required>
        
        <label for="last_name">Last Name:</label>
        <input type="text" id="last_name" name="last_name" required>
        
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
        username: e.target.username.value,
        birthdate: e.target.birthdate.value,
        gender: e.target.gender.value,
        first_name: e.target.first_name.value,
        last_name: e.target.last_name.value,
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
            loadPage('login');
          } else {
            console.log('Registration failed: ' + (result.data ? result.data.message : 'Unknown error'));
          }
        })
        .catch(error => {
          console.error('Registration error:', error);
          console.log('Registration failed: ' + error);
        });
    });
}

// Logout functionality.
function logout() {
    fetch('/api/auth/logout', { method: 'POST' })
        .then(() => {
            if (chatSocket) {
                chatSocket.close();
            }
            const chatPanel = document.getElementById('chat-side-panel');
            if (chatPanel) {
                chatPanel.classList.add('hidden');
            }
            document.body.classList.remove('has-chat-panel');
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

function handleSuccessfulLogin(userData) {
    // First update the navigation with username and load the feed page
    updateNavbar(true, userData.username);
    loadPage('feed');
    
    // Then initialize chat panel after a small delay to ensure DOM is updated
    setTimeout(() => {
        const chatPanel = document.getElementById('chat-side-panel');
        if (chatPanel) {
            document.body.classList.add('has-chat-panel');
            chatPanel.classList.remove('hidden');
            initChatSocket(); // Initialize chat functionality
        }
    }, 100);
}

// Expose functions globally.
window.loadLoginPage = loadLoginPage;
window.loadRegisterPage = loadRegisterPage;
window.logout = logout;
window.checkSession = checkSession;
