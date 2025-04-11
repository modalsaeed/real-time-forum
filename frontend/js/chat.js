let chatSocket;
let userListTimeout;
let reconnectInterval = 5000; // 5 sec for reconnection attempts
let activeChatWindow = null;
let chatWindows = new Map(); // Store all chat windows
let currentSortOrder = 'default'; // default, alpha-asc, alpha-desc
let lastUserListJSON = ''; // Store the last user list received to prevent redundant updates
let lastClickedUserId = null; // Track the last clicked user

// Initialize the WebSocket connection
async function initChatSocket() {
  const userId = await getCurrentUserId();
  if (!userId) {
    console.error('Failed to initialize chat - could not get user ID');
    document.body.classList.remove('user-logged-in');
    return;
  }

  // User is logged in, show chat panel
  document.body.classList.add('user-logged-in');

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
    // Only reconnect if we don't have an active connection or pending connection
    if (!chatSocket || (chatSocket.readyState !== WebSocket.CONNECTING)) {
      console.log('WebSocket not open. Reconnecting...');
      initChatSocket();
    } else {
      console.log('WebSocket connection already in progress...');
    }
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

// Modify fetchChatHistory to support pagination
async function fetchChatHistory(otherUserId, page = 1) {
  try {
    // Make sure we have a valid user ID
    if (!otherUserId) {
      console.error('Invalid user ID for fetching chat history');
      return { messages: [], pagination: null };
    }
    
    console.log(`Fetching chat history for user: ${otherUserId}, page: ${page}`);
    
    const response = await fetchWithAuth(`/api/messages?otherUserId=${otherUserId}&page=${page}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      },
      credentials: 'include'
    });
    
    if (!response.ok) {
      console.error(`Server responded with status: ${response.status}`);
      throw new Error(`Server responded with status: ${response.status}`);
    }
    
    const data = await response.json();
    console.log('Response data:', data);
    
    // Return both messages and pagination info
    return {
      messages: data.messages || [],
      pagination: data.pagination || null
    };
  } catch (error) {
    console.error('Error fetching chat history:', error);
    return { messages: [], pagination: null };
  }
}

// Store pagination state for each chat
const chatPaginationState = new Map();

// Initialize pagination state for a chat
function initChatPagination(userId) {
  chatPaginationState.set(userId, {
    currentPage: 1,
    hasMore: true,
    isLoading: false
  });
}

// Modify openPrivateChat function to dispatch event when window is created

// Modify openPrivateChat function
async function openPrivateChat(user) {
  // Hide current active chat if exists
  if (activeChatWindow) {
    activeChatWindow.style.display = 'none';
  }

  let chatWindow = chatWindows.get(user.id);
  let isNewWindow = false;
  
  if (!chatWindow) {
    isNewWindow = true;
    chatWindow = document.createElement('div');
    chatWindow.className = `private-chat private-chat-${user.id}`;
    chatWindow.dataset.userId = user.id;
    chatWindow.style.right = '270px';

    chatWindow.innerHTML = `
      <div class="chat-header">
        <span class="username">${user.username}</span>
        <button class="close-chat" onclick="closePrivateChat(${user.id})">×</button>
      </div>
      <div class="chat-messages" id="chat-messages-${user.id}">
        <div class="loading-indicator" style="display: none;">
          <div class="loading-spinner"></div>
        </div>
        <div class="typing-indicator" id="typing-indicator-${user.id}">
          <span>${user.username} is typing</span>
          <span class="dots">
            <span class="dot"></span>
            <span class="dot"></span>
            <span class="dot"></span>
          </span>
        </div>
      </div>
      <form class="private-chat-form">
        <input type="text" placeholder="Type your message" required>
        <button type="submit">Send</button>
      </form>
    `;

    document.body.appendChild(chatWindow);
    chatWindows.set(user.id, chatWindow);
    
    // Add form submit event listener
    const form = chatWindow.querySelector('form');
    const input = form.querySelector('input');
    
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      sendMessage(user.id, input.value);
      input.value = '';
      // Send typing end event when message is sent
      sendTypingEnd(user.id);
    });
    
    // Add input events for typing indicators
    let typingTimer;
    input.addEventListener('input', () => {
      if (!typingTimer) {
        // Send typing start event
        sendTypingStart(user.id);
      }
      
      // Clear existing timer
      clearTimeout(typingTimer);
      
      // Set a new timer to send typing end after 2 seconds of inactivity
      typingTimer = setTimeout(() => {
        sendTypingEnd(user.id);
        typingTimer = null;
      }, 2000);
    });

    // Initialize pagination state
    initChatPagination(user.id);

    // Add scroll event listener with debouncing for better performance
    const chatMessages = chatWindow.querySelector('.chat-messages');
    
    // Use window.debounce from utils.js
    const debouncedScrollHandler = window.debounce(function() {
      handleChatScroll(user.id, chatMessages);
    }, 150); // 150ms debounce delay
    
    chatMessages.addEventListener('scroll', debouncedScrollHandler);

    // Load initial chat history
    await loadInitialChatHistory(user.id, chatMessages);
    
    // Dispatch event to notify other components (like emoji picker)
    if (isNewWindow) {
      document.dispatchEvent(new CustomEvent('chat-window-created', {
        detail: { chatWindow, userId: user.id }
      }));
    }
  }

  // Show the selected chat window and set it as active
  chatWindow.style.display = 'block';
  activeChatWindow = chatWindow;
  
  // Mark messages as read when opening the chat
  markMessagesAsRead(user.id);
  
  // Create notification
  if (isNewWindow && user.unread_count > 0) {
    // Only if we have window.addNotification from notifications.js
    if (typeof window.addNotification === 'function') {
      window.addNotification({
        type: 'message',
        content: {
          sender: user.username,
          preview: 'You have unread messages'
        },
        sourceId: user.id
      });
    }
  }
}

// Load initial chat history
async function loadInitialChatHistory(userId, chatContainer) {
  // Show loading indicator
  const loadingIndicator = chatContainer.querySelector('.loading-indicator');
  if (loadingIndicator) loadingIndicator.style.display = 'block';
  
  try {
    const { messages, pagination } = await fetchChatHistory(userId, 1);
    console.log("Initial chat history pagination:", pagination);
    
    // Save typing indicator before clearing
    const typingIndicator = chatContainer.querySelector('.typing-indicator');
    
    // Clear chat container (except loading indicator)
    Array.from(chatContainer.children).forEach(child => {
      if (!child.classList.contains('loading-indicator') && !child.classList.contains('typing-indicator')) {
        child.remove();
      }
    });
    
    // Make sure typing indicator is still in the container
    if (typingIndicator && !chatContainer.contains(typingIndicator)) {
      chatContainer.appendChild(typingIndicator);
    }
    
    // Update pagination state
    if (pagination) {
      chatPaginationState.set(userId, {
        currentPage: pagination.currentPage,
        // Make sure hasMore is correctly set
        hasMore: pagination.hasMore || (pagination.currentPage < pagination.totalPages),
        isLoading: false,
        totalPages: pagination.totalPages
      });
      console.log("Set initial pagination state:", chatPaginationState.get(userId));
    }
    
    const currentUserId = await getCurrentUserId();
    
    if (!messages || messages.length === 0) {
      const noMessagesDiv = document.createElement('div');
      noMessagesDiv.className = 'info-message';
      noMessagesDiv.textContent = 'No previous messages';
      chatContainer.appendChild(noMessagesDiv);
    } else {
      console.log(`Displaying ${messages.length} messages`);
      // Sort messages by timestamp
      messages.sort((a, b) => {
        const dateA = new Date(a.created_at || a.timestamp || 0);
        const dateB = new Date(b.created_at || b.timestamp || 0);
        return dateA - dateB;
      });
      
      // Display messages
      for (const message of messages) {
        await appendChatMessage(message, currentUserId, chatContainer);
      }
    }
    
    // Scroll to bottom
    chatContainer.scrollTop = chatContainer.scrollHeight;
  } catch (error) {
    console.error('Error loading initial chat history:', error);
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = `Failed to load messages: ${error.message}`;
    chatContainer.appendChild(errorDiv);
  } finally {
    // Hide loading indicator
    if (loadingIndicator) loadingIndicator.style.display = 'none';
  }
}

// Modify handleChatScroll to use throttled loadOlderMessages
async function handleChatScroll(userId, chatContainer) {
  // Check if we're near the top of the chat container
  if (chatContainer.scrollTop < 30) { // Slightly increased threshold for better detection
    console.log("Near top of chat, scrollTop:", chatContainer.scrollTop);
    const paginationState = chatPaginationState.get(userId);
    
    // Only fetch if we have more pages and aren't already loading
    if (paginationState && paginationState.hasMore && !paginationState.isLoading) {
      // Call the throttled function instead of directly calling loadOlderMessages
      throttledLoadOlderMessages(userId, chatContainer);
    }
  }
}

// Create a throttled version of loadOlderMessages using window.throttle from utils.js
const throttledLoadOlderMessages = window.throttle(function(userId, chatContainer) {
  loadOlderMessages(userId, chatContainer);
}, 1000); // Limit to one request per second

// Update loadOlderMessages to provide better visual feedback
async function loadOlderMessages(userId, chatContainer) {
  const paginationState = chatPaginationState.get(userId);
  if (!paginationState || paginationState.isLoading) return;
  
  // Set loading state immediately
  paginationState.isLoading = true;
  chatPaginationState.set(userId, paginationState);
  
  // Save current scroll height to maintain position
  const scrollHeight = chatContainer.scrollHeight;
  const scrollPosition = chatContainer.scrollTop;
  
  // Show loading indicator at the top immediately
  const loadingIndicator = chatContainer.querySelector('.loading-indicator');
  if (loadingIndicator) {
    loadingIndicator.style.display = 'block';
    chatContainer.insertBefore(loadingIndicator, chatContainer.firstChild);
  }
  
  try {
    // Fetch older messages (next page)
    const nextPage = paginationState.currentPage + 1;
    console.log(`Fetching page ${nextPage} for user ${userId}`);
    const { messages, pagination } = await fetchChatHistory(userId, nextPage);
    
    if (messages && messages.length > 0) {
      console.log(`Received ${messages.length} older messages`);
      const currentUserId = await getCurrentUserId();
      
      // Sort messages by timestamp (oldest first)
      messages.sort((a, b) => {
        const dateA = new Date(a.created_at || a.timestamp || 0);
        const dateB = new Date(b.created_at || b.timestamp || 0);
        return dateA - dateB;
      });
      
      // Create a document fragment for better performance
      const fragment = document.createDocumentFragment();
      
      // Prep message elements
      for (const message of messages) {
        const messageElement = await createMessageElement(message, currentUserId);
        // Add a class for new messages to highlight them
        messageElement.classList.add('new-loaded-message');
        fragment.appendChild(messageElement);
      }
      
      // Insert at the top of the messages (before first message)
      const firstMessage = Array.from(chatContainer.children).find(
        child => child.classList.contains('chat-message')
      );
      
      if (firstMessage) {
        console.log("Inserting messages before first existing message");
        chatContainer.insertBefore(fragment, firstMessage);
      } else {
        console.log("No existing messages found, appending to container");
        chatContainer.appendChild(fragment);
      }
      
      // Update pagination state
      if (pagination) {
        console.log("Pagination info:", pagination);
        chatPaginationState.set(userId, {
          currentPage: pagination.currentPage,
          hasMore: pagination.hasMore || (pagination.currentPage < pagination.totalPages),
          isLoading: false,
          totalPages: pagination.totalPages
        });
      } else {
        // If no pagination info, assume no more messages
        console.log("No pagination info returned");
        paginationState.currentPage = nextPage;
        paginationState.hasMore = false;
        paginationState.isLoading = false;
        chatPaginationState.set(userId, paginationState);
      }
      
      // Use requestAnimationFrame for smoother scroll adjustment
      requestAnimationFrame(() => {
        // Calculate scroll adjustment to maintain relative position
        const newScrollHeight = chatContainer.scrollHeight;
        const newScrollPosition = newScrollHeight - scrollHeight + scrollPosition;
        console.log(`After loading: new scrollHeight=${newScrollHeight}, setting scrollTop=${newScrollPosition}`);
        chatContainer.scrollTop = newScrollPosition;
        
        // Remove highlight class after animation completes
        setTimeout(() => {
          document.querySelectorAll('.new-loaded-message').forEach(el => {
            el.classList.remove('new-loaded-message');
          });
        }, 2000);
      });
      
      // Add "end of history" message if we're on the last page
      if (!pagination.hasMore || pagination.currentPage === pagination.totalPages) {
        const endOfHistoryMsg = document.createElement('div');
        endOfHistoryMsg.className = 'info-message';
        chatContainer.insertBefore(endOfHistoryMsg, chatContainer.firstChild);
      }
    } else {
      console.log("No more messages available");
      // No more messages
      paginationState.hasMore = false;
      paginationState.isLoading = false;
      chatPaginationState.set(userId, paginationState);
      
      // Show "no more messages" indicator
      const noMoreMessages = document.createElement('div');
      noMoreMessages.className = 'info-message';
      noMoreMessages.textContent = 'Beginning of conversation';
      chatContainer.insertBefore(noMoreMessages, chatContainer.firstChild);
    }
  } catch (error) {
    console.error('Error loading older messages:', error);
    
    // Show error message
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = 'Failed to load older messages. Try again later.';
    chatContainer.insertBefore(errorDiv, chatContainer.firstChild);
    
    // Reset loading state
    paginationState.isLoading = false;
    chatPaginationState.set(userId, paginationState);
  } finally {
    // Hide loading indicator
    if (loadingIndicator) loadingIndicator.style.display = 'none';
  }
}

// Update the createMessageElement function to include message status

// In the createMessageElement function, add status indicators:
async function createMessageElement(message, currentUserId) {
  const messageElement = document.createElement('div');
  // Make sure we're comparing the same data types (string vs number)
  const isMyMessage = String(message.sender_id) === String(currentUserId);
  messageElement.className = `chat-message ${isMyMessage ? 'my-message' : 'other-message'}`;
  
  const displayName = isMyMessage ? 'Me' : await getUsernameById(message.sender_id);
  const timestamp = message.created_at || message.timestamp || new Date().toISOString();
  const formattedTime = new Date(timestamp).toLocaleTimeString();
  
  // Add read status for outgoing messages
  const statusIndicator = isMyMessage ? `
    <span class="message-status ${message.is_read ? 'read' : 'sent'}">
      ${message.is_read ? '✓✓' : '✓'}
    </span>
  ` : '';
  
  messageElement.innerHTML = `
    <strong>${displayName}</strong>: ${message.content}
    <div class="message-footer">
      <span class="timestamp">${formattedTime}</span>
      ${statusIndicator}
    </div>
  `;
  
  return messageElement;
}

// Append a message to chat container
async function appendChatMessage(message, currentUserId, chatContainer) {
  const messageElement = await createMessageElement(message, currentUserId);
  chatContainer.appendChild(messageElement);
}

// Update displayChatMessage to create notifications when a message is received
async function displayChatMessage(data) {
  const currentUserId = await getCurrentUserId();
  
  // Update the user list if the message is new
  if (lastUserListJSON) {
    try {
      const users = JSON.parse(lastUserListJSON);
      // Find the relevant user and update their last message
      for (const user of users) {
        // For messages sent by current user, update the recipient's entry
        // For messages received by current user, update the sender's entry
        if ((parseInt(currentUserId) === parseInt(data.sender_id) && 
             parseInt(user.user.id) === parseInt(data.receiver_id)) || 
            (parseInt(currentUserId) === parseInt(data.receiver_id) && 
             parseInt(user.user.id) === parseInt(data.sender_id))) {
          
          user.last_message = {
            content: data.content,
            sender_id: data.sender_id,
            timestamp: new Date().toISOString()
          };
          
          // When receiving a message, check if we should increment unread count
          if (parseInt(currentUserId) === parseInt(data.receiver_id) && 
              parseInt(user.user.id) === parseInt(data.sender_id)) {
              
            // CRITICAL FIX: First check if there's an active chat window with this user
            const chatWindow = document.querySelector(`.private-chat-${data.sender_id}`);
            
            // More strict check for active chat window comparing integers, not strings
            const isActiveChatWindow = chatWindow && 
                                      getComputedStyle(chatWindow).display === 'block' && 
                                      document.visibilityState === 'visible';
            
            if (!isActiveChatWindow) {
              // Only increment unread count if chat isn't active/visible
              user.unread_count = (user.unread_count || 0) + 1;
            } else {
              // If chat window is active, explicitly zero unread count
              user.unread_count = 0;
              
              // Update the status indicator immediately to remove the "has-unread" class
              const userElement = document.querySelector(`[data-user-id="${data.sender_id}"]`);
              if (userElement) {
                const statusIndicator = userElement.querySelector('.status-indicator');
                if (statusIndicator) {
                  statusIndicator.classList.remove('has-unread');
                }
                
                // Remove any existing unread count badge
                const unreadBadge = userElement.querySelector('.unread-count');
                if (unreadBadge) {
                  unreadBadge.remove();
                }
              }
              
              // Explicitly mark as read with a direct call
              setTimeout(() => {
                // Mark the messages as read in the UI
                const messages = chatWindow.querySelectorAll('.chat-message.other-message');
                messages.forEach(message => {
                  const statusIndicator = message.querySelector('.message-status');
                  if (statusIndicator) {
                    statusIndicator.className = 'message-status read';
                    statusIndicator.innerHTML = '✓✓';
                  }
                });
                
                // Send read receipt to server
                if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
                  chatSocket.send(JSON.stringify({
                    type: 'messages_read',
                    sender_id: currentUserId,
                    receiver_id: data.sender_id,
                    content: ''
                  }));
                }
              }, 200);
            }
            
            user.status = 'online'; // Set status to online
            lastClickedUserId = user.user.id; // Move to top of the list
          }
        }
      }
      
      // Force update the user list to show new message preview with IMMEDIATE effect
      window.requestAnimationFrame(() => {
        updateUserList(users, true);
      });
    } catch (e) {
      console.error('Error updating user last message:', e);
    }
  }
  
  // Only proceed with notifications if the message is from someone else
  if (data.sender_id !== currentUserId) {
    // Find the correct chat window based on the sender's ID
    const otherUserId = data.sender_id;
    const privateChatWindow = document.querySelector(`.private-chat-${otherUserId}`);
    
    // Check if we should create a notification
    const isActiveChatWindow = privateChatWindow && 
                              privateChatWindow.style.display !== 'none' && 
                              document.visibilityState === 'visible';
    
    // Only create notification if window isn't visible                  
    if (!isActiveChatWindow) {
      // Get the sender's username
      const senderUsername = await getUsernameById(data.sender_id);
      
      // Create a notification
      if (typeof window.addNotification === 'function') {
        window.addNotification({
          type: 'message',
          content: {
            sender: senderUsername,
            preview: data.content.length > 30 ? data.content.substring(0, 30) + '...' : data.content
          },
          sourceId: data.sender_id
        });
      }
    }
  }
  
  // Continue with the original functionality
  // Find the correct chat window based on the other user's ID
  const otherUserId = data.sender_id === currentUserId ? data.receiver_id : data.sender_id;
  const privateChatWindow = document.querySelector(`.private-chat-${otherUserId}`);
  
  if (!privateChatWindow) {
    console.error('Chat window not found');
    return;
  }
  
  const chatMessages = privateChatWindow.querySelector('.chat-messages');
  if (!chatMessages) {
    console.error('Chat messages container not found');
    return;
  }

  await appendChatMessage(data, currentUserId, chatMessages);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  // If this is an incoming message and the chat window is visible,
  // mark the message as read immediately
  if (data.sender_id !== currentUserId && 
      privateChatWindow.style.display !== 'none' && 
      document.visibilityState === 'visible') {
    markMessagesAsRead(data.sender_id);
  }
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

// Replace the requestUserList function with a throttled version
const throttledRequestUserList = window.throttle(function() {
  if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
    chatSocket.send(JSON.stringify({ type: 'user_list_request' }));
  }
}, 2000); // Only allow one request every 2 seconds

// Update the original function to use the throttled version
function requestUserList() {
  throttledRequestUserList();
}

// Update the updateUserList function to prioritize users with recent messages
async function updateUserList(users, force = false) {
  // Convert the current users data to JSON for comparison
  const currentUsersJSON = JSON.stringify(users);
  
  // If the user list hasn't changed and we're not forcing an update, don't update the DOM
  if (currentUsersJSON === lastUserListJSON && !force) {
    console.log('User list unchanged, skipping update');
    return;
  }
  
  // Store this user list for future comparison
  lastUserListJSON = currentUsersJSON;
  
  const userListContainer = document.getElementById('online-users');
  if (!userListContainer) return;
  
  userListContainer.innerHTML = '';
  const currentUserId = await getCurrentUserId();
  
  if (!currentUserId) return;

  // Filter out current user
  let otherUsers = users.filter(userData => parseInt(userData.user.id) !== parseInt(currentUserId));
  
  // First sort by online status (online users first)
  otherUsers.sort((a, b) => {
    // Online users always come first
    if (a.status === 'online' && b.status !== 'online') return -1;
    if (a.status !== 'online' && b.status === 'online') return 1;
    
    // Then sort alphabetically
    return a.user.username.localeCompare(b.user.username);
  });
  
  // Then if we have a last clicked user or a user with recent messages, move them to the top
  if (lastClickedUserId) {
    const clickedUserIndex = otherUsers.findIndex(u => parseInt(u.user.id) === parseInt(lastClickedUserId));
    if (clickedUserIndex > -1) {
      const clickedUser = otherUsers.splice(clickedUserIndex, 1)[0];
      otherUsers.unshift(clickedUser); // Add to beginning of array
    }
  }
  
  if (otherUsers.length === 0) {
    userListContainer.innerHTML = '<div class="empty-user-list">No other users online</div>';
    return;
  }

  otherUsers.forEach(userData => {
    const userElement = document.createElement('div');
    // Still include the online/offline class for visual distinction in the list
    // but don't use it for the status indicator color
    userElement.className = `user-item ${userData.status}`;
    userElement.dataset.userId = userData.user.id;

    // Process last message to create preview if it exists
    let lastMessagePreview = '';
    if (userData.last_message) {
      const isFromMe = parseInt(userData.last_message.sender_id) === parseInt(currentUserId);
      const sender = isFromMe ? 'You' : userData.user.username;
      const messageText = userData.last_message.content || '';
      const truncatedMessage = messageText.length > 20 ? messageText.substring(0, 20) + '...' : messageText;
      lastMessagePreview = `
        <span class="last-message-preview">
          ${isFromMe ? `<span class="message-sender">${sender}:</span> ` : ''}${truncatedMessage}
        </span>
      `;
    }

    userElement.innerHTML = `
      <img src="${userData.user.image_path || 'assets/default-avatar.png'}" alt="${userData.user.username}" class="user-avatar">
      <div class="user-info">
        <span class="username">${userData.user.username}</span>
        ${userData.unread_count > 0 ? `<span class="unread-count">${userData.unread_count}</span>` : ''}
        ${lastMessagePreview}
      </div>
      <span class="status-indicator ${userData.unread_count > 0 ? 'has-unread' : ''}"></span>
    `;

    // Modify the click handler to only allow chatting with online users
    userElement.addEventListener('click', () => {
      if (userData.status === 'online') {
        lastClickedUserId = userData.user.id; // Set as last clicked
        openPrivateChat(userData.user);
        // Force refresh the user list to move this user to the top
        if (lastUserListJSON) {
          try {
            const users = JSON.parse(lastUserListJSON);
            updateUserList(users, true); // Force update
          } catch (e) {
            console.error('Error parsing cached user list');
          }
        }
      } else {
        // Show an alert or notification that user is offline
        alert(`${userData.user.username} is currently offline. You can only chat with online users.`);
      }
    });
    
    userListContainer.appendChild(userElement);
  });
}

// Replace the existing initChatPanel function with this simplified version
function initChatPanel() {
  const chatPanel = document.getElementById('chat-side-panel');
  
  if (!chatPanel) {
    console.error('Chat panel not found in DOM');
    return;
  }
  
  // Check if user is logged in and show/hide accordingly
  getCurrentUserId().then(userId => {
    if (userId) {
      document.body.classList.add('user-logged-in');
      // Remove the hidden class to make sure the panel is visible
      chatPanel.classList.remove('hidden');
      reinitializeUserList();
    } else {
      document.body.classList.remove('user-logged-in');
    }
  });
}

// Remove the setSortOrder function and event listeners since they're no longer needed
document.addEventListener('DOMContentLoaded', function() {
  console.log('Chat.js DOM loaded - initializing chat panel');
  
  // Initialize chat panel once
  initChatPanel();
  
  // Keep the login/logout event handlers
  document.addEventListener('user:login', function() {
    initChatPanel();
    initChatSocket();
    lastClickedUserId = null; // Reset on login
  });
  
  document.addEventListener('user:logout', function() {
    document.body.classList.remove('user-logged-in');
    if (chatSocket) {
      chatSocket.close();
    }
    lastClickedUserId = null; // Reset on logout
  });
});

// Modify the closePrivateChat function
function closePrivateChat(userId) {
  const chatWindow = chatWindows.get(userId);
  if (chatWindow) {
    chatWindow.remove();
    chatWindows.delete(userId);
    if (activeChatWindow === chatWindow) {
      activeChatWindow = null;
    }
    // Reset lastClickedUserId if this was the last clicked user
    if (lastClickedUserId === userId) {
      lastClickedUserId = null;
    }
  }
}

// Update the handleStatusUpdate function to create notifications when a user comes online
function handleStatusUpdate(data) {
  const userElement = document.querySelector(`[data-user-id="${data.sender_id}"]`);
  if (userElement) {
    // Get the previous status
    const previousStatus = userElement.classList.contains('online') ? 'online' : 'offline';
    
    // Update classes
    userElement.classList.remove('online', 'offline');
    userElement.classList.add(data.content);
    
    // Keep the unread status indicator as-is, don't change it based on online status
    
    // Create notification only when a user comes online (not when they go offline)
    if (data.content === 'online' && previousStatus === 'offline') {
      const username = userElement.querySelector('.username').textContent;
      if (typeof window.addNotification === 'function') {
        window.addNotification({
          type: 'status',
          content: {
            username: username,
            status: 'online'
          },
          sourceId: data.sender_id
        });
      }
    }
  }
}

// Show typing indicator
function showTypingIndicator(senderId) {
  console.log('Showing typing indicator for user:', senderId);
  const typingIndicator = document.getElementById(`typing-indicator-${senderId}`);
  
  if (typingIndicator) {
    typingIndicator.style.display = 'block'; // Changed from 'inline-block' for better visibility
    
    // Make sure it's at the bottom of the chat
    const chatContainer = typingIndicator.closest('.chat-messages');
    if (chatContainer) {
      // Move the indicator to the end of the chat messages
      chatContainer.appendChild(typingIndicator);
      // Scroll to show the typing indicator
      chatContainer.scrollTop = chatContainer.scrollHeight;
    }
  }
}

// Hide typing indicator
function hideTypingIndicator(senderId) {
  // Find all chat windows that might show this user's typing indicator
  const typingIndicator = document.getElementById(`typing-indicator-${senderId}`);
  if (typingIndicator) {
    typingIndicator.style.display = 'none';
  }
}

// Add functions to send typing events
async function sendTypingStart(receiverId) {
  const senderId = await getCurrentUserId();
  if (!senderId || !chatSocket || chatSocket.readyState !== WebSocket.OPEN) {
    return;
  }

  chatSocket.send(JSON.stringify({
    type: 'typing_start',
    sender_id: senderId,
    receiver_id: receiverId
  }));
}

async function sendTypingEnd(receiverId) {
  const senderId = await getCurrentUserId();
  if (!senderId || !chatSocket || chatSocket.readyState !== WebSocket.OPEN) {
    return;
  }

  chatSocket.send(JSON.stringify({
    type: 'typing_end',
    sender_id: senderId,
    receiver_id: receiverId
  }));
}

// Mark messages as read
function markMessagesAsRead(senderId) {
  console.log(`Messages from ${senderId} marked as read.`);
  
  // Update the unread status in the user list
  if (lastUserListJSON) {
    try {
      const users = JSON.parse(lastUserListJSON);
      let updated = false;
      
      for (const user of users) {
        if (parseInt(user.user.id) === parseInt(senderId)) {
          if (user.unread_count > 0) {
            user.unread_count = 0;
            updated = true;
          }
          break;
        }
      }
      
      // Only force update if something changed
      if (updated) {
        updateUserList(users, true);
      }
    } catch (e) {
      console.error('Error updating unread status:', e);
    }
  }
  
  // Find the chat window for this sender
  const chatWindow = document.querySelector(`.private-chat-${senderId}`);
  if (!chatWindow) return;
  
  // Update all messages from this sender to "read" status
  const messages = chatWindow.querySelectorAll('.chat-message.other-message');
  messages.forEach(message => {
    const statusIndicator = message.querySelector('.message-status');
    if (statusIndicator) {
      statusIndicator.className = 'message-status read';
      statusIndicator.innerHTML = '✓✓';
    }
  });
  
  // Send read receipt to server via WebSocket
  if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
    getCurrentUserId().then(currentUserId => {
      if (currentUserId) {
        chatSocket.send(JSON.stringify({
          type: 'messages_read',
          sender_id: currentUserId,
          receiver_id: senderId,
          content: ''
        }));
      }
    });
  }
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
