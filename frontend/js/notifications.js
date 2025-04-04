// Notification System for Real-Time Forum

// Store notifications
let notifications = [];
let unreadCount = 0;

// Initialize notification system
function initNotifications() {
  // Add notification icon to navbar
  const navRight = document.querySelector('.nav-right');
  if (navRight) {
    const notifElement = document.createElement('div');
    notifElement.className = 'notification-icon';
    notifElement.innerHTML = `
      <div class="icon">🔔</div>
      <span class="notification-badge" id="notification-badge" style="display: none;">0</span>
      <div class="notification-dropdown" id="notification-dropdown">
        <div class="notification-header">
          <h3>Notifications</h3>
          <button id="mark-all-read">Mark all as read</button>
        </div>
        <div class="notification-list" id="notification-list">
          <div class="empty-notification">No notifications</div>
        </div>
      </div>
    `;
    
    // Insert before the username display
    navRight.insertBefore(notifElement, navRight.firstChild);
    
    // Add event listeners
    document.querySelector('.notification-icon .icon').addEventListener('click', toggleNotificationDropdown);
    document.getElementById('mark-all-read').addEventListener('click', markAllAsRead);
  }
  
  // Listen for notification events from websocket
  if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
    // The existing chatSocket.onmessage already handles messages
    // We'll add a case for notifications
  }
}

// Toggle notification dropdown
function toggleNotificationDropdown(e) {
  const dropdown = document.getElementById('notification-dropdown');
  if (dropdown.classList.contains('active')) {
    dropdown.classList.remove('active');
  } else {
    dropdown.classList.add('active');
    renderNotifications();
  }
  e.stopPropagation();
}

// Add a notification
function addNotification(data) {
  const notification = {
    id: Date.now(),
    type: data.type, // 'message', 'comment', 'like'
    content: data.content,
    sourceId: data.sourceId, // user_id or post_id
    read: false,
    time: new Date()
  };
  
  notifications.unshift(notification);
  unreadCount++;
  updateNotificationBadge();
  
  // Show desktop notification if enabled
  showDesktopNotification(notification);
  
  // Play sound if enabled
  if (notificationSoundEnabled) {
    playNotificationSound();
  }
  
  // If dropdown is open, refresh the list
  if (document.getElementById('notification-dropdown').classList.contains('active')) {
    renderNotifications();
  }
}

// Update notification badge
function updateNotificationBadge() {
  const badge = document.getElementById('notification-badge');
  if (unreadCount > 0) {
    badge.textContent = unreadCount > 9 ? '9+' : unreadCount;
    badge.style.display = 'block';
  } else {
    badge.style.display = 'none';
  }
}

// Render notifications in dropdown
function renderNotifications() {
  const notificationList = document.getElementById('notification-list');
  if (!notificationList) return;
  
  if (notifications.length === 0) {
    notificationList.innerHTML = '<div class="empty-notification">No notifications</div>';
    return;
  }
  
  notificationList.innerHTML = '';
  
  notifications.slice(0, 10).forEach(notification => {
    const notifElement = document.createElement('div');
    notifElement.className = `notification-item ${notification.read ? 'read' : 'unread'}`;
    notifElement.dataset.id = notification.id;
    
    // Format time
    const timeAgo = formatTimeAgo(notification.time);
    
    // Create notification content based on type
    let content = '';
    switch(notification.type) {
      case 'message':
        content = `<strong>${notification.content.sender}</strong> sent you a message`;
        break;
      case 'comment':
        content = `<strong>${notification.content.commenter}</strong> commented on your post`;
        break;
      case 'like':
        content = `<strong>${notification.content.liker}</strong> liked your ${notification.content.target}`;
        break;
      case 'status':
        content = `<strong>${notification.content.username}</strong> is now online`;
        break;
    }
    
    notifElement.innerHTML = `
      <div class="notification-content">${content}</div>
      <div class="notification-time">${timeAgo}</div>
    `;
    
    notifElement.addEventListener('click', () => {
      markAsRead(notification.id);
      navigateToNotificationSource(notification);
    });
    
    notificationList.appendChild(notifElement);
  });
}

// Mark a notification as read
function markAsRead(id) {
  const notification = notifications.find(n => n.id === id);
  if (notification && !notification.read) {
    notification.read = true;
    unreadCount--;
    updateNotificationBadge();
    renderNotifications();
  }
}

// Mark all notifications as read
function markAllAsRead(e) {
  if (e) e.stopPropagation();
  
  notifications.forEach(notification => {
    notification.read = true;
  });
  unreadCount = 0;
  updateNotificationBadge();
  renderNotifications();
}

