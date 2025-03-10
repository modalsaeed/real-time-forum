package controllers

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"real-time-forum/backend/database/models"
	"real-time-forum/backend/database/queries"
	"real-time-forum/backend/middleware"
	"real-time-forum/backend/utils"
	"strconv"
	"strings"
)

type PostRequest struct {
	Title      string `json:"title"`
	Content    string `json:"content"`
	Categories []int  `json:"categories"`
}

func PostsHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case http.MethodPost:
			authHandler := middleware.AuthMiddleware(db, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				createPost(w, r, db)
			}))
			authHandler.ServeHTTP(w, r)
		case http.MethodGet:
			getPosts(w, r, db)
		default:
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		}
	}
}

func PostHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		parts := strings.Split(strings.TrimPrefix(r.URL.Path, "/posts/"), "/")
		if len(parts) > 1 || parts[0] == "" {
			http.NotFound(w, r)
			return
		}

		postID, err := strconv.Atoi(parts[0])
		if err != nil {
			http.Error(w, "Invalid post ID", http.StatusBadRequest)
			return
		}

		switch r.Method {
		case http.MethodGet:
			getPost(w, r, db, postID)
		case http.MethodPut:
			updatePost(w, r, db, postID)
		case http.MethodDelete:
			deletePost(w, r, db, postID)
		default:
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		}
	}
}

func LikePostHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		path := strings.TrimPrefix(r.URL.Path, "/posts/")
		parts := strings.Split(path, "/")

		if len(parts) < 2 || parts[1] != "like" {
			http.Error(w, "Invalid URL format", http.StatusBadRequest)
			return
		}

		postID, err := strconv.Atoi(parts[0])
		if err != nil {
			http.Error(w, "Invalid post ID", http.StatusBadRequest)
			return
		}

		switch r.Method {
		case http.MethodPost:
			likePost(w, r, db, postID)
		case http.MethodDelete:
			deleteLike(w, r, db, postID)
		default:
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		}
	}
}

func createPost(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var request PostRequest
	err := json.NewDecoder(r.Body).Decode(&request)
	if err != nil {
		http.Error(w, "Invalid request format", http.StatusBadRequest)
		return
	}

	if utils.HasEmptyFields(request) {
		http.Error(w, "Missing required fields", http.StatusBadRequest)
		return
	}

	UserID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		http.Error(w, "Failed to get user ID: "+err.Error(), http.StatusUnauthorized)
		return
	}

	post := models.Post{
		Title:      request.Title,
		Content:    request.Content,
		UserID:     UserID,
		Categories: request.Categories,
	}

	err = queries.CreatePost(db, post)
	if err != nil {
		http.Error(w, "Failed to create post: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Post created successfully",
	})
}

func getPosts(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	posts, err := queries.GetAllPosts(db)
	if err != nil {
		http.Error(w, "Failed to get posts: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(posts)
}

func getPost(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	post, err := queries.GetPost(db, postID)
	if err != nil {
		http.Error(w, "Failed to get post: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(post)
}

func updatePost(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodPut {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var post models.Post
	err := json.NewDecoder(r.Body).Decode(&post)
	if err != nil {
		http.Error(w, "Invalid request format", http.StatusBadRequest)
		return
	}

	err = queries.UpdatePost(db, postID, post)
	if err != nil {
		http.Error(w, "Failed to update post: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Post updated successfully",
	})
}

func deletePost(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodDelete {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	err := queries.DeletePost(db, postID)
	if err != nil {
		http.Error(w, "Failed to Delete post: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Post deleted successfully",
	})
}

func likePost(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		http.Error(w, "Failed to get user ID: "+err.Error(), http.StatusUnauthorized)
		return
	}

	err = queries.LikePost(db, postID, userID)
	if err != nil {
		http.Error(w, "Failed to like post: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Liked post",
	})
}

func DislikePost(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	path := strings.TrimPrefix(r.URL.Path, "/posts/")
	parts := strings.Split(path, "/")

	if len(parts) < 2 || parts[1] != "like" {
		http.Error(w, "Invalid URL format", http.StatusBadRequest)
		return
	}

	postID, err := strconv.Atoi(parts[0])
	if err != nil {
		http.Error(w, "Invalid post ID", http.StatusBadRequest)
		return
	}

	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		http.Error(w, "Failed to get user ID: "+err.Error(), http.StatusUnauthorized)
		return
	}

	err = queries.DislikePost(db, postID, userID)
	if err != nil {
		http.Error(w, "Failed to dislike post: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Disliked post",
	})
}

func deleteLike(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodDelete {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		http.Error(w, "Failed to get user ID: "+err.Error(), http.StatusUnauthorized)
		return
	}

	err = queries.DeletePostLike(db, postID, userID)
	if err != nil {
		http.Error(w, "Failed to delete like/dislike: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Like/Dislike deleted",
	})
}
