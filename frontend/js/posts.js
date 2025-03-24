// posts.js

// Load Feed view (list of posts)
function loadFeedPage() {
    const mainContent = document.getElementById('main-content');
    mainContent.innerHTML = `
      <h2>Feed</h2>
      <div id="post-form">
        <h3>Create a New Post</h3>
        <form id="create-post-form">
          <input type="text" name="title" placeholder="Title" required>
          <textarea name="content" placeholder="Your post content" required></textarea>
          <button type="submit">Post</button>
        </form>
      </div>
      <div id="posts-list">
        <!-- Posts will be loaded here -->
      </div>
    `;
  
    // Attach event for creating a post.
    document.getElementById('create-post-form').addEventListener('submit', function(e) {
      e.preventDefault();
      const formData = new FormData(e.target);
      const postData = {
        title: formData.get('title'),
        content: formData.get('content')
      };
  
      fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(postData)
      })
        .then(response => response.json())
        .then(result => {
          if (result.success) {
            fetchPosts();
          } else {
            alert('Error creating post: ' + result.message);
          }
        })
        .catch(error => console.error('Error:', error));
    });
  
    // Load posts list.
    fetchPosts();
  }
  
  function fetchPosts() {
    fetch('/api/posts')
      .then(response => response.json())
      .then(posts => {
        displayPosts(posts);
      })
      .catch(error => console.error('Error fetching posts:', error));
  }
  
  function displayPosts(posts) {
    const postsList = document.getElementById('posts-list');
    postsList.innerHTML = '';
  
    posts.forEach(post => {
      const postElement = document.createElement('div');
      postElement.className = 'post';
      postElement.innerHTML = `
        <h3>${post.title}</h3>
        <p>${post.content}</p>
        <button onclick="loadPostDetails(${post.id})">View Comments</button>
      `;
      postsList.appendChild(postElement);
    });
  }
  
  // Load a specific post's details and comments.
  function loadPostDetails(postId) {
    const mainContent = document.getElementById('main-content');
    mainContent.innerHTML = `
      <div id="post-details"></div>
      <div id="comments-section">
        <h3>Comments</h3>
        <form id="comment-form">
          <textarea name="comment" placeholder="Your comment" required></textarea>
          <button type="submit">Comment</button>
        </form>
        <div id="comments-list"></div>
      </div>
      <button onclick="loadPage('feed')">Back to Feed</button>
    `;
  
    // Fetch and display the post.
    fetch('/api/posts/' + postId)
      .then(response => response.json())
      .then(post => {
        document.getElementById('post-details').innerHTML = `
          <h3>${post.title}</h3>
          <p>${post.content}</p>
        `;
      })
      .catch(error => console.error('Error fetching post:', error));
  
    // Load comments.
    loadComments(postId);
  
    // Handle new comment submission.
    document.getElementById('comment-form').addEventListener('submit', function(e) {
      e.preventDefault();
      const commentText = e.target.comment.value;
      fetch(`/api/posts/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: commentText })
      })
        .then(response => response.json())
        .then(result => {
          if (result.success) {
            loadComments(postId);
            e.target.comment.value = '';
          } else {
            alert('Error adding comment: ' + result.message);
          }
        })
        .catch(error => console.error('Error:', error));
    });
  }
  
  // Fetch comments for a given post.
  function loadComments(postId) {
    fetch(`/api/posts/${postId}/comments?page=1&limit=10`)
      .then(response => response.json())
      .then(comments => {
        displayComments(comments);
      })
      .catch(error => console.error('Error fetching comments:', error));
  }
  
  function displayComments(comments) {
    const commentsList = document.getElementById('comments-list');
    commentsList.innerHTML = '';
  
    comments.forEach(comment => {
      const commentElement = document.createElement('div');
      commentElement.className = 'comment';
      commentElement.innerHTML = `
        <p><strong>${comment.user.nickname}</strong> (${new Date(comment.createdAt).toLocaleString()}):</p>
        <p>${comment.content}</p>
      `;
      commentsList.appendChild(commentElement);
    });
  }
  
  // Expose post functions globally.
  window.loadFeedPage = loadFeedPage;
  window.loadPostDetails = loadPostDetails;
  