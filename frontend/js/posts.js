// posts.js

// Load Feed view (list of posts)
function loadFeedPage() {
    const mainContent = document.getElementById('main-content');
    mainContent.innerHTML = `
        <h2>Feed</h2>
        <button id="show-post-form" class="create-post-btn">Create New Post</button>
        <div id="post-form" style="display: none;">
            <h3>Create a New Post</h3>
            <form id="create-post-form">
                <input type="text" name="title" placeholder="Title" required>
                <textarea name="content" placeholder="Your post content" required></textarea>
                <div id="categories-container"></div>
                <div class="selected-categories" id="selected-categories"></div>
                <button type="submit">Post</button>
                <button type="button" id="cancel-post">Cancel</button>
            </form>
        </div>
        <div id="posts-loading">
            <p>Loading posts...</p>
            <div class="loading-spinner"></div>
        </div>
        <div id="posts-list" style="display: none;"></div>
    `;

    // Show form and load categories
    document.getElementById('show-post-form').addEventListener('click', async function() {
        document.getElementById('post-form').style.display = 'block';
        this.style.display = 'none';
        
        // Load categories
        await fetchCategories();
        createCategoryCheckboxes('categories-container');
        
        // Add change event listener for category checkboxes
        const categoriesContainer = document.getElementById('categories-container');
        categoriesContainer.addEventListener('change', function(e) {
            if (e.target.type === 'checkbox') {
                updateSelectedCategories();
            }
        });
    });

    // Function to update selected categories display
    function updateSelectedCategories() {
        const selectedCategoriesDiv = document.getElementById('selected-categories');
        const selectedCheckboxes = document.querySelectorAll('#categories-container input[type="checkbox"]:checked');
        
        let html = '<div class="selected-tags">';
        selectedCheckboxes.forEach(checkbox => {
            const categoryName = checkbox.nextElementSibling.textContent.trim();
            html += `
                <span class="category-tag">
                    ${categoryName}
                    <button type="button" class="remove-category" data-category-id="${checkbox.value}">×</button>
                </span>
            `;
        });
        html += '</div>';
        
        selectedCategoriesDiv.innerHTML = selectedCheckboxes.length > 0 ? html : '';

        // Add click handlers for remove buttons
        document.querySelectorAll('.remove-category').forEach(button => {
            button.addEventListener('click', function(e) {
                const categoryId = e.target.dataset.categoryId;
                const checkbox = document.querySelector(`#category-${categoryId}`);
                if (checkbox) {
                    checkbox.checked = false;
                    updateSelectedCategories();
                }
            });
        });
    }

    // Cancel button handler
    document.getElementById('cancel-post').addEventListener('click', function() {
        document.getElementById('post-form').style.display = 'none';
        document.getElementById('show-post-form').style.display = 'block';
    });

    // Create post handler
    document.getElementById('create-post-form').addEventListener('submit', function(e) {
        e.preventDefault();
        const formData = new FormData(e.target);
        
        // Get selected categories
        const selectedCategories = Array.from(document.querySelectorAll('#categories-container input[type="checkbox"]:checked'))
            .map(checkbox => parseInt(checkbox.value));

        const postData = {
            title: formData.get('title'),
            content: formData.get('content'),
            categories: selectedCategories
        };

        fetchWithAuth('/api/posts', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(postData)
        })
        .then(response => response.json())
        .then(result => {
            if (result.status === 'success') {
                e.target.reset();
                document.getElementById('post-form').style.display = 'none';
                document.getElementById('show-post-form').style.display = 'block';
                document.getElementById('selected-categories').innerHTML = '';
                fetchPosts();
            } else {
              console.log('Error creating post: ' + result.message);
            }
        })
        .catch(error => console.error('Error:', error));
    });

    // Improved fetchPosts with loading state
    fetchPosts();
}

function fetchPosts() {
    const loadingElement = document.getElementById('posts-loading');
    const postsListElement = document.getElementById('posts-list');
    
    loadingElement.style.display = 'block';
    postsListElement.style.display = 'none';
    
    fetchWithAuth('/api/posts')
        .then(response => response.json())
        .then(data => {
            if (data.status === 'success' && data.data && Array.isArray(data.data.posts)) {
                displayPosts(data.data.posts);
            } else {
                throw new Error('Invalid data format received from server');
            }
        })
        .catch(error => {
            console.error('Error fetching posts:', error);
            postsListElement.innerHTML = '<p class="error">Failed to load posts. Please try again later.</p>';
        })
        .finally(() => {
            loadingElement.style.display = 'none';
            postsListElement.style.display = 'block';
        });
}

