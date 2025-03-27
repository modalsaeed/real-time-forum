let chatSocket;
let userListTimeout;
const USER_LIST_TIMEOUT = 5000; // 5 seconds timeout
let reconnectInterval = 5000; // 5 sec for reconnection attempts

// Initialize the WebSocket connection
async function initChatSocket() {
  const userId = await getCurrentUserId();
  if (!userId) {
    console.error('Failed to initialize chat - could not get user ID');
    return;
  }

  chatSocket = new WebSocket('ws://localhost:8080/api/chat');

  chatSocket.onopen = function () {
    console.log('Chat WebSocket connection established.');
    chatSocket.send(JSON.stringify({
      type: 'status_update',
      content: 'online',
      sender_id: userId
    }));

    requestUserList();
    setInterval(requestUserList, 30000); // Refresh user list every 30s
  };

  chatSocket.onmessage = async function (event) {
    const data = JSON.parse(event.data);
    console.log('Received message:', data);

    switch (data.type) {
      case 'user_list_response':
        clearTimeout(userListTimeout);
        updateUserList(JSON.parse(data.content));
        break;
      case 'status_update':
        handleStatusUpdate(data);
        break;
      case 'chat':
        displayChatMessage(data);
        break;
      case 'typing_start':
        showTypingIndicator(data.sender_id);
        break;
      case 'typing_end':
        hideTypingIndicator(data.sender_id);
        break;
      case 'messages_read':
        markMessagesAsRead(data.sender_id);
        break;
      case 'error':
        console.error("Error:", data.content);
        break;
    }
  };

  chatSocket.onerror = function (error) {
    console.error('WebSocket error:', error);
  };

  chatSocket.onclose = function () {
    console.log('WebSocket closed. Attempting to reconnect...');
    setTimeout(initChatSocket, reconnectInterval);
  };
}

// Add this new function to get username by ID
async function getUsernameById(userId) {
  try {
    const response = await fetch(`/api/users/${userId}`);
    const data = await response.json();
    return data.status === 'success' ? data.data.username : `User ${userId}`;
  } catch (error) {
    console.error('Error fetching username:', error);
    return `User ${userId}`;
  }
}

// Add this new function to fetch chat history
async function fetchChatHistory(otherUserId) {
  try {
    const response = await fetch(`/api/messages/${otherUserId}`);
    const data = await response.json();
    if (data.status === 'success') {
      return data.messages;
    }
    throw new Error(data.message || 'Failed to fetch chat history');
  } catch (error) {
    console.error('Error fetching chat history:', error);
    return [];
  }
}

