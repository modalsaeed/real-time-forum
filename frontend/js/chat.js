let chatSocket;
let userListTimeout;
let reconnectInterval = 5000; // 5 sec for reconnection attempts
let activeChatWindow = null;
let chatWindows = new Map(); // Store all chat windows

// Initialize the WebSocket connection
async function initChatSocket() {
  const userId = await getCurrentUserId();
  if (!userId) {
    console.error('Failed to initialize chat - could not get user ID');
    return;
  }

  chatSocket = new WebSocket('ws://localhost:8080/api/chat');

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

// Re-request the user list when navigating to a valid page
function reinitializeUserList() {
    if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
        console.log('Reinitializing user list...');
        requestUserList();
    } else {
        console.log('WebSocket not open. Reconnecting...');
        initChatSocket();
    }
}

// Listen for page navigation events
window.addEventListener('popstate', reinitializeUserList);
window.addEventListener('hashchange', reinitializeUserList);

// Ensure the user list is reinitialized when the page loads
document.addEventListener('DOMContentLoaded', reinitializeUserList);

// Add this new function to get username by ID
async function getUsernameById(userId) {
  try {
    const response = await fetchWithAuth(`/api/users/${userId}`);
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
    // Make sure we have a valid user ID
    if (!otherUserId) {
      console.error('Invalid user ID for fetching chat history');
      return [];
    }
    
    console.log(`Fetching chat history for user: ${otherUserId}`);
    
    // Use the correct API endpoint that works
    const response = await fetchWithAuth(`/api/messages?otherUserId=${otherUserId}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      },
      // Make sure cookies are sent for authentication if needed
      credentials: 'include'
    });
    
    if (!response.ok) {
      console.error(`Server responded with status: ${response.status}`);
      throw new Error(`Server responded with status: ${response.status}`);
    }
    
    const data = await response.json();
    console.log('Response data:', data); // Log the actual response
    
    // Check if the data has messages directly
    if (Array.isArray(data)) {
      return data;
    }
    
    // Or if it's wrapped in a data structure
    if (data.status === 'success' && data.messages) {
      return data.messages;
    } else if (data.data && Array.isArray(data.data)) {
      return data.data;
    } else if (data.messages && Array.isArray(data.messages)) {
      return data.messages;
    }
    
    console.error('Unexpected response format:', data);
    throw new Error('Failed to fetch chat history - unexpected response format');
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
      <img src="${userData.user.image_path}" alt="${userData.user.username}" class="user-avatar">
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
  // Hide current active chat if exists
  if (activeChatWindow) {
    activeChatWindow.style.display = 'none';
  }

  let chatWindow = chatWindows.get(user.id);
  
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
    chatWindows.set(user.id, chatWindow);
    
    // Add form submit event listener
    chatWindow.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = e.target.querySelector('input');
      sendMessage(user.id, input.value);
      input.value = '';
    });

    // Load chat history
    const chatMessages = chatWindow.querySelector('.chat-messages');
    
    // Display loading indicator
    chatMessages.innerHTML = '<div class="loading-messages">Loading messages...</div>';
    
    try {
      console.log(`Fetching chat history for user ${user.id}`);
      const messages = await fetchChatHistory(user.id);
      console.log(`Retrieved ${messages ? messages.length : 0} messages`);
      
      const currentUserId = await getCurrentUserId();
      
      // Clear loading indicator
      chatMessages.innerHTML = '';
      
      if (!messages || messages.length === 0) {
        chatMessages.innerHTML = '<div class="info-message">No previous messages</div>';
        return;
      }
      
      // Sort messages by timestamp
      messages.sort((a, b) => {
        const dateA = new Date(a.created_at || a.timestamp || 0);
        const dateB = new Date(b.created_at || b.timestamp || 0);
        return dateA - dateB;
      });
      
      // Display each message
      for (const message of messages) {
        console.log('Processing message:', message);
        const messageElement = document.createElement('div');
        // Make sure we're comparing the same data types (string vs number)
        const isMyMessage = String(message.sender_id) === String(currentUserId);
        messageElement.className = `chat-message ${isMyMessage ? 'my-message' : 'other-message'}`;
        
        const displayName = isMyMessage ? 'Me' : await getUsernameById(message.sender_id);
        const timestamp = message.created_at || message.timestamp || new Date().toISOString();
        const formattedTime = new Date(timestamp).toLocaleTimeString();
        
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
      chatMessages.innerHTML = `<div class="error-message">Failed to load messages: ${error.message}</div>`;
    }
  }

  // Show the selected chat window and set it as active
  chatWindow.style.display = 'block';
  activeChatWindow = chatWindow;
}

// Modify the closePrivateChat function
function closePrivateChat(userId) {
  const chatWindow = chatWindows.get(userId);
  if (chatWindow) {
    chatWindow.remove();
    chatWindows.delete(userId);
    if (activeChatWindow === chatWindow) {
      activeChatWindow = null;
    }
  }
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
    const response = await fetchWithAuth('/api/users/me');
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
