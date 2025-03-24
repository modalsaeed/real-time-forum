// chat.js

let chatSocket;
let userListTimeout;
const USER_LIST_TIMEOUT = 5000; // 5 seconds timeout

// Load Chat view with sidebar
function loadChatPage() {
  const mainContent = document.getElementById('main-content');
  mainContent.innerHTML = `
    <div class="chat-container">
      <div class="chat-main">
        <h2>Chat</h2>
        <div id="chat-window">
          <div id="chat-messages"></div>
          <form id="chat-form">
            <input type="text" name="message" placeholder="Type your message" required>
            <button type="submit">Send</button>
          </form>
        </div>
      </div>
      <div class="users-sidebar">
        <h3>Online Users</h3>
        <div id="online-users"></div>
      </div>
    </div>
  `;

  initChatSocket();

  // Handle sending messages.
  document.getElementById('chat-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const messageInput = e.target.message;
    const message = messageInput.value;
    if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
      chatSocket.send(JSON.stringify({ message }));
      messageInput.value = '';
    }
  });
}

// Initialize the WebSocket connection.
function initChatSocket() {
  chatSocket = new WebSocket('ws://localhost:8080/api/chat');

  chatSocket.onopen = function() {
    console.log('Chat WebSocket connection established.');
    // Set timeout to check if user list is received
    userListTimeout = setTimeout(() => {
      requestUserList();
    }, USER_LIST_TIMEOUT);
  };

  chatSocket.onmessage = function(event) {
    const data = JSON.parse(event.data);
    
    switch(data.type) {
      case 'user_list_response':
        clearTimeout(userListTimeout);
        const users = JSON.parse(data.content);
        updateUserList(users);
        break;
      case 'status_update':
        handleStatusUpdate(data);
        break;
      case 'chat_message':
        displayChatMessage(data);
        break;
    }
  };

  chatSocket.onerror = function(error) {
    console.error('WebSocket error:', error);
  };

  chatSocket.onclose = function() {
    console.log('WebSocket connection closed.');
  };
}

// Display a received chat message.
function displayChatMessage(data) {
  const chatMessages = document.getElementById('chat-messages');
  const messageElement = document.createElement('div');
  messageElement.className = 'chat-message';
  messageElement.innerHTML = `<strong>${data.from}</strong>: ${data.message} <span class="timestamp">${new Date(data.timestamp).toLocaleTimeString()}</span>`;
  chatMessages.appendChild(messageElement);
  // Auto-scroll to the bottom.
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function requestUserList() {
  if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
    chatSocket.send(JSON.stringify({ type: 'user_list_request' }));
  }
}

function updateUserList(users) {
  const userListContainer = document.getElementById('online-users');
  userListContainer.innerHTML = '';
  
  users.forEach(userData => {
    const user = {
      id: userData.user.id,
      username: userData.user.username,
      status: userData.status,
      unread_count: userData.unread_count || 0
    };

    const userElement = document.createElement('div');
    userElement.className = `user-item ${user.status}`;
    // Store user ID as a data attribute
    userElement.dataset.userId = user.id;
    
    userElement.innerHTML = `
      <img src="/api/users/${user.id}/avatar" alt="${user.username}" class="user-avatar">
      <div class="user-info">
        <span class="username">${user.username}</span>
        ${user.unread_count > 0 ? `<span class="unread-count">${user.unread_count}</span>` : ''}
      </div>
      <span class="status-indicator"></span>
    `;
    
    userElement.addEventListener('click', () => openPrivateChat(user));
    userListContainer.appendChild(userElement);
  });
}

function openPrivateChat(user) {
  let chatWindow = document.querySelector(`.private-chat-${user.id}`); // Changed to use ID instead of username
  
  if (!chatWindow) {
    chatWindow = document.createElement('div');
    chatWindow.className = `private-chat private-chat-${user.id}`; // Changed to use ID instead of username
    chatWindow.dataset.userId = user.id; // Store user ID in the chat window
    
    chatWindow.innerHTML = `
      <div class="chat-header">
        <img src="/api/users/${user.id}/avatar" alt="${user.username}" class="user-avatar">
        <div class="user-info">
          <span class="username">${user.username}</span>
          <span class="status ${user.status}">${user.status}</span>
        </div>
        <button class="close-chat" onclick="closePrivateChat(${user.id})">×</button>
      </div>
      <div class="chat-messages"></div>
      <form class="private-chat-form">
        <input type="text" placeholder="Type your message" required>
        <button type="submit">Send</button>
      </form>
    `;
    
    document.body.appendChild(chatWindow);
    
    // Add event listener for the private chat form
    chatWindow.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = e.target.querySelector('input');
      const message = input.value;
      
      if (message.trim() && chatSocket && chatSocket.readyState === WebSocket.OPEN) {
        chatSocket.send(JSON.stringify({
          type: 'private_message',
          sender_id: getCurrentUserId(), // You'll need to implement this function
          receiver_id: user.id,
          message: message
        }));
        input.value = '';
      }
    });
  }
  
  chatWindow.style.display = 'block';
}

function closePrivateChat(userId) {
  const chatWindow = document.querySelector(`.private-chat-${userId}`);
  if (chatWindow) {
    chatWindow.remove();
  }
}

// Helper function to get current user's ID (you'll need to implement this)
function getCurrentUserId() {
  // This should return the logged-in user's ID
  // You might want to store this in localStorage or as a global variable when the user logs in
  return localStorage.getItem('currentUserId');
}

// Add these new functions:
function handleStatusUpdate(data) {
    const userElement = document.querySelector(`[data-user-id="${data.sender_id}"]`);
    
    if (!userElement) {
        // User not found in list, request updated user list
        requestUserList();
        return;
    }

    // Update status indicator
    updateUserStatus(userElement, data.content);

    // If there's an open chat window with this user, update its status too
    const chatWindow = document.querySelector(`.private-chat-${data.sender_id}`);
    if (chatWindow) {
        const statusSpan = chatWindow.querySelector('.status');
        if (statusSpan) {
            statusSpan.className = `status ${data.content}`;
            statusSpan.textContent = data.content;
        }
    }
}

function updateUserStatus(userElement, status) {
    // Remove old status
    userElement.classList.remove('online', 'offline');
    // Add new status
    userElement.classList.add(status);
    
    // Update status indicator if it exists
    const statusIndicator = userElement.querySelector('.status-indicator');
    if (statusIndicator) {
        statusIndicator.className = `status-indicator ${status}`;
    }
}

// Expose chat functions globally.
window.loadChatPage = loadChatPage;
