let chatSocket;
let userListTimeout;
const USER_LIST_TIMEOUT = 5000; // 5 seconds timeout

// Initialize the WebSocket connection when user logs in
async function initChatSocket() {
  // Get current user ID first
  const userId = await getCurrentUserId();
  if (!userId) {
    console.error('Failed to initialize chat - could not get user ID');
    return;
  }

  chatSocket = new WebSocket('ws://localhost:8080/api/chat');

  chatSocket.onopen = function () {
    console.log('Chat WebSocket connection established.');
    // Send initial status update
    chatSocket.send(JSON.stringify({
      type: 'status_update',
      content: 'online',
      sender_id: userId
    }));
    
    // Initial user list request
    requestUserList();
    
    // Set up periodic user list updates
    setInterval(requestUserList, 30000); // Update every 30 seconds
  };

  chatSocket.onmessage = function (event) {
    const data = JSON.parse(event.data);

    switch (data.type) {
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

  chatSocket.onerror = function (error) {
    console.error('WebSocket error:', error);
  };

  chatSocket.onclose = function () {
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

// Request user list
function requestUserList() {
  if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
    chatSocket.send(JSON.stringify({ type: 'user_list_request' }));
  }
}

// Update the online user list
async function updateUserList(users) {
  const userListContainer = document.getElementById('online-users');
  userListContainer.innerHTML = '';

  // Wait for current user ID to be retrieved properly
  const currentUserId = await getCurrentUserId();
  if (!currentUserId) {
    console.error("Could not retrieve current user ID.");
    return;
  }

  users.forEach(userData => {
    console.log("Filtering user ID:", userData.user.id, "against current ID:", currentUserId);

    // Ensure types match and filter out the current user
    if (parseInt(userData.user.id) === parseInt(currentUserId)) {
      return;
    }

    const user = {
      id: userData.user.id,
      username: userData.user.username,
      status: userData.status,
      unread_count: userData.unread_count || 0
    };

    const userElement = document.createElement('div');
    userElement.className = `user-item ${user.status}`;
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

// Open a private chat window
function openPrivateChat(user) {
  let chatWindow = document.querySelector(`.private-chat-${user.id}`);

  if (!chatWindow) {
    chatWindow = document.createElement('div');
    chatWindow.className = `private-chat private-chat-${user.id}`;
    chatWindow.dataset.userId = user.id;

    chatWindow.style.right = '270px'; // Position next to side panel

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
          sender_id: getCurrentUserId(),
          receiver_id: user.id,
          message: message
        }));
        input.value = '';
      }
    });
  }

  chatWindow.style.display = 'block';
}

// Close a private chat window
function closePrivateChat(userId) {
  const chatWindow = document.querySelector(`.private-chat-${userId}`);
  if (chatWindow) {
    chatWindow.remove();
  }
}

// Fetch the current user's ID from the backend
async function getCurrentUserId() {
  try {
    const response = await fetch('/api/users/me');
    const data = await response.json();

    if (data.status === 'success') {
      return data.data.id;
    } else {
      console.error('Failed to get current user ID');
      return null;
    }
  } catch (error) {
    console.error('Error fetching current user ID:', error);
    return null;
  }
}

// Handle status updates from WebSocket
function handleStatusUpdate(data) {
  const userElement = document.querySelector(`[data-user-id="${data.sender_id}"]`);

  if (!userElement) {
    // If we don't have this user in our list, request a full update
    requestUserList();
    return;
  }

  // Update status indicator
  updateUserStatus(userElement, data.content);

  // Update chat window if open
  const chatWindow = document.querySelector(`.private-chat-${data.sender_id}`);
  if (chatWindow) {
    const statusSpan = chatWindow.querySelector('.status');
    if (statusSpan) {
      statusSpan.className = `status ${data.content}`;
      statusSpan.textContent = data.content;
    }
  }
}

// Update user status visually
function updateUserStatus(userElement, status) {
  userElement.classList.remove('online', 'offline');
  userElement.classList.add(status);

  const statusIndicator = userElement.querySelector('.status-indicator');
  if (statusIndicator) {
    statusIndicator.className = `status-indicator ${status}`;
  }
}

// Add a new function to handle user disconnection
window.addEventListener('beforeunload', () => {
  if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
    chatSocket.send(JSON.stringify({
      type: 'status_update',
      content: 'offline',
      sender_id: getCurrentUserId()
    }));
  }
});