function displayPosts(posts) {
    const postsList = document.getElementById('posts-list');
    postsList.innerHTML = '';

    if (!Array.isArray(posts) || posts.length === 0) {
        postsList.innerHTML = '<p>No posts found.</p>';
        return;
    }

    posts.forEach(post => {
        const postElement = document.createElement('div');
        postElement.className = 'post';
        
        // Create categories HTML if categories exist
        const categoriesHtml = post.Categories ? `
            <div class="post-categories">
                ${post.Categories.map(cat => `
                    <span class="category-tag">${cat.name}</span>
                `).join('')}
            </div>
        ` : '';

        const createdDate = new Date(post.created_at).toLocaleString();
        
        // Add a placeholder for user info that will be populated
        const userInfoPlaceholder = `
            <div class="post-author" id="post-author-${post.id}">
                <div class="author-image-placeholder"></div>
                <span>Loading user...</span>
            </div>
        `;
        
        postElement.innerHTML = `
            ${userInfoPlaceholder}
            <h3 class="post-title" onclick="loadPostDetails(${post.id})">${post.title}</h3>
            <p>${post.content}</p>
            ${categoriesHtml}
            <div class="post-meta">
                <span>Posted: ${createdDate}</span>
                <span>👍 ${post.Likes}</span>
                <span>👎 ${post.Dislikes}</span>
                <span>💬 ${post.Comments}</span>
            </div>
        `;
        postsList.appendChild(postElement);
        
        // Fetch and display the user information
        loadPostAuthorInfo(post.id, post.user_id);
    });
}

// New function to load post author information
async function loadPostAuthorInfo(postId, userId) {
    try {
        const userProfile = await fetchUserProfile(userId);
        if (userProfile) {
            const authorContainer = document.getElementById(`post-author-${postId}`);
            if (authorContainer) {
                authorContainer.innerHTML = `
                    <img 
                        src="${userProfile.image_path}" 
                        alt="${userProfile.username}" 
                        class="author-profile-image" 
                        title="${userProfile.first_name} ${userProfile.last_name}"
                        onclick="loadProfilePage(${userId})"
                    >
                    <span class="author-name" title="View profile">${userProfile.username}</span>
                `;
                
                // Add pointer cursor style to make it clear the image is clickable
                authorContainer.style.cursor = 'pointer';
                
                // Make the entire author container clickable
                authorContainer.addEventListener('click', () => {
                    loadProfilePage(userId);
                });
            }
        }
    } catch (error) {
        console.error(`Error loading author for post ${postId}:`, error);
    }
}

