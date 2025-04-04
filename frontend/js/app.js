// app.js

// On DOMContentLoaded, check session status.
document.addEventListener('DOMContentLoaded', function() {
    // Ensure checkSession is defined
    if (typeof checkSession !== 'function') {
        console.error('checkSession function is not defined');
        updateNavbar(false);
        initializeRouter();
        return;
    }
    
    // Check if user is logged in
    checkSession()
        .then(user => {
            if (user) {
                updateNavbar(true, user.username);
                // Show chat side panel if user is authenticated
                document.getElementById('chat-side-panel').classList.remove('hidden');
                // Initialize notifications
                if (typeof initNotifications === 'function') {
                    initNotifications();
                }
            } else {
                updateNavbar(false);
            }
        })
        .catch(err => {
            console.error('Auth check failed:', err);
            updateNavbar(false);
        })
        .finally(() => {
            // Always initialize the router, regardless of auth status
            initializeRouter();
        });
});
