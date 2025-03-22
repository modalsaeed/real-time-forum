package controllers

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"time"

	"real-time-forum/backend/database/models"
	"real-time-forum/backend/database/queries"
	"real-time-forum/backend/middleware"
	"real-time-forum/backend/utils"
)

type RegisterRequest struct {
	Username  string `json:"username"`
	Birthdate string `json:"birthdate"`
	Gender    string `json:"gender"`
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	Password  string `json:"password"`
	Email     string `json:"email"`
}

type LoginRequest struct {
	Identifier string `json:"identifier"`
	Password   string `json:"password"`
}

func RegisterUser(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if r.Method != http.MethodPost {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	var request RegisterRequest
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

	passwordHash, err := utils.HashPassword(request.Password)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, err.Error())
		return
	}

	user := models.User{
		Username:     request.Username,
		FirstName:    request.FirstName,
		LastName:     request.LastName,
		Gender:       request.Gender,
		Birthdate:    birthdate,
		PasswordHash: string(passwordHash),
		Email:        request.Email,
	}

	if err := utils.CheckFieldUniqueness(db, "users", "username", user.Username); err != nil {
		utils.RespondWithError(w, http.StatusBadRequest, err.Error())
		return
	}

	if err := utils.CheckFieldUniqueness(db, "users", "email", user.Email); err != nil {
		utils.RespondWithError(w, http.StatusBadRequest, err.Error())
		return
	}

	err = queries.CreateUser(db, user)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to create user: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusCreated, map[string]interface{}{
		"message": "User registered successfully",
	})
}

func LoginUser(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if r.Method != http.MethodPost {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Invalid http method")
		return
	}

	var request LoginRequest
	err := json.NewDecoder(r.Body).Decode(&request)
	if err != nil {
		utils.RespondWithError(w, http.StatusBadRequest, "Invalid request format: "+err.Error())
		return
	}

	user, err := queries.GetUserByIdentifier(db, request.Identifier)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to find user: "+err.Error())
		return
	}

	if user == nil {
		utils.RespondWithError(w, http.StatusUnauthorized, "Invalid Username or Email")
		return
	}

	if !utils.VerifyHash(user.PasswordHash, request.Password) {
		utils.RespondWithError(w, http.StatusUnauthorized, "Invalid Password")
		return
	}

	websocketID := ""
	session, err := queries.CreateSession(db, user.ID, websocketID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to create session: "+err.Error())
		return
	}

	middleware.SetSessionCookie(w, session.ID)

	utils.RespondWithSuccess(w, http.StatusOK, map[string]interface{}{
		"message": "Logged in Successfully",
		"token":   session.ID,
	})
}

func LogoutUser(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if r.Method != http.MethodPost {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Invalid http method")
		return
	}

	sessionID, err := middleware.GetSessionIDFromCookie(r)
	if err != nil {
		utils.RespondWithError(w, http.StatusUnauthorized, "Invalid session: "+err.Error())
		return
	}

	userID, err := middleware.GetUserIDFromCookie(db, r)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get user ID from cookie: "+err.Error())
		return
	}

	utils.UnregisterClientByUserID(userID)

	err = queries.DeleteSession(db, sessionID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to log out: "+err.Error())
		return
	}

	middleware.ClearSessionCookie(w)

	utils.RespondWithSuccess(w, http.StatusOK, map[string]interface{}{
		"message": "Logged out Successfully",
	})
}

func GetCurrentSessionData(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if r.Method != http.MethodGet {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Invalid http method")
		return
	}

	sessionID, err := middleware.GetSessionIDFromCookie(r)
	if err != nil {
		utils.RespondWithError(w, http.StatusUnauthorized, "Invalid session: "+err.Error())
		return
	}

	session, err := queries.ValidateSession(db, sessionID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get session: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, map[string]interface{}{
		"session": session,
	})
}