// Load a specific post's details and comments.
function loadPostDetails(postId) {
    // Store the current post ID
    window.currentPostId = postId;
    
    const mainContent = document.getElementById('main-content');
    mainContent.innerHTML = `
        <div id="post-loading">
            <p>Loading post...</p>
            <div class="loading-spinner"></div>
        </div>
        <div id="post-details" style="display: none;"></div>
        <div id="comments-section" style="display: none;">
            <h3>Comments</h3>
            <div id="comments-loading">
                <p>Loading comments...</p>
                <div class="loading-spinner"></div>
            </div>
            <div id="comments-list"></div>
            <form id="comment-form">
                <textarea name="comment" placeholder="Your comment" required></textarea>
                <button type="submit">Comment</button>
            </form>
        </div>
        <button onclick="loadPage('feed')" class="back-button">Back to Feed</button>
    `;

    // Fetch and display the post
    fetchWithAuth(`/api/posts/${postId}`)
        .then(response => response.json())
        .then(result => {
            if (result.status === 'success' && result.data) {
                const post = result.data;
                displayPostDetail(post);
            } else {
                throw new Error('Failed to load post details');
            }
        })
        .catch(error => {
            console.error('Error fetching post:', error);
            document.getElementById('post-details').innerHTML = `
                <div class="error-message">
                    <p>Failed to load post details. Please try again later.</p>
                </div>
            `;
            document.getElementById('post-details').style.display = 'block';
            document.getElementById('post-loading').style.display = 'none';
        });

    // Load comments
    fetchWithAuth(`/api/posts/${postId}/comments`)
        .then(response => response.json())
        .then(result => {
            if (result.status === 'success') {
                if (result.data && result.data.comments) {
                    console.log(result.data.comments);
                    displayComments(result.data.comments, result.data.pagination);
                } else {
                    // Show no comments message when comments array is empty or null
                    document.getElementById('comments-list').innerHTML = '<p class="no-comments">No comments yet. Be the first to comment!</p>';
                }
            } else {
                throw new Error('Invalid comment data format received');
            }
        })
        .catch(error => {
            console.error('Error fetching comments:', error);
            document.getElementById('comments-list').innerHTML = '<p class="error">Failed to load comments. Please try again later.</p>';
        })
        .finally(() => {
            document.getElementById('comments-loading').style.display = 'none';
        });

    // Handle new comment submission
    document.getElementById('comment-form').addEventListener('submit', function(e) {
        e.preventDefault();
        const commentText = e.target.comment.value;
        
        if (!commentText.trim()) {
            return;
        }
        
        fetchWithAuth(`/api/posts/${postId}/comments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: commentText })
        })
        .then(response => response.json())
        .then(result => {
            if (result.status === 'success') {
                fetchWithAuth(`/api/posts/${postId}/comments`)
                    .then(response => response.json())
                    .then(result => {
                        if (result.status === 'success') {
                            if (result.data && result.data.comments) {
                                console.log(result.data.comments);
                                displayComments(result.data.comments, result.data.pagination);
                            } else {
                                // Show no comments message when comments array is empty or null
                                document.getElementById('comments-list').innerHTML = '<p class="no-comments">No comments yet. Be the first to comment!</p>';
                            }
                        } else {
                            throw new Error('Invalid comment data format received');
                        }
                    })
                    .catch(error => {
                        console.error('Error fetching comments:', error);
                        document.getElementById('comments-list').innerHTML = '<p class="error">Failed to load comments. Please try again later.</p>';
                    })
                    .finally(() => {
                        document.getElementById('comments-loading').style.display = 'none';
                    });
                e.target.comment.value = '';
            } else {
                console.error('Error adding comment:', result.message);
                alert('Failed to add comment. Please try again.');
            }
        })
        .catch(error => {
            console.error('Error:', error);
            alert('An error occurred while posting your comment.');
        });
    });
}

// Update the displayPostDetail function to highlight the user's reaction
async function displayPostDetail(post) {
    const postDetails = document.getElementById('post-details');
    
    // Create categories HTML if categories exist
    const categoriesHtml = post.Categories && post.Categories.length > 0 ? `
        <div class="post-categories">
            ${post.Categories.map(cat => `
                <span class="category-tag">${cat.name}</span>
            `).join('')}
        </div>
    ` : '';
    
    const createdDate = new Date(post.created_at).toLocaleString();
    
    // Add placeholder for author info
    const authorPlaceholder = `<div class="post-author" id="post-author-detail-${post.id}">
        <div class="author-image-placeholder"></div>
        <span>Loading user...</span>
    </div>`;

    // Determine if the user has liked or disliked this post
    const likeActiveClass = post.userLikeStatus === 1 ? 'active' : '';
    const dislikeActiveClass = post.userLikeStatus === -1 ? 'active' : '';
    
    postDetails.innerHTML = `
        <div class="post-detail">
            ${authorPlaceholder}
            <h2 class="post-title">${post.title}</h2>
            <div class="post-content">${post.content}</div>
            ${categoriesHtml}
            <div class="post-meta">
                <span>Posted: ${createdDate}</span>
                <div class="post-actions">
                    <button class="action-btn like-btn ${likeActiveClass}" id="like-post-${post.id}">
                        <span class="like-icon">👍</span> <span class="like-count">${post.Likes}</span>
                    </button>
                    <button class="action-btn dislike-btn ${dislikeActiveClass}" id="dislike-post-${post.id}">
                        <span class="dislike-icon">👎</span> <span class="dislike-count">${post.Dislikes}</span>
                    </button>
                    <span class="comment-count">💬 ${post.Comments}</span>
                </div>
            </div>
        </div>
    `;
    
    document.getElementById('post-loading').style.display = 'none';
    postDetails.style.display = 'block';
    document.getElementById('comments-section').style.display = 'block';
    
    // Load author information
    try {
        await loadPostAuthorInfo(`detail-${post.id}`, post.user_id);
    } catch (error) {
        console.error('Error loading post author:', error);
    }
    
    // Add event listeners for like/dislike buttons
    document.getElementById(`like-post-${post.id}`).addEventListener('click', () => {
        likePost(post.id, 'like');
    });
    
    document.getElementById(`dislike-post-${post.id}`).addEventListener('click', () => {
        likePost(post.id, 'dislike');
    });
}

// Fetch comments for a given post.
function loadComments(postId) {
    const commentsLoading = document.getElementById('comments-loading');
    const commentsList = document.getElementById('comments-list');
    
    commentsLoading.style.display = 'block';
    
    fetchWithAuth(`/api/posts/${postId}/comments`)
        .then(response => response.json())
        .then(result => {
            if (result.status === 'success') {
                if (result.data && result.data.comments) {
                    console.log(result.data.comments);
                    displayComments(result.data.comments, result.data.pagination);
                } else {
                    // Show no comments message when comments array is empty or null
                    commentsList.innerHTML = '<p class="no-comments">No comments yet. Be the first to comment!</p>';
                }
            } else {
                throw new Error('Invalid comment data format received');
            }
        })
        .catch(error => {
            console.error('Error fetching comments:', error);
            commentsList.innerHTML = '<p class="error">Failed to load comments. Please try again later.</p>';
        })
        .finally(() => {
            commentsLoading.style.display = 'none';
        });
}

async function displayComments(comments, pagination) {
    const commentsList = document.getElementById('comments-list');
    commentsList.innerHTML = '';

    if (!comments || comments.length === 0) {
        commentsList.innerHTML = '<p class="no-comments">No comments yet. Be the first to comment!</p>';
        return;
    }

    const fragment = document.createDocumentFragment();
    
    // Track rendered comments to prevent duplicates
    const renderedComments = new Map();

    // Create and append each comment
    for (const comment of comments) {
        // Only render top-level comments and skip duplicates
        if (!comment.parent_comment_id && !renderedComments.has(comment.id)) {
            renderedComments.set(comment.id, true);
            const commentElement = await createCommentElement(comment, pagination.reply_limit);
            fragment.appendChild(commentElement);
        }
    }

    // Add pagination controls if needed
    if (pagination.total_pages > 1) {
        const paginationControl = createPaginationControl(pagination);
        fragment.appendChild(paginationControl);
    }

    commentsList.appendChild(fragment);
}

// Update the createCommentElement function to highlight the user's reaction
async function createCommentElement(comment, replyLimit) {
    const commentElement = document.createElement('div');
    commentElement.className = 'comment';
    commentElement.id = `comment-${comment.id}`;
    
    // Try to get user info
    let userHtml = `<span class="comment-author">User ${comment.user_id}</span>`;
    try {
        const userProfile = await fetchUserProfile(comment.user_id);
        if (userProfile) {
            userHtml = `
                <div class="comment-author">
                    <img 
                        src="${userProfile.image_path}" 
                        alt="${userProfile.username}" 
                        class="author-profile-image-small" 
                        title="${userProfile.first_name} ${userProfile.last_name}"
                        onclick="loadProfilePage(${comment.user_id})"
                    >
                    <span>${userProfile.username}</span>
                </div>
            `;
        }
    } catch (error) {
        console.error(`Error loading user for comment ${comment.id}:`, error);
    }
    
    const createdDate = new Date(comment.created_at).toLocaleString();
    
    // Determine if the user has liked or disliked this comment
    const likeActiveClass = comment.userLikeStatus === 1 ? 'active' : '';
    const dislikeActiveClass = comment.userLikeStatus === -1 ? 'active' : '';
    
    commentElement.innerHTML = `
        <div class="comment-header">
            ${userHtml}
            <span class="comment-date">${createdDate}</span>
        </div>
        <div class="comment-content">${comment.content}</div>
        <div class="comment-actions">
            <button class="action-btn like-btn ${likeActiveClass}" id="like-comment-${comment.id}">
                👍 <span class="like-count">${comment.Likes}</span>
            </button>
            <button class="action-btn dislike-btn ${dislikeActiveClass}" id="dislike-comment-${comment.id}">
                👎 <span class="dislike-count">${comment.Dislikes}</span>
            </button>
            <button class="reply-btn" id="reply-btn-${comment.id}">Reply</button>
            ${comment.ReplyCount > 0 ? 
                `<button class="show-replies-btn" id="show-replies-${comment.id}">
                    Show ${comment.ReplyCount} ${comment.ReplyCount === 1 ? 'reply' : 'replies'}
                </button>` : 
                ''}
        </div>
        <div class="reply-form" id="reply-form-${comment.id}" style="display: none;">
            <textarea id="reply-text-${comment.id}" placeholder="Write your reply..."></textarea>
            <div class="reply-actions">
                <button class="submit-reply" id="submit-reply-${comment.id}">Submit</button>
                <button class="cancel-reply" id="cancel-reply-${comment.id}">Cancel</button>
            </div>
        </div>
        <div class="replies" id="replies-${comment.id}" style="display: none;"></div>
    `;
    
    // Setup event listeners after the element is attached to the DOM
    setTimeout(() => {
        // Like/dislike functionality
        commentElement.querySelector(`#like-comment-${comment.id}`).addEventListener('click', () => {
            likeComment(comment.id, 'like');
        });
        
        commentElement.querySelector(`#dislike-comment-${comment.id}`).addEventListener('click', () => {
            likeComment(comment.id, 'dislike');
        });
        
        // Set up reply functionality using the shared function
        setupReplyEventListeners(commentElement, comment.id);
        
        // Set up show replies button if it exists
        const showRepliesBtn = commentElement.querySelector(`#show-replies-${comment.id}`);
        if (showRepliesBtn) {
            showRepliesBtn.addEventListener('click', function() {
                const repliesContainer = commentElement.querySelector(`#replies-${comment.id}`);
                const isHidden = repliesContainer.style.display === 'none';
                
                if (isHidden) {
                    // Show replies container
                    repliesContainer.style.display = 'block';
                    
                    // If replies container is empty, load replies
                    if (repliesContainer.children.length === 0) {
                        this.textContent = 'Loading replies...';
                        loadRepliesForComment(comment.id, repliesContainer)
                            .then(() => {
                                this.textContent = 'Hide replies';
                            })
                            .catch(() => {
                                this.textContent = `Show ${comment.ReplyCount} ${comment.ReplyCount === 1 ? 'reply' : 'replies'}`;
                                repliesContainer.style.display = 'none';
                            });
                    } else {
                        // Replies already loaded, just update button text
                        this.textContent = 'Hide replies';
                    }
                } else {
                    // Hide replies
                    repliesContainer.style.display = 'none';
                    this.textContent = `Show ${comment.ReplyCount} ${comment.ReplyCount === 1 ? 'reply' : 'replies'}`;
                }
            });
        }
    }, 0);
    
    return commentElement;
}

