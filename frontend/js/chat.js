// chat.js

let chatSocket;

// Load Chat view.
function loadChatPage() {
  const mainContent = document.getElementById('main-content');
  mainContent.innerHTML = `
    <h2>Chat</h2>
    <div id="chat-window">
      <div id="chat-messages"></div>
      <form id="chat-form">
        <input type="text" name="message" placeholder="Type your message" required>
        <button type="submit">Send</button>
      </form>
    </div>
  `;

  // Establish a WebSocket connection.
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
  };

  chatSocket.onmessage = function(event) {
    const data = JSON.parse(event.data);
    displayChatMessage(data);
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

// Expose chat functions globally.
window.loadChatPage = loadChatPage;
