function loadNotFoundPage() {
    const mainContent = document.getElementById('main-content');
    mainContent.innerHTML = `
        <div class="not-found-container">
            <h1 class="not-found-title">404</h1>
            <h2>Page Not Found</h2>
            <p>The page you are looking for doesn't exist or has been moved.</p>
            <button class="btn btn-primary" onclick="loadPage('feed')">Back to Feed</button>
        </div>
    `;
    
    // Update document title
    document.title = "404 Not Found - Real-Time Forum";
}

// Expose function globally
window.loadNotFoundPage = loadNotFoundPage;