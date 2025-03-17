package controllers

import (
	"database/sql"
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"strings"

	"real-time-forum/backend/database/models"
	"real-time-forum/backend/database/queries"
	"real-time-forum/backend/middleware"
	"real-time-forum/backend/utils"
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

			page, err := strconv.Atoi(r.URL.Query().Get("page"))
			if err != nil || page < 1 {
				page = 1
			}

			limit, err := strconv.Atoi(r.URL.Query().Get("limit"))
			if err != nil || limit < 1 {
				limit = 10
			}

			sort := r.URL.Query().Get("sort")
			if sort != "top" {
				sort = "latest"
			}

			var categoryIDs []int
			filter := r.URL.Query().Get("filter")
			if filter != "" {
				filterValues := strings.Split(filter, ",")
				for _, value := range filterValues {
					value = strings.TrimSpace(value)
					id, err := strconv.Atoi(value)
					if err != nil {
						log.Printf("PostsHandler: Invalid filter value: %v", err)
						http.Error(w, "Invalid filter value: "+err.Error(), http.StatusBadRequest)
						return
					}
					categoryIDs = append(categoryIDs, id)
				}
			}

			search := r.URL.Query().Get("search")

			parameters := models.UrlParameters{
				Page:   page,
				Limit:  limit,
				Sort:   sort,
				Filter: categoryIDs,
				Search: search,
			}

			getPosts(w, r, db, parameters)
		default:
			log.Printf("PostsHandler: Method not allowed")
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		}
	}
}

func PostHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		path := strings.TrimPrefix(r.URL.Path, "/posts/")
		parts := strings.Split(path, "/")

		if len(parts) == 0 || parts[0] == "" {
			log.Printf("PostHandler: Invalid URL format: No ID in url")
			http.Error(w, "Invalid URL format: No ID in url", http.StatusBadRequest)
			return
		}

		postID, err := strconv.Atoi(parts[0])
		if err != nil {
			log.Printf("PostHandler: Invalid post ID: %v", err)
			http.Error(w, "Invalid post ID", http.StatusBadRequest)
			return
		}

		if len(parts) == 1 {
			switch r.Method {

			case http.MethodGet:
				getPost(w, r, db, postID)

			case http.MethodPut:
				updatePost(w, r, db, postID)

			case http.MethodDelete:
				deletePost(w, r, db, postID)

			default:
				log.Printf("PostHandler: Method not allowed")
				http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)

			}

		} else if len(parts) == 2 {
			action := parts[1]

			switch action {
			case "like":
				switch r.Method {

				case http.MethodPost:
					likePost(w, r, db, postID)

				case http.MethodDelete:
					deletePostLike(w, r, db, postID)

				default:
					log.Printf("PostHandler: Method not allowed")
					http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)

				}
			case "dislike":
				dislikePost(w, r, db, postID)

			case "comments":
				switch r.Method {

				case http.MethodPost:
					createComment(w, r, db, postID)

				case http.MethodGet:

					page, err := strconv.Atoi(r.URL.Query().Get("page"))
					if err != nil || page < 1 {
						page = 1
					}

					limit, err := strconv.Atoi(r.URL.Query().Get("limit"))
					if err != nil || limit < 1 {
						limit = 10
					}

					replyLimit, err := strconv.Atoi(r.URL.Query().Get("replyLimit"))
					if err != nil || replyLimit < 1 {
						replyLimit = 2
					}

					parameters := models.UrlParameters{
						Page:       page,
						Limit:      limit,
						ReplyLimit: replyLimit,
					}

					getPostComments(w, r, db, postID, parameters)

				}

			default:
				log.Printf("PostHandler: Invalid URL format: No valid action")
				http.Error(w, "Invalid URL format: No valid action", http.StatusBadRequest)
			}
		} else {
			log.Printf("PostHandler: Invalid URL format: invalid url route")
			http.Error(w, "Invalid URL format: invalid url route", http.StatusBadRequest)
		}
	}
}

func createPost(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if r.Method != http.MethodPost {
		log.Printf("createPost: Method not allowed")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var request PostRequest
	err := json.NewDecoder(r.Body).Decode(&request)
	if err != nil {
		log.Printf("createPost: Invalid request format: %v", err)
		http.Error(w, "Invalid request format", http.StatusBadRequest)
		return
	}

	if utils.HasEmptyFields(request) {
		log.Printf("createPost: Missing required fields")
		http.Error(w, "Missing required fields", http.StatusBadRequest)
		return
	}

	UserID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		log.Printf("createPost: Failed to get user ID: %v", err)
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
		log.Printf("createPost: Failed to create post: %v", err)
		http.Error(w, "Failed to create post: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Post created successfully",
	})
}

func getPosts(w http.ResponseWriter, r *http.Request, db *sql.DB, parameters models.UrlParameters) {
	if r.Method != http.MethodGet {
		log.Printf("getPosts: Method not allowed")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	posts, err := queries.GetAllPosts(db, parameters)
	if err != nil {
		log.Printf("getPosts: Failed to get posts: %v", err)
		http.Error(w, "Failed to get posts: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(posts)
}

func getPost(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodGet {
		log.Printf("getPost: Method not allowed")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	post, err := queries.GetPost(db, postID)
	if err != nil {
		log.Printf("getPost: Failed to get post: %v", err)
		http.Error(w, "Failed to get post: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(post)
}

func updatePost(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodPut {
		log.Printf("updatePost: Method not allowed")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var post models.Post
	err := json.NewDecoder(r.Body).Decode(&post)
	if err != nil {
		log.Printf("updatePost: Invalid request format: %v", err)
		http.Error(w, "Invalid request format", http.StatusBadRequest)
		return
	}

	err = queries.UpdatePost(db, postID, post)
	if err != nil {
		log.Printf("updatePost: Failed to update post: %v", err)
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
		log.Printf("deletePost: Method not allowed")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	err := queries.DeletePost(db, postID)
	if err != nil {
		log.Printf("deletePost: Failed to delete post: %v", err)
		http.Error(w, "Failed to delete post: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Post deleted successfully",
	})
}

func likePost(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodPost {
		log.Printf("likePost: Method not allowed")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		log.Printf("likePost: Failed to get user ID: %v", err)
		http.Error(w, "Failed to get user ID: "+err.Error(), http.StatusUnauthorized)
		return
	}

	err = queries.LikePost(db, postID, userID)
	if err != nil {
		log.Printf("likePost: Failed to like post: %v", err)
		http.Error(w, "Failed to like post: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Liked post",
	})
}

func dislikePost(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodPost {
		log.Printf("dislikePost: Method not allowed")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		log.Printf("dislikePost: Failed to get user ID: %v", err)
		http.Error(w, "Failed to get user ID: "+err.Error(), http.StatusUnauthorized)
		return
	}

	err = queries.DislikePost(db, postID, userID)
	if err != nil {
		log.Printf("dislikePost: Failed to dislike post: %v", err)
		http.Error(w, "Failed to dislike post: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Disliked post",
	})
}

func deletePostLike(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodDelete {
		log.Printf("deletePostLike: Method not allowed")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		log.Printf("deletePostLike: Failed to get user ID: %v", err)
		http.Error(w, "Failed to get user ID: "+err.Error(), http.StatusUnauthorized)
		return
	}

	err = queries.DeletePostLike(db, postID, userID)
	if err != nil {
		log.Printf("deletePostLike: Failed to delete like/dislike: %v", err)
		http.Error(w, "Failed to delete like/dislike: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Like/Dislike deleted",
	})
}
