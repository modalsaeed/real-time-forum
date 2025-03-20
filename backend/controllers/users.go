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
	"time"
)

type UserRequest struct {
	ID        int    `json:"id"`
	Username  string `json:"username"`
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	Gender    string `json:"gender"`
	Birthdate string `json:"birthdate"`
	Age       int    `json:"age"`
	ImagePath string `json:"image_path"`
	Email     string `json:"email"`
}

func MeHandler(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if r.Method != http.MethodGet {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		utils.RespondWithError(w, http.StatusUnauthorized, "Failed to get user ID: "+err.Error())
		return
	}

	user, err := queries.GetUserByID(db, userID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get user: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, user)
}

func UserHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		path := strings.TrimPrefix(r.URL.Path, "/users/")
		parts := strings.Split(path, "/")

		if len(parts) > 1 || parts[0] == "" {
			utils.RespondWithError(w, http.StatusBadRequest, "Invalid URL format: No ID in url")
			return
		}

		userID, err := strconv.Atoi(parts[0])
		if err != nil {
			utils.RespondWithError(w, http.StatusBadRequest, "Invalid user ID: "+err.Error())
			return
		}

		switch r.Method {
		case http.MethodGet:
			getUser(w, r, db, userID)
		case http.MethodPut:
			updateUser(w, r, db, userID)
		case http.MethodDelete:
			deleteUser(w, r, db, userID)
		default:
			utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		}
	}
}

func getUser(w http.ResponseWriter, r *http.Request, db *sql.DB, userID int) {
	if r.Method != http.MethodGet {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	user, err := queries.GetUserByID(db, userID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get user: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, user)
}

func updateUser(w http.ResponseWriter, r *http.Request, db *sql.DB, userID int) {
	if r.Method != http.MethodPut {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var request UserRequest
	err := json.NewDecoder(r.Body).Decode(&request)
	if err != nil {
		utils.RespondWithError(w, http.StatusBadRequest, "Invalid request format: "+err.Error())
		return
	}

	birthdate, err := time.Parse("2006-01-02", request.Birthdate)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to parse birthdate: "+err.Error())
		return
	}

	user := models.User{
		ID:        request.ID,
		Username:  request.Username,
		FirstName: request.FirstName,
		LastName:  request.LastName,
		Gender:    request.Gender,
		Birthdate: birthdate,
		ImagePath: request.ImagePath,
		Email:     request.Email,
	}

	err = queries.UpdateUser(db, userID, user)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to update user: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, map[string]interface{}{
		"message": "User updated successfully",
	})
}

func deleteUser(w http.ResponseWriter, r *http.Request, db *sql.DB, userID int) {
	if r.Method != http.MethodDelete {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	err := queries.DeleteUser(db, userID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to delete user: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, map[string]interface{}{
		"message": "User deleted successfully",
	})
}