// New function to load replies for a comment
function loadRepliesForComment(commentId, repliesContainer) {
    return fetchWithAuth(`/api/comments/${commentId}/replies`)
        .then(response => response.json())
        .then(async result => {
            if (result.status === 'success' && Array.isArray(result.data)) {
                repliesContainer.innerHTML = '';
                
                // Create a map to track already rendered comments to prevent duplicates
                const renderedComments = new Map();
                
                for (const reply of result.data) {
                    // Skip if this comment has already been rendered
                    if (renderedComments.has(reply.id)) {
                        continue;
                    }
                    renderedComments.set(reply.id, true);
                    
                    // Create and append the reply element
                    const replyElement = await createCommentElement(reply, 0);
                    replyElement.classList.add('reply');
                    repliesContainer.appendChild(replyElement);
                }
                
                return result;
            } else {
                throw new Error('Invalid reply data format received');
            }
        })
        .catch(error => {
            console.error('Error loading replies:', error);
            repliesContainer.innerHTML = '<p class="error">Failed to load replies. Try again later.</p>';
            throw error;
        });
}

function loadAllReplies(commentId, repliesContainer, loadButton) {
    loadButton.textContent = 'Loading...';
    loadButton.disabled = true;
    
    // Use the shared function for loading replies
    loadRepliesForComment(commentId, repliesContainer)
        .then(() => {
            // Remove the load button since we now have all replies
            loadButton.remove();
        })
        .catch(() => {
            loadButton.textContent = 'Failed to load replies. Try again.';
            loadButton.disabled = false;
        });
}

