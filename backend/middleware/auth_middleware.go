package middleware

import (
	"context"
	"database/sql"
	"net/http"
	"time"

	"real-time-forum/backend/database/queries"
	"real-time-forum/backend/utils"
)

func AuthMiddleware(db *sql.DB, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		sessionID, err := GetSessionIDFromCookie(r)
		if err != nil {
			utils.RespondWithError(w, http.StatusUnauthorized, "Missing session ID: "+err.Error())
			return
		}

		session, err := queries.ValidateSession(db, sessionID)
		if err != nil {
			utils.RespondWithError(w, http.StatusUnauthorized, "Invalid session: "+err.Error())
			return
		}

		if time.Now().After(session.ExpiresAt) {
			err = queries.DeleteSession(db, sessionID)
			if err != nil {
				utils.RespondWithError(w, http.StatusInternalServerError, "Failed to delete session: "+err.Error())
				return
			}

			http.Error(w, "Session expired", http.StatusUnauthorized)
			utils.RespondWithError(w, http.StatusUnauthorized, "Session expired")
			return
		}

		ctx := r.Context()
		ctx = context.WithValue(ctx, "session", session)

		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func GetSessionIDFromCookie(r *http.Request) (string, error) {
	cookie, err := r.Cookie("session_id")
	if err != nil {
		return "", err
	}
	return cookie.Value, nil
}

func SetSessionCookie(w http.ResponseWriter, sessionID string) {
	http.SetCookie(w, &http.Cookie{
		Name:     "session_id",
		Value:    sessionID,
		HttpOnly: true,
		Secure:   false,
		Path:     "/",
	})
}

func ClearSessionCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     "session_id",
		Value:    "",
		HttpOnly: true,
		Secure:   false,
		Path:     "/",
		MaxAge:   -1,
	})
}

func GetUserIDFromCookie(db *sql.DB, r *http.Request) (int, error) {
	sessionID, err := GetSessionIDFromCookie(r)
	if err != nil {
		return 0, err
	}

	sesssion, err := queries.ValidateSession(db, sessionID)
	if err != nil {
		return 0, err
	}

	return sesssion.UserID, nil
}
