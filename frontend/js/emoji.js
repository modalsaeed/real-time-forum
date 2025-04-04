// Simple emoji picker implementation

// Commonly used emojis
const popularEmojis = [
  '😀', '😂', '😊', '😍', '🥰', '😎', '😢', '😭', '😡', '😱',
  '👍', '👎', '👌', '🙏', '❤️', '🔥', '🎉', '🤔', '👏', '🤝'
];

// Initialize emoji picker
function initEmojiPicker() {
  // Create emoji button and picker for each chat window
  document.addEventListener('chat-window-created', function(e) {
    if (!e.detail || !e.detail.chatWindow) return;
    
    const chatWindow = e.detail.chatWindow;
    const form = chatWindow.querySelector('.private-chat-form');
    if (!form) return;
    
    // Create emoji button
    const emojiButton = document.createElement('button');
    emojiButton.type = 'button';
    emojiButton.className = 'emoji-button';
    emojiButton.innerHTML = '😊';
    emojiButton.title = 'Insert emoji';
    
    // Create emoji picker
    const emojiPicker = document.createElement('div');
    emojiPicker.className = 'emoji-picker';
    emojiPicker.style.display = 'none';
    
    // Add popular emojis
    popularEmojis.forEach(emoji => {
      const emojiElement = document.createElement('span');
      emojiElement.className = 'emoji';
      emojiElement.textContent = emoji;
      emojiElement.addEventListener('click', function() {
        const input = form.querySelector('input');
        if (input) {
          input.value += emoji;
          input.focus();
        }
        emojiPicker.style.display = 'none';
      });
      emojiPicker.appendChild(emojiElement);
    });
    
    // Toggle emoji picker
    emojiButton.addEventListener('click', function(e) {
      e.preventDefault();
      if (emojiPicker.style.display === 'none') {
        emojiPicker.style.display = 'flex';
      } else {
        emojiPicker.style.display = 'none';
      }
    });
    
    // Close picker when clicking outside
    document.addEventListener('click', function(e) {
      if (!emojiButton.contains(e.target) && !emojiPicker.contains(e.target)) {
        emojiPicker.style.display = 'none';
      }
    });
    
    // Insert emoji button and picker
    form.insertBefore(emojiButton, form.querySelector('button'));
    form.insertBefore(emojiPicker, form.querySelector('button'));
  });
}

// Function to parse text and replace emoji shortcodes
function parseEmojis(text) {
  // Simple emoji mapping
  const emojiMap = {
    ':)': '😊',
    ':D': '😀',
    ':(': '😞',
    ':P': '😛',
    '<3': '❤️',
    ':/': '😕',
    ':*': '😘',
    ';)': '😉',
    ':O': '😮',
    ':|': '😐'
  };
  
  // Replace emoji shortcodes
  Object.keys(emojiMap).forEach(code => {
    text = text.replace(new RegExp(escapeRegExp(code), 'g'), emojiMap[code]);
  });
  
  return text;
}

// Helper function to escape special regex characters
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Modify the sendMessage function to parse emojis
const originalSendMessage = window.sendMessage;
window.sendMessage = async function(receiverId, message) {
  const parsedMessage = parseEmojis(message);
  return originalSendMessage(receiverId, parsedMessage);
};

// Initialize emoji picker on DOM load
document.addEventListener('DOMContentLoaded', initEmojiPicker);

// Expose functions globally
window.parseEmojis = parseEmojis;