// utils.js

// Debounce: delays execution until after wait time has elapsed.
function debounce(func, wait) {
    let timeout;
    return function (...args) {
      const later = () => {
        clearTimeout(timeout);
        func.apply(this, args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }
  
  // Throttle: limits the frequency of function calls.
  function throttle(func, limit) {
    let inThrottle;
    return function (...args) {
      if (!inThrottle) {
        func.apply(this, args);
        inThrottle = true;
        setTimeout(() => (inThrottle = false), limit);
      }
    };
  }
  
  // Format date for display.
  function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString();
  }
  
  // Auth-aware fetch wrapper that handles 401 responses
  async function fetchWithAuth(url, options = {}) {
    // Ensure credentials are always included to send cookies
    options.credentials = 'include';
    
    try {
      const response = await fetch(url, options);
      
      // Handle 401 Unauthorized responses
      if (response.status === 401) {
        console.log('Authentication required. Redirecting to login...');
        
        // Close WebSocket if it exists
        if (window.chatSocket) {
          window.chatSocket.close();
        }
        
        // Hide chat panel if it exists
        const chatPanel = document.getElementById('chat-side-panel');
        if (chatPanel) {
          chatPanel.classList.add('hidden');
        }
        
        // Update navbar to unauthenticated state
        if (typeof updateNavbar === 'function') {
          updateNavbar(false);
        }
        
        // Navigate to login page
        if (typeof loadPage === 'function') {
          loadPage('login');
        } else {
          window.location.href = '/login';
        }
        
        // Return a rejected promise to stop further processing
        return Promise.reject({ status: 'error', message: 'Authentication required' });
      }
      
      return response;
    } catch (error) {
      console.error('Fetch error:', error);
      throw error;
    }
  }
  
  // Expose utility functions.
  window.debounce = debounce;
  window.throttle = throttle;
  window.formatDate = formatDate;
  window.fetchWithAuth = fetchWithAuth;
