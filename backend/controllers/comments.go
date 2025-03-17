package controllers

import (
	"database/sql"
	"encoding/json"
	"log"
	"net/http"
	"real-time-forum/backend/database/models"
	"real-time-forum/backend/database/queries"
	"real-time-forum/backend/middleware"
	"real-time-forum/backend/utils"
	"strconv"
	"strings"
)

type CommentRequest struct {
	Content         string `json:"content"`
	ParentCommentID *int   `json:"parent_comment_id"`
}

func createComment(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodPost {
		log.Printf("createComment: Method not allowed: %s", r.Method)
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var request CommentRequest
	err := json.NewDecoder(r.Body).Decode(&request)
	if err != nil {
		log.Printf("createComment: Invalid request format: %v", err)
		http.Error(w, "Invalid request format", http.StatusBadRequest)
		return
	}

	if utils.HasEmptyFields(request) {
		log.Printf("createComment: Missing required fields: %v", request)
		http.Error(w, "Missing required fields", http.StatusBadRequest)
		return
	}

	UserID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		log.Printf("createComment: Failed to get user ID: %v", err)
		http.Error(w, "Failed to get user ID: "+err.Error(), http.StatusUnauthorized)
		return
	}

	comment := models.Comment{
		Content:         &request.Content,
		PostID:          &postID,
		UserID:          &UserID,
		ParentCommentID: request.ParentCommentID,
	}

	err = queries.CreateComment(db, comment)
	if err != nil {
		log.Printf("createComment: Failed to create comment: %v", err)
		http.Error(w, "Failed to create comment: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Comment created successfully",
	})
}

