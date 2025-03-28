package controllers

import (
	"database/sql"
	"encoding/json"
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
			createPost(w, r, db)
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
						utils.RespondWithError(w, http.StatusBadRequest, "Invalid filter value: "+err.Error())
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
			utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		}
	}
}

func PostHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		path := strings.TrimPrefix(r.URL.Path, "/posts/")
		parts := strings.Split(path, "/")

		if len(parts) == 0 || parts[0] == "" {
			utils.RespondWithError(w, http.StatusBadRequest, "Invalid URL format: No ID in url")
			return
		}

		postID, err := strconv.Atoi(parts[0])
		if err != nil {
			utils.RespondWithError(w, http.StatusBadRequest, "Invalid post ID"+err.Error())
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
				utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")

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
					utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")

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
				utils.RespondWithError(w, http.StatusBadRequest, "Invalid URL format: No valid action")
			}
		} else {
			utils.RespondWithError(w, http.StatusBadRequest, "Invalid URL format: invalid url route")
		}
	}
}

func createPost(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if r.Method != http.MethodPost {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var request PostRequest
	err := json.NewDecoder(r.Body).Decode(&request)
	if err != nil {
		utils.RespondWithError(w, http.StatusBadRequest, "Invalid request format"+err.Error())
		return
	}

	UserID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		utils.RespondWithError(w, http.StatusUnauthorized, "Failed to get user ID: "+err.Error())
		return
	}

	post := models.Post{
		Title:         request.Title,
		Content:       request.Content,
		UserID:        UserID,
		CategoriesIDs: request.Categories,
	}

	err = queries.CreatePost(db, post)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to create post: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusCreated, map[string]interface{}{
		"message": "Post created successfully",
	})
}

func getPosts(w http.ResponseWriter, r *http.Request, db *sql.DB, parameters models.UrlParameters) {
	if r.Method != http.MethodGet {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	posts, err := queries.GetAllPosts(db, parameters)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get posts: "+err.Error())
		return
	}

	// Add user like status to each post if user is logged in
	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err == nil { // Only if user is logged in
		for i, post := range posts {
			userLikeStatus, err := queries.GetPostLikeStatus(db, post.ID, userID)
			if err == nil {
				posts[i].UserLikeStatus = userLikeStatus
			}
		}
	}

	totalPosts, err := queries.GetPostsCount(db, parameters)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get post count: "+err.Error())
		return
	}

	totalPages := (totalPosts + parameters.Limit - 1) / parameters.Limit

	response := map[string]interface{}{
		"posts": posts,
		"pagination": map[string]interface{}{
			"current_page":   parameters.Page,
			"total_pages":    totalPages,
			"total_items":    totalPosts,
			"items_per_page": parameters.Limit,
		},
	}

	utils.RespondWithSuccess(w, http.StatusOK, response)
}

func getPost(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodGet {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	post, err := queries.GetPost(db, postID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get post: "+err.Error())
		return
	}

	// Add user like status if user is logged in
	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err == nil { // Only if user is logged in
		userLikeStatus, err := queries.GetPostLikeStatus(db, postID, userID)
		if err == nil {
			post.UserLikeStatus = userLikeStatus
		}
	}

	utils.RespondWithSuccess(w, http.StatusOK, post)
}

func updatePost(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodPut {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	var post models.Post
	err := json.NewDecoder(r.Body).Decode(&post)
	if err != nil {
		utils.RespondWithError(w, http.StatusBadRequest, "Invalid request format"+err.Error())
		return
	}

	err = queries.UpdatePost(db, postID, post)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to update post: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, map[string]interface{}{
		"message": "Post updated successfully",
	})
}

func deletePost(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodDelete {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	err := queries.DeletePost(db, postID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to delete post: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, map[string]interface{}{
		"message": "Post deleted successfully",
	})
}

func likePost(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodPost {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		utils.RespondWithError(w, http.StatusUnauthorized, "Failed to get user ID: "+err.Error())
		return
	}

	err = queries.LikePost(db, postID, userID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to like post: "+err.Error())
		return
	}

	// Get updated like and dislike counts
	likes, dislikes, err := queries.GetPostLikesCount(db, postID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get like/dislike count: "+err.Error())
		return
	}

	// Get user's current like status
	userLikeStatus, err := queries.GetPostLikeStatus(db, postID, userID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get user like status: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, map[string]interface{}{
		"message":        "Liked post",
		"likes":          likes,
		"dislikes":       dislikes,
		"userLikeStatus": userLikeStatus,
	})
}

func dislikePost(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodPost {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		utils.RespondWithError(w, http.StatusUnauthorized, "Failed to get user ID: "+err.Error())
		return
	}

	err = queries.DislikePost(db, postID, userID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to dislike post: "+err.Error())
		return
	}

	// Get updated like and dislike counts
	likes, dislikes, err := queries.GetPostLikesCount(db, postID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get like/dislike count: "+err.Error())
		return
	}

	// Get user's current like status
	userLikeStatus, err := queries.GetPostLikeStatus(db, postID, userID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get user like status: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, map[string]interface{}{
		"message":        "Disliked post",
		"likes":          likes,
		"dislikes":       dislikes,
		"userLikeStatus": userLikeStatus,
	})
}

func deletePostLike(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodDelete {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		utils.RespondWithError(w, http.StatusUnauthorized, "Failed to get user ID: "+err.Error())
		return
	}

	err = queries.DeletePostLike(db, postID, userID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to delete like/dislike: "+err.Error())
		return
	}

	// Get updated like and dislike counts
	likes, dislikes, err := queries.GetPostLikesCount(db, postID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get like/dislike count: "+err.Error())
		return
	}

	// Get user's current like status (should be 0 after deletion)
	userLikeStatus, err := queries.GetPostLikeStatus(db, postID, userID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get user like status: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, map[string]interface{}{
		"message":        "Like/Dislike deleted",
		"likes":          likes,
		"dislikes":       dislikes,
		"userLikeStatus": userLikeStatus,
	})
}
