// Debounce utility function
   function debounce(func, wait) {
    let timeout;
    return function(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
    };
}


document.addEventListener("DOMContentLoaded", () => {
    const API_BASE_URL = "http://localhost:8080/api/";


    async function fetchPosts(query = "") {
        const token = sessionStorage.getItem("token");
        try {
            console.log(`Fetching posts with query: ${query}`);
            const response = await fetch(`${API_BASE_URL}posts?search=${query}`, {
                method: "GET",
                headers: { "Authorization": `Bearer ${token}` }
            });

            console.log("API call response:", response); // Log the response

            if (!response.ok) {
                throw new Error("Failed to fetch posts");
            }

            const result = await response.json();
            const posts = result.data; // Access the data property
            console.log("Fetched posts:", posts); // Log the fetched posts
            displayPosts(posts);
        } catch (error) {
            console.error("Fetch posts error:", error);
        }
    }

    function displayPosts(posts) {
        const postsContainer = document.getElementById("posts-container");
        postsContainer.innerHTML = ""; // Clear existing posts

        if (!Array.isArray(posts)) {
            const postElement = document.createElement("div");
                postElement.className = "post";
                postElement.innerHTML = `
                    <h3>${posts.title}</h3>
                    <p>${posts.content}</p>
                    <p><strong>Author:</strong> ${posts.user_id}</p>
                    <p><strong>Created At:</strong> ${new Date(posts.created_at).toLocaleString()}</p>
                    <button onclick="fetchComments(${posts.id})">View Comments</button>
                    <div id="comments-container-${posts.id}" class="comments-container"></div>
                `;
                postsContainer.appendChild(postElement);
            return;
        } else {
            posts.forEach(post => {
                const postElement = document.createElement("div");
                postElement.className = "post";
                postElement.innerHTML = `
                    <h3>${post.title}</h3>
                    <p>${post.content}</p>
                    <p><strong>Author:</strong> ${post.user_id}</p>
                    <p><strong>Created At:</strong> ${new Date(post.created_at).toLocaleString()}</p>
                    <button onclick="fetchComments(${post.id})">View Comments</button>
                    <div id="comments-container-${post.id}" class="comments-container"></div>
                `;
                postsContainer.appendChild(postElement);
            });
        }
        
    }

    async function fetchComments(postId) {
        const token = sessionStorage.getItem("token");
        try {
            const response = await fetch(`${API_BASE_URL}posts/${postId}/comments`, {
                method: "GET",
                headers: { "Authorization": `Bearer ${token}` }
            });

            if (!response.ok) {
                throw new Error("Failed to fetch comments");
            }

            const comments = await response.json();
            displayComments(postId, comments);
        } catch (error) {
            console.error("Fetch comments error:", error);
        }
    }

    function displayComments(postId, comments) {
        const commentsContainer = document.getElementById(`comments-container-${postId}`);
        commentsContainer.innerHTML = "";

        comments.forEach(comment => {
            const commentElement = document.createElement("div");
            commentElement.className = "comment";
            commentElement.innerHTML = `
                <p>${comment.content}</p>
                <p><strong>Author:</strong> ${comment.user_id}</p>
                <p><strong>Created At:</strong> ${new Date(comment.created_at).toLocaleString()}</p>
            `;
            commentsContainer.appendChild(commentElement);
        });
    }

    async function createPost(title, content) {
        const token = sessionStorage.getItem("token");
        try {
            const response = await fetch(`${API_BASE_URL}posts`, {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ title, content })
            });

            if (!response.ok) {
                throw new Error("Failed to create post");
            }

            fetchPosts();
        } catch (error) {
            console.error("Create post error:", error);
        }
    }

    async function editPost(postId, title, content) {
        const token = sessionStorage.getItem("token");
        try {
            const response = await fetch(`${API_BASE_URL}posts/${postId}`, {
                method: "PUT",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ title, content })
            });

            if (!response.ok) {
                throw new Error("Failed to edit post");
            }

            fetchPosts();
        } catch (error) {
            console.error("Edit post error:", error);
        }
    }

    async function deletePost(postId) {
        const token = sessionStorage.getItem("token");
        try {
            const response = await fetch(`${API_BASE_URL}posts/${postId}`, {
                method: "DELETE",
                headers: { "Authorization": `Bearer ${token}` }
            });

            if (!response.ok) {
                throw new Error("Failed to delete post");
            }

            fetchPosts();
        } catch (error) {
            console.error("Delete post error:", error);
        }
    }

    async function fetchCategories() {
        const token = sessionStorage.getItem("token");
        try {
            const response = await fetch(`${API_BASE_URL}categories`, {
                method: "GET",
                headers: { "Authorization": `Bearer ${token}` }
            });

            if (!response.ok) {
                throw new Error("Failed to fetch categories");
            }

            const categories = await response.json();
            console.log("Fetched categories:", categories);
        } catch (error) {
            console.error("Fetch categories error:", error);
        }
    }

    async function createCategory(name) {
        const token = sessionStorage.getItem("token");
        try {
            const response = await fetch(`${API_BASE_URL}categories`, {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ name })
            });

            if (!response.ok) {
                throw new Error("Failed to create category");
            }

            fetchCategories();
        } catch (error) {
            console.error("Create category error:", error);
        }
    }

    async function editCategory(categoryId, name) {
        const token = sessionStorage.getItem("token");
        try {
            const response = await fetch(`${API_BASE_URL}categories/${categoryId}`, {
                method: "PUT",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ name })
            });

            if (!response.ok) {
                throw new Error("Failed to edit category");
            }

            fetchCategories();
        } catch (error) {
            console.error("Edit category error:", error);
        }
    }

    async function deleteCategory(categoryId) {
        const token = sessionStorage.getItem("token");
        try {
            const response = await fetch(`${API_BASE_URL}categories/${categoryId}`, {
                method: "DELETE",
                headers: { "Authorization": `Bearer ${token}` }
            });

            if (!response.ok) {
                throw new Error("Failed to delete category");
            }

            fetchCategories();
        } catch (error) {
            console.error("Delete category error:", error);
        }
    }

    async function fetchPostsByCategory(categoryId) {
        const token = sessionStorage.getItem("token");
        try {
            const response = await fetch(`${API_BASE_URL}categories/${categoryId}`, {
                method: "GET",
                headers: { "Authorization": `Bearer ${token}` }
            });

            if (!response.ok) {
                throw new Error("Failed to fetch posts by category");
            }

            const result = await response.json();
            const posts = result.data; // Access the data property
            console.log("Fetched posts by category:", posts); // Log the fetched posts
            displayPosts(posts);
        } catch (error) {
            console.error("Fetch posts by category error:", error);
        }
    }

    function searchPosts() {
        const query = document.getElementById("search-bar").value;
        fetchPosts(query);
        console.log("Searching")
    }

    // Wrap the searchPosts function with debounce
    const debouncedSearchPosts = debounce(searchPosts, 1000);
    window.debouncedSearchPosts= debouncedSearchPosts

    function filterByCategory() {
        const categoryId = document.getElementById("category-dropdown").value;
        if (categoryId) {
            fetchPostsByCategory(categoryId);
        } else {
            fetchPosts();
        }
    }

    window.fetchPosts = fetchPosts;
    window.fetchComments = fetchComments;
    window.createPost = createPost;
    window.editPost = editPost;
    window.deletePost = deletePost;
    window.fetchCategories = fetchCategories;
    window.createCategory = createCategory;
    window.editCategory = editCategory;
    window.deleteCategory = deleteCategory;
    window.fetchPostsByCategory = fetchPostsByCategory;
    window.searchPosts = searchPosts;
    window.filterByCategory = filterByCategory;
});