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
	"time"
)

type RegisterRequest struct {
	Username  string    `json:"username"`
	Birthdate time.Time `json:"birthdate"`
	Gender    string    `json:"gender"`
	FirstName string    `json:"first_name"`
	LastName  string    `json:"last_name"`
	Password  string    `json:"password"`
	Email     string    `json:"email"`
}

type LoginRequest struct {
	Identifier string `json:"identifier"`
	Password   string `json:"password"`
}

func RegisterUser(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if r.Method != http.MethodPost {
		log.Printf("RegisterUser: Invalid http method")
		http.Error(w, "Invalid http method", http.StatusMethodNotAllowed)
		return
	}
	var request RegisterRequest
	err := json.NewDecoder(r.Body).Decode(&request)
	if err != nil {
		log.Printf("RegisterUser: Invalid request format: %v", err)
		http.Error(w, "Invalid request format", http.StatusBadRequest)
		return
	}

	if utils.HasEmptyFields(request) {
		log.Printf("RegisterUser: Missing required fields")
		http.Error(w, "Missing required fields", http.StatusBadRequest)
		return
	}

	passwordHash, err := utils.HashPassword(request.Password)
	if err != nil {
		log.Printf("RegisterUser: Failed to hash password: %v", err)
		http.Error(w, err.Error(), http.StatusInternalServerError)
	}

	user := models.User{
		Username:     request.Username,
		FirstName:    request.FirstName,
		LastName:     request.LastName,
		Gender:       request.Gender,
		Birthdate:    request.Birthdate,
		PasswordHash: string(passwordHash),
		Email:        request.Email,
	}

	err = queries.CreateUser(db, user)
	if err != nil {
		log.Printf("RegisterUser: Failed to create user: %v", err)
		http.Error(w, "Failed to create user: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "User registered successfully",
	})

}

func LoginUser(w http.ResponseWriter, r *http.Request, db *sql.DB) {

	if r.Method != http.MethodPost {
		log.Printf("LoginUser: Invalid http method")
		http.Error(w, "Invalid http method", http.StatusMethodNotAllowed)
		return
	}

	var request LoginRequest
	err := json.NewDecoder(r.Body).Decode(&request)
	if err != nil {
		log.Printf("LoginUser: Invalid request format: %v", err)
		http.Error(w, "Invalid request format", http.StatusBadRequest)
		return
	}

	if utils.HasEmptyFields(request) {
		log.Printf("LoginUser: Missing required fields")
		http.Error(w, "Missing required fields", http.StatusBadRequest)
		return
	}

	user, err := queries.GetUserByIdentifier(db, request.Identifier)

	if err != nil {
		log.Printf("LoginUser: Failed to find user: %v", err)
		http.Error(w, "Failed to find user: "+err.Error(), http.StatusInternalServerError)
		return
	}

	if user == nil {
		log.Printf("LoginUser: Invalid Username or Email")
		http.Error(w, "Invalid Username or Email", http.StatusUnauthorized)
		return
	}

	if !utils.VerifyHash(user.PasswordHash, request.Password) {
		log.Printf("LoginUser: Invalid Password")
		http.Error(w, "Invalid Password", http.StatusUnauthorized)
		return
	}

	websocketID := ""
	session, err := queries.CreateSession(db, user.ID, websocketID)
	if err != nil {
		log.Printf("LoginUser: Failed to create session: %v", err)
		http.Error(w, "Failed to create session: "+err.Error(), http.StatusInternalServerError)
		return
	}

	middleware.SetSessionCookie(w, session.ID)

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Logged in Successfully",
	})
}

func LogoutUser(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if r.Method != http.MethodPost {
		log.Printf("LogoutUser: Invalid http method")
		http.Error(w, "Invalid http method", http.StatusMethodNotAllowed)
		return
	}

	sessionID, err := middleware.GetSessionIDFromCookie(r)
	if err != nil {
		log.Printf("LogoutUser: Invalid session: %v", err)
		http.Error(w, "Invalid session", http.StatusUnauthorized)
		return
	}

	err = queries.DeleteSession(db, sessionID)
	if err != nil {
		log.Printf("LogoutUser: Failed to log out: %v", err)
		http.Error(w, "Failed to log out: "+err.Error(), http.StatusInternalServerError)
		return
	}

	middleware.ClearSessionCookie(w)

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Logged out Successfully",
	})
}
