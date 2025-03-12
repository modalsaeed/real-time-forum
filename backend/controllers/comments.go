package controllers

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"real-time-forum/backend/database/models"
	"real-time-forum/backend/database/queries"
	"real-time-forum/backend/middleware"
	"real-time-forum/backend/utils"
)

type CommentRequest struct {
	Content         string `json:"content"`
	ParentCommentID *int   `json:"parent_comment_id"`
}

func createComment(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var request CommentRequest
	err := json.NewDecoder(r.Body).Decode(&request)
	if err != nil {
		http.Error(w, "Invalid request format", http.StatusBadRequest)
		return
	}

	fmt.Println("Comment Request: ", request)

	if utils.HasEmptyFields(request) {
		http.Error(w, "Missing required fields", http.StatusBadRequest)
		return
	}

	UserID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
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
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	comments, err := queries.GetFirstLevelComments(db, postID, queryParameters)
	if err != nil {
		http.Error(w, "Failed to get first level comments: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(comments)
}