// New function to set up reply event listeners for nested replies
function setupReplyEventListeners(replyElement, replyId) {
    const replyBtn = replyElement.querySelector(`#reply-btn-${replyId}`);
    const replyForm = replyElement.querySelector(`#reply-form-${replyId}`);
    const submitReply = replyElement.querySelector(`#submit-reply-${replyId}`);
    const cancelReply = replyElement.querySelector(`#cancel-reply-${replyId}`);
    
    if (replyBtn && replyForm && submitReply && cancelReply) {
        // Reply button shows the form
        replyBtn.addEventListener('click', () => {
            replyForm.style.display = 'block';
        });
        
        // Submit button handles the reply submission
        submitReply.addEventListener('click', () => {
            const replyText = replyElement.querySelector(`#reply-text-${replyId}`).value;
            if (replyText.trim()) {
                // Add loading state
                const originalText = submitReply.textContent;
                submitReply.textContent = 'Submitting...';
                submitReply.disabled = true;
                
                submitCommentReply(replyId, replyText)
                    .then(() => {
                        // Clear textarea on success
                        replyElement.querySelector(`#reply-text-${replyId}`).value = '';
                        replyForm.style.display = 'none';
                    })
                    .finally(() => {
                        // Reset button state
                        submitReply.textContent = originalText;
                        submitReply.disabled = false;
                    });
            }
        });
        
        // Cancel button hides the form
        cancelReply.addEventListener('click', () => {
            replyElement.querySelector(`#reply-text-${replyId}`).value = '';
            replyForm.style.display = 'none';
        });
    }
}

