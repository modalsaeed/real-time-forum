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

type CommentRequest struct {
	Content         string `json:"content"`
	ParentCommentID *int   `json:"parent_comment_id"`
}

func createComment(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int) {
	if r.Method != http.MethodPost {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var request CommentRequest
	err := json.NewDecoder(r.Body).Decode(&request)
	if err != nil {
		utils.RespondWithError(w, http.StatusBadRequest, "Invalid request format: "+err.Error())
		return
	}

	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		utils.RespondWithError(w, http.StatusUnauthorized, "Failed to get user ID: "+err.Error())
		return
	}

	comment := models.Comment{
		Content:         &request.Content,
		PostID:          &postID,
		UserID:          &userID,
		ParentCommentID: request.ParentCommentID,
	}

	err = queries.CreateComment(db, comment)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to create comment: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusCreated, map[string]interface{}{
		"message": "Comment created successfully",
	})
}

func getPostComments(w http.ResponseWriter, r *http.Request, db *sql.DB, postID int, parameters models.UrlParameters) {
	if r.Method != http.MethodGet {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	comments, err := queries.GetFirstLevelComments(db, postID, parameters)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get first level comments: "+err.Error())
		return
	}

	// Add user like status if user is logged in
	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err == nil { // Only if user is logged in
		for i, comment := range comments {
			// For main comments
			userLikeStatus, err := queries.GetCommentLikeStatus(db, *comment.ID, userID)
			if err == nil {
				comments[i].UserLikeStatus = userLikeStatus
			}

			// For replies
			for j, reply := range comment.Replies {
				if reply.ID != nil {
					replyLikeStatus, err := queries.GetCommentLikeStatus(db, *reply.ID, userID)
					if err == nil {
						comments[i].Replies[j].UserLikeStatus = replyLikeStatus
					}
				}
			}
		}
	}

	totalComments, err := queries.GetCommentsCount(db, postID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get comment count: "+err.Error())
		return
	}

	totalPages := (totalComments + parameters.Limit - 1) / parameters.Limit

	response := map[string]interface{}{
		"comments": comments,
		"pagination": map[string]interface{}{
			"current_page":   parameters.Page,
			"total_pages":    totalPages,
			"total_items":    totalComments,
			"items_per_page": parameters.Limit,
			"reply_limit":    parameters.ReplyLimit,
		},
	}

	utils.RespondWithSuccess(w, http.StatusOK, response)
}

func CommentsHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		path := strings.TrimPrefix(r.URL.Path, "/comments/")
		parts := strings.Split(path, "/")

		if len(parts) == 0 || parts[0] == "" {
			utils.RespondWithError(w, http.StatusBadRequest, "Invalid URL format: No ID in url")
			return
		}

		commentID, err := strconv.Atoi(parts[0])
		if err != nil {
			utils.RespondWithError(w, http.StatusBadRequest, "Invalid comment ID"+err.Error())
			return
		}

		if len(parts) == 1 {
			switch r.Method {

			case http.MethodPut:
				updateComment(w, r, db, commentID)

			case http.MethodDelete:
				deleteComment(w, r, db, commentID)

			default:
				utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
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
					utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
				}

			case "dislike":
				dislikeComment(w, r, db, commentID)

			default:
				utils.RespondWithError(w, http.StatusBadRequest, "Invalid URL format: No valid action")
			}
		} else {
			utils.RespondWithError(w, http.StatusBadRequest, "Invalid URL format: invalid url route")
		}
	}
}

func updateComment(w http.ResponseWriter, r *http.Request, db *sql.DB, commentID int) {
	if r.Method != http.MethodPut {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var request CommentRequest
	err := json.NewDecoder(r.Body).Decode(&request)
	if err != nil {
		utils.RespondWithError(w, http.StatusBadRequest, "Invalid request format"+err.Error())
		return
	}

	err = queries.UpdateComment(db, commentID, request.Content)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to update comment: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, map[string]interface{}{
		"message": "Comment updated successfully",
	})
}

func deleteComment(w http.ResponseWriter, r *http.Request, db *sql.DB, commentID int) {
	if r.Method != http.MethodDelete {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	err := queries.DeleteComment(db, commentID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to delete comment: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, map[string]interface{}{
		"message": "Comment deleted successfully",
	})
}

func getCommentReplies(w http.ResponseWriter, r *http.Request, db *sql.DB, commentID int, queryParameters models.UrlParameters) {
	if r.Method != http.MethodGet {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	replies, err := queries.GetCommentReplies(db, commentID, queryParameters)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get comment replies: "+err.Error())
		return
	}

	// Add user like status if user is logged in
	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err == nil { // Only if user is logged in
		for i, reply := range replies {
			userLikeStatus, err := queries.GetCommentLikeStatus(db, *reply.ID, userID)
			if err == nil {
				replies[i].UserLikeStatus = userLikeStatus
			}
		}
	}

	utils.RespondWithSuccess(w, http.StatusOK, replies)
}

func likeComment(w http.ResponseWriter, r *http.Request, db *sql.DB, commentID int) {
	if r.Method != http.MethodPost {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	UserID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get user ID from cookie: "+err.Error())
		return
	}

	err = queries.LikeComment(db, commentID, UserID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to like comment: "+err.Error())
		return
	}

	// Get updated like and dislike counts
	likes, dislikes, err := queries.GetCommentLikesCount(db, commentID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get like/dislike count: "+err.Error())
		return
	}

	// Get user's current like status
	userLikeStatus, err := queries.GetCommentLikeStatus(db, commentID, UserID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get user like status: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, map[string]interface{}{
		"message":        "Liked Comment",
		"likes":          likes,
		"dislikes":       dislikes,
		"userLikeStatus": userLikeStatus,
	})
}

func dislikeComment(w http.ResponseWriter, r *http.Request, db *sql.DB, commentID int) {
	if r.Method != http.MethodPost {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	UserID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get user ID from cookie: "+err.Error())
		return
	}

	err = queries.DislikeComment(db, commentID, UserID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to dislike comment: "+err.Error())
		return
	}

	// Get updated like and dislike counts
	likes, dislikes, err := queries.GetCommentLikesCount(db, commentID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get like/dislike count: "+err.Error())
		return
	}

	// Get user's current like status
	userLikeStatus, err := queries.GetCommentLikeStatus(db, commentID, UserID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get user like status: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, map[string]interface{}{
		"message":        "Disliked Comment",
		"likes":          likes,
		"dislikes":       dislikes,
		"userLikeStatus": userLikeStatus,
	})
}

func deleteCommentLike(w http.ResponseWriter, r *http.Request, db *sql.DB, commentID int) {
	if r.Method != http.MethodDelete {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	UserID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get user ID from cookie: "+err.Error())
		return
	}

	err = queries.DeleteCommentLike(db, commentID, UserID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to delete comment like/dislike: "+err.Error())
		return
	}

	// Get updated like and dislike counts
	likes, dislikes, err := queries.GetCommentLikesCount(db, commentID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get like/dislike count: "+err.Error())
		return
	}

	// Get user's current like status (should be 0 after deletion)
	userLikeStatus, err := queries.GetCommentLikeStatus(db, commentID, UserID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get user like status: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, map[string]interface{}{
		"message":        "Comment Like/Dislike deleted",
		"likes":          likes,
		"dislikes":       dislikes,
		"userLikeStatus": userLikeStatus,
	})
}