// Update the displayChatMessage function
async function displayChatMessage(data) {
  const currentUserId = await getCurrentUserId();
  let chatMessages;
  
  // Find the correct chat window based on the other user's ID
  const otherUserId = data.sender_id === currentUserId ? data.receiver_id : data.sender_id;
  const privateChatWindow = document.querySelector(`.private-chat-${otherUserId}`);
  
  if (privateChatWindow) {
    chatMessages = privateChatWindow.querySelector('.chat-messages');
  }

  if (!chatMessages) {
    console.error('Chat messages container not found');
    return;
  }

  let displayName;
  if (data.sender_id === currentUserId) {
    displayName = 'Me';
  } else {
    displayName = await getUsernameById(data.sender_id);
  }

  const messageElement = document.createElement('div');
  messageElement.className = `chat-message ${data.sender_id === currentUserId ? 'my-message' : 'other-message'}`;

  const formattedTime = new Date(data.created_at).toLocaleTimeString();
  messageElement.innerHTML = `<strong>${displayName}</strong>: ${data.content} <span class="timestamp">${formattedTime}</span>`;

  chatMessages.appendChild(messageElement);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Send a chat message
async function sendMessage(receiverId, message) {
  const senderId = await getCurrentUserId();
  if (!senderId || !message.trim() || !chatSocket || chatSocket.readyState !== WebSocket.OPEN) {
    console.error("Cannot send message.");
    return;
  }

  chatSocket.send(JSON.stringify({
    type: 'chat',
    sender_id: senderId,
    receiver_id: receiverId,
    content: message
  }));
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
  const currentUserId = await getCurrentUserId();
  
  if (!currentUserId) return;

  users.forEach(userData => {
    if (parseInt(userData.user.id) === parseInt(currentUserId)) return;

    const userElement = document.createElement('div');
    userElement.className = `user-item ${userData.status}`;
    userElement.dataset.userId = userData.user.id;

    userElement.innerHTML = `
      <img src="/api/users/${userData.user.id}/avatar" alt="${userData.user.username}" class="user-avatar">
      <div class="user-info">
        <span class="username">${userData.user.username}</span>
        ${userData.unread_count > 0 ? `<span class="unread-count">${userData.unread_count}</span>` : ''}
      </div>
      <span class="status-indicator"></span>
    `;

    userElement.addEventListener('click', () => openPrivateChat(userData.user));
    userListContainer.appendChild(userElement);
  });
}

// Modify the openPrivateChat function to include message history
async function openPrivateChat(user) {
  let chatWindow = document.querySelector(`.private-chat-${user.id}`);
  
  if (!chatWindow) {
    chatWindow = document.createElement('div');
    chatWindow.className = `private-chat private-chat-${user.id}`;
    chatWindow.dataset.userId = user.id;
    chatWindow.style.right = '270px';

    chatWindow.innerHTML = `
      <div class="chat-header">
        <span class="username">${user.username}</span>
        <button class="close-chat" onclick="closePrivateChat(${user.id})">×</button>
      </div>
      <div class="chat-messages" id="chat-messages-${user.id}"></div>
      <form class="private-chat-form">
        <input type="text" placeholder="Type your message" required>
        <button type="submit">Send</button>
      </form>
    `;

    document.body.appendChild(chatWindow);
    
    // Add form submit event listener
    chatWindow.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = e.target.querySelector('input');
      sendMessage(user.id, input.value);
      input.value = '';
    });

    // Load chat history
    const chatMessages = chatWindow.querySelector('.chat-messages');
    const messages = await fetchChatHistory(user.id);
    
    // Display loading indicator
    chatMessages.innerHTML = '<div class="loading-messages">Loading messages...</div>';
    
    try {
      const currentUserId = await getCurrentUserId();
      
      // Sort messages by timestamp
      messages.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      
      // Clear loading indicator
      chatMessages.innerHTML = '';
      
      // Display each message
      for (const message of messages) {
        const messageElement = document.createElement('div');
        const isMyMessage = message.sender_id === currentUserId;
        messageElement.className = `chat-message ${isMyMessage ? 'my-message' : 'other-message'}`;
        
        const displayName = isMyMessage ? 'Me' : await getUsernameById(message.sender_id);
        const formattedTime = new Date(message.created_at).toLocaleTimeString();
        
        messageElement.innerHTML = `
          <strong>${displayName}</strong>: ${message.content}
          <span class="timestamp">${formattedTime}</span>
        `;
        
        chatMessages.appendChild(messageElement);
      }
      
      // Scroll to bottom
      chatMessages.scrollTop = chatMessages.scrollHeight;
    } catch (error) {
      console.error('Error displaying chat history:', error);
      chatMessages.innerHTML = '<div class="error-message">Failed to load messages</div>';
    }
  }

  chatWindow.style.display = 'block';
}

// Close private chat
function closePrivateChat(userId) {
  const chatWindow = document.querySelector(`.private-chat-${userId}`);
  if (chatWindow) chatWindow.remove();
}

// Handle status updates
function handleStatusUpdate(data) {
  const userElement = document.querySelector(`[data-user-id="${data.sender_id}"]`);
  if (userElement) {
    userElement.classList.remove('online', 'offline');
    userElement.classList.add(data.content);
  }
}

// Show typing indicator
function showTypingIndicator(senderId) {
  console.log(`User ${senderId} is typing...`);
}

// Hide typing indicator
function hideTypingIndicator(senderId) {
  console.log(`User ${senderId} stopped typing.`);
}

// Mark messages as read
function markMessagesAsRead(senderId) {
  console.log(`Messages from ${senderId} marked as read.`);
}

// Get current user ID
async function getCurrentUserId() {
  try {
    const response = await fetch('/api/users/me');
    const data = await response.json();
    return data.status === 'success' ? data.data.id : null;
  } catch (error) {
    console.error('Error fetching current user ID:', error);
    return null;
  }
}

// Handle disconnection
window.addEventListener('beforeunload', async () => {
  if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
    chatSocket.send(JSON.stringify({ type: 'status_update', content: 'offline', sender_id: await getCurrentUserId() }));
  }
});