function createPaginationControl(pagination) {
    const paginationElement = document.createElement('div');
    paginationElement.className = 'comments-pagination';
    
    let paginationHtml = '';
    for (let i = 1; i <= pagination.total_pages; i++) {
        const activeClass = i === pagination.current_page ? 'active' : '';
        paginationHtml += `<button class="page-btn ${activeClass}" data-page="${i}">${i}</button>`;
    }
    
    paginationElement.innerHTML = paginationHtml;
    
    // Add click handlers to pagination buttons
    paginationElement.addEventListener('click', (e) => {
        if (e.target.classList.contains('page-btn')) {
            const page = e.target.dataset.page;
            fetchCommentsPage(page);
        }
    });
    
    return paginationElement;
}

function submitCommentReply(commentId, replyText) {
    const postId = getPostIdFromUrl(); // Get the current post ID
    
    if (!postId) {
        console.error('Cannot submit reply: Post ID not found');
        alert('Error: Could not determine which post this reply belongs to.');
        return Promise.reject('Post ID not found');
    }
    
    return fetchWithAuth(`/api/posts/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
            content: replyText,
            parent_comment_id: commentId
        })
    })
    .then(response => response.json())
    .then(result => {
        if (result.status === 'success') {
            // For nested replies, we should refresh just that specific reply thread
            const parentReplyContainer = document.querySelector(`#replies-${commentId}`);
            const showRepliesBtn = document.querySelector(`#show-replies-${commentId}`);
            
            if (parentReplyContainer) {
                // Create a temporary loading message
                const loadingEl = document.createElement('div');
                loadingEl.className = 'replies-loading';
                loadingEl.textContent = 'Loading replies...';
                parentReplyContainer.innerHTML = '';
                parentReplyContainer.appendChild(loadingEl);
                
                // Make sure replies container is visible
                parentReplyContainer.style.display = 'block';
                
                // Update the show replies button text if it exists
                if (showRepliesBtn) {
                    showRepliesBtn.textContent = 'Loading replies...';
                }
                
                // Fetch the updated replies
                return loadRepliesForComment(commentId, parentReplyContainer)
                    .then(() => {
                        // Update the button text
                        if (showRepliesBtn) {
                            showRepliesBtn.textContent = 'Hide replies';
                        }
                        return result;
                    });
            } else {
                // If we can't find the specific reply container, fall back to reloading all comments
                loadComments(postId);
                return result;
            }
        } else {
            console.error('Error adding reply:', result.message);
            alert('Failed to add reply. Please try again.');
            throw new Error(result.message);
        }
    })
    .catch(error => {
        console.error('Error:', error);
        alert('An error occurred while posting your reply.');
        throw error;
    });
}