func getPostComments(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int, queryParameters models.UrlParameters) {
	if r.Method != http.MethodGet {
		log.Printf("getPostComments: Method not allowed: %s", r.Method)
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	comments, err := queries.GetFirstLevelComments(db, postID, queryParameters)
	if err != nil {
		log.Printf("getPostComments: Failed to get first level comments: %v", err)
		http.Error(w, "Failed to get first level comments: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(comments)
}

func CommentsHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		path := strings.TrimPrefix(r.URL.Path, "/comments/")
		parts := strings.Split(path, "/")

		if len(parts) == 0 || parts[0] == "" {
			log.Printf("CommentsHandler: Invalid URL format: No ID in url")
			http.Error(w, "Invalid URL format: No ID in url", http.StatusBadRequest)
			return
		}

		commentID, err := strconv.Atoi(parts[0])
		if err != nil {
			log.Printf("CommentsHandler: Invalid comment ID: %v", err)
			http.Error(w, "Invalid comment ID", http.StatusBadRequest)
			return
		}

		if len(parts) == 1 {
			switch r.Method {

			case http.MethodPut:
				updateComment(w, r, db, commentID)

			case http.MethodDelete:
				deleteComment(w, r, db, commentID)

			default:
				log.Printf("CommentsHandler: Method not allowed: %s", r.Method)
				http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
			}
		} else if len(parts) == 2 {
			action := parts[1]

			switch action {
			case "replies":

				page, err := strconv.Atoi(r.URL.Query().Get("page"))
				if err != nil || page < 1 {
					page = 1
				}

				limit, err := strconv.Atoi(r.URL.Query().Get("limit"))
				if err != nil || limit < 1 {
					limit = 10
				}

				parameters := models.UrlParameters{
					Page:  page,
					Limit: limit,
				}

				getCommentReplies(w, r, db, commentID, parameters)
			case "like":
				switch r.Method {
				case http.MethodPost:
					likeComment(w, r, db, commentID)
				case http.MethodDelete:
					deleteCommentLike(w, r, db, commentID)
				default:
					log.Printf("CommentsHandler: Method not allowed: %s", r.Method)
					http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
				}

			case "dislike":
				dislikeComment(w, r, db, commentID)

			default:
				log.Printf("CommentsHandler: Invalid URL format: No valid action")
				http.Error(w, "Invalid URL format: No valid action", http.StatusBadRequest)
			}
		} else {
			log.Printf("CommentsHandler: Invalid URL format: invalid url route")
			http.Error(w, "Invalid URL format: invalid url route", http.StatusBadRequest)
		}

	}
}

func updateComment(w http.ResponseWriter, r *http.Request, db *sql.DB, commentID int) {
	if r.Method != http.MethodPut {
		log.Printf("updateComment: Method not allowed: %s", r.Method)
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var request CommentRequest
	err := json.NewDecoder(r.Body).Decode(&request)
	if err != nil {
		log.Printf("updateComment: Invalid request format: %v", err)
		http.Error(w, "Invalid request format", http.StatusBadRequest)
		return
	}

	if utils.HasEmptyFields(request) {
		log.Printf("updateComment: Missing required fields: %v", request)
		http.Error(w, "Missing required fields", http.StatusBadRequest)
		return
	}

	err = queries.UpdateComment(db, commentID, request.Content)
	if err != nil {
		log.Printf("updateComment: Failed to update comment: %v", err)
		http.Error(w, "Failed to update comment: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Comment updated successfully",
	})
}

func deleteComment(w http.ResponseWriter, r *http.Request, db *sql.DB, commentID int) {
	if r.Method != http.MethodDelete {
		log.Printf("deleteComment: Method not allowed: %s", r.Method)
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	err := queries.DeleteComment(db, commentID)
	if err != nil {
		log.Printf("deleteComment: Failed to delete comment: %v", err)
		http.Error(w, "Failed to delete comment: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Comment deleted successfully",
	})
}

func getCommentReplies(w http.ResponseWriter, r *http.Request, db *sql.DB, commentID int, queryParameters models.UrlParameters) {
	if r.Method != http.MethodGet {
		log.Printf("getCommentReplies: Method not allowed: %s", r.Method)
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	replies, err := queries.GetCommentReplies(db, commentID, queryParameters)
	if err != nil {
		log.Printf("getCommentReplies: Failed to get comment replies: %v", err)
		http.Error(w, "Failed to get comment replies: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(replies)
}

func likeComment(w http.ResponseWriter, r *http.Request, db *sql.DB, commentID int) {
	if r.Method != http.MethodPost {
		log.Printf("likeComment: Method not allowed: %s", r.Method)
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	UserID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		log.Printf("likeComment: Failed to get user ID from cookie: %v", err)
		http.Error(w, "Failed to get user ID from cookie: "+err.Error(), http.StatusInternalServerError)
		return
	}

	err = queries.LikeComment(db, commentID, UserID)
	if err != nil {
		log.Printf("likeComment: Failed to like comment: %v", err)
		http.Error(w, "Failed to like comment: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Liked Comment",
	})
}

func dislikeComment(w http.ResponseWriter, r *http.Request, db *sql.DB, commentID int) {
	if r.Method != http.MethodPost {
		log.Printf("dislikeComment: Method not allowed: %s", r.Method)
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	UserID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		log.Printf("dislikeComment: Failed to get user ID from cookie: %v", err)
		http.Error(w, "Failed to get user ID from cookie: "+err.Error(), http.StatusInternalServerError)
		return
	}

	err = queries.DislikeComment(db, commentID, UserID)
	if err != nil {
		log.Printf("dislikeComment: Failed to dislike comment: %v", err)
		http.Error(w, "Failed to dislike comment: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Disliked Comment",
	})
}

func deleteCommentLike(w http.ResponseWriter, r *http.Request, db *sql.DB, commentID int) {
	if r.Method != http.MethodDelete {
		log.Printf("deleteCommentLike: Method not allowed: %s", r.Method)
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	UserID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		log.Printf("deleteCommentLike: Failed to get user ID from cookie: %v", err)
		http.Error(w, "Failed to get user ID from cookie: "+err.Error(), http.StatusInternalServerError)
		return
	}

	err = queries.DeleteCommentLike(db, commentID, UserID)
	if err != nil {
		log.Printf("deleteCommentLike: Failed to delete comment like/dislike: %v", err)
		http.Error(w, "Failed to delete comment like/dislike: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Comment Like/Dislike deleted",
	})
}