// Navigate to the source of a notification
function navigateToNotificationSource(notification) {
  switch(notification.type) {
    case 'message':
      // Open chat with user
      const user = {
        id: notification.sourceId,
        username: notification.content.sender
      };
      openPrivateChat(user);
      break;
    case 'comment':
      // Go to post
      loadPage(`post/${notification.content.postId}`);
      break;
    case 'like':
      // Go to post or comment
      if (notification.content.target === 'post') {
        loadPage(`post/${notification.sourceId}`);
      } else {
        // Comment like - go to the post containing the comment
        loadPage(`post/${notification.content.postId}`);
      }
      break;
    case 'status':
      // Open chat with the user who came online
      const onlineUser = {
        id: notification.sourceId,
        username: notification.content.username
      };
      openPrivateChat(onlineUser);
      break;
  }
}

// Format time ago (e.g., "2 minutes ago")
function formatTimeAgo(date) {
  const seconds = Math.floor((new Date() - date) / 1000);
  
  let interval = Math.floor(seconds / 31536000);
  if (interval > 1) return interval + ' years ago';
  if (interval === 1) return '1 year ago';
  
  interval = Math.floor(seconds / 2592000);
  if (interval > 1) return interval + ' months ago';
  if (interval === 1) return '1 month ago';
  
  interval = Math.floor(seconds / 86400);
  if (interval > 1) return interval + ' days ago';
  if (interval === 1) return '1 day ago';
  
  interval = Math.floor(seconds / 3600);
  if (interval > 1) return interval + ' hours ago';
  if (interval === 1) return '1 hour ago';
  
  interval = Math.floor(seconds / 60);
  if (interval > 1) return interval + ' minutes ago';
  if (interval === 1) return '1 minute ago';
  
  return 'just now';
}

// Desktop notification system
let notificationPermission = 'default';

// Check if browser supports notifications and ask for permission
function requestNotificationPermission() {
  if (!('Notification' in window)) {
    console.log('This browser does not support desktop notifications');
    return;
  }
  
  if (Notification.permission === 'granted') {
    notificationPermission = 'granted';
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission().then(permission => {
      notificationPermission = permission;
    });
  }
}

// Show desktop notification
function showDesktopNotification(notification) {
  if (notificationPermission !== 'granted' || document.visibilityState === 'visible') {
    return;
  }
  
  let title = 'Real-Time Forum';
  let options = {
    icon: '/favicon.jpg',
    body: ''
  };
  
  switch(notification.type) {
    case 'message':
      title = `New message from ${notification.content.sender}`;
      options.body = notification.content.preview || 'You have a new message';
      break;
    case 'comment':
      title = `New comment on your post`;
      options.body = `${notification.content.commenter} commented on your post`;
      break;
    case 'like':
      title = `New like`;
      options.body = `${notification.content.liker} liked your ${notification.content.target}`;
      break;
    case 'status':
      title = `User Online`;
      options.body = `${notification.content.username} is now online`;
      break;
  }
  
  const desktopNotif = new Notification(title, options);
  
  desktopNotif.onclick = function() {
    window.focus();
    navigateToNotificationSource(notification);
    markAsRead(notification.id);
    this.close();
  };
}

// Sound notification system
const notificationSound = new Audio('/assets/notification-sound.mp3');
let notificationSoundEnabled = true;

function playNotificationSound() {
  // Only play if the tab is not visible
  if (document.visibilityState !== 'visible' && notificationSoundEnabled) {
    notificationSound.play().catch(err => {
      console.log('Failed to play notification sound:', err);
    });
  }
}

// Toggle notification sound
function toggleNotificationSound() {
  notificationSoundEnabled = !notificationSoundEnabled;
  localStorage.setItem('notification-sound', notificationSoundEnabled ? 'enabled' : 'disabled');
  return notificationSoundEnabled;
}

// Initialize notification settings from local storage
function initNotificationSettings() {
  const soundSetting = localStorage.getItem('notification-sound');
  if (soundSetting === 'disabled') {
    notificationSoundEnabled = false;
  }
}

// Document visibility change detection
document.addEventListener('visibilitychange', function() {
  if (document.visibilityState === 'visible') {
    // If dropdown is open, refresh the list when tab becomes visible
    if (document.getElementById('notification-dropdown')?.classList.contains('active')) {
      renderNotifications();
    }
  }
});

// Initialize notifications on page load
document.addEventListener('DOMContentLoaded', function() {
  requestNotificationPermission();
  initNotificationSettings();
});

// Close dropdown when clicking elsewhere
document.addEventListener('click', function(e) {
  const dropdown = document.getElementById('notification-dropdown');
  const icon = document.querySelector('.notification-icon .icon');
  
  if (dropdown && dropdown.classList.contains('active') && 
      !dropdown.contains(e.target) && e.target !== icon) {
    dropdown.classList.remove('active');
  }
});

// Export functions
window.initNotifications = initNotifications;
window.addNotification = addNotification;
window.toggleNotificationSound = toggleNotificationSound;