// Get post ID from current URL or page state
function getPostIdFromUrl() {
    // If we've stored the current post ID when loading the post
    if (window.currentPostId) {
        return window.currentPostId;
    }
    
    // Try to extract from URL if using URL patterns like /post/123
    const urlMatch = window.location.pathname.match(/\/post\/(\d+)/);
    if (urlMatch && urlMatch[1]) {
        return urlMatch[1];
    }
    
    // As a fallback, look for post ID in the post details element
    const postDetailsElement = document.getElementById('post-details');
    if (postDetailsElement && postDetailsElement.querySelector('.post-detail')) {
        const postElement = postDetailsElement.querySelector('.post-detail');
        // Try to extract from button IDs like "like-post-123"
        const likeButton = postElement.querySelector('[id^="like-post-"]');
        if (likeButton) {
            const idMatch = likeButton.id.match(/like-post-(\d+)/);
            if (idMatch && idMatch[1]) {
                return idMatch[1];
            }
        }
    }
    
    console.error('Could not determine current post ID');
    return null;
}

// Update the likePost function to update the UI with the user's reaction status
function likePost(postId, action) {
    fetchWithAuth(`/api/posts/${postId}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
    })
    .then(response => response.json())
    .then(result => {
        if (result.status === 'success') {
            // Update the like/dislike count in the UI
            const likeButton = document.querySelector(`#like-post-${postId}`);
            const dislikeButton = document.querySelector(`#dislike-post-${postId}`);
            
            if (likeButton && dislikeButton) {
                // Update counts
                likeButton.querySelector('.like-count').textContent = result.data.likes;
                dislikeButton.querySelector('.dislike-count').textContent = result.data.dislikes;
                
                // Update active states based on userLikeStatus
                likeButton.classList.remove('active');
                dislikeButton.classList.remove('active');
                
                if (result.data.userLikeStatus === 1) {
                    likeButton.classList.add('active');
                } else if (result.data.userLikeStatus === -1) {
                    dislikeButton.classList.add('active');
                }
                // If userLikeStatus is 0, neither button should be active
            }
        } else {
            console.error('Error liking post:', result.message);
        }
    })
    .catch(error => console.error('Error:', error));
}

// Update the likeComment function to update the UI with the user's reaction status
function likeComment(commentId, action) {
    fetchWithAuth(`/api/comments/${commentId}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
    })
    .then(response => response.json())
    .then(result => {
        if (result.status === 'success') {
            // Update the like/dislike count in the UI
            const likeButton = document.querySelector(`#like-comment-${commentId}`);
            const dislikeButton = document.querySelector(`#dislike-comment-${commentId}`);
            
            if (likeButton && dislikeButton) {
                // Update counts
                likeButton.querySelector('.like-count').textContent = result.data.likes;
                dislikeButton.querySelector('.dislike-count').textContent = result.data.dislikes;
                
                // Update active states based on userLikeStatus
                likeButton.classList.remove('active');
                dislikeButton.classList.remove('active');
                
                if (result.data.userLikeStatus === 1) {
                    likeButton.classList.add('active');
                } else if (result.data.userLikeStatus === -1) {
                    dislikeButton.classList.add('active');
                }
                // If userLikeStatus is 0, neither button should be active
            }
        } else {
            console.error('Error liking comment:', result.message);
        }
    })
    .catch(error => console.error('Error:', error));
}

function fetchCommentsPage(page) {
    const postId = getPostIdFromUrl();
    if (!postId) return;
    
    const commentsLoading = document.getElementById('comments-loading');
    const commentsList = document.getElementById('comments-list');
    
    commentsLoading.style.display = 'block';
    commentsList.innerHTML = '';
    
    fetchWithAuth(`/api/posts/${postId}/comments?page=${page}&limit=10`)
        .then(response => response.json())
        .then(result => {
            if (result.status === 'success' && result.data && result.data.comments) {
                displayComments(result.data.comments, result.data.pagination);
            } else {
                throw new Error('Invalid comment data format received');
            }
        })
        .catch(error => {
            console.error('Error fetching comments:', error);
            commentsList.innerHTML = '<p class="error">Failed to load comments. Please try again later.</p>';
        })
        .finally(() => {
            commentsLoading.style.display = 'none';
        });
}

// Expose post functions globally.
window.loadFeedPage = loadFeedPage;
window.loadPostDetails = loadPostDetails;
window.loadPostAuthorInfo = loadPostAuthorInfo;
