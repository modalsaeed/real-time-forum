package middleware

import (
	"context"
	"database/sql"
	"net/http"
	"real-time-forum/backend/database/queries"
	"time"
)

func AuthMiddleware(db *sql.DB, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {

		sessionID, err := GetSessionIDFromCookie(r)
		if err != nil {
			http.Error(w, "Missing session ID: "+err.Error(), http.StatusUnauthorized)
			return
		}

		session, err := queries.ValidateSession(db, sessionID)
		if err != nil {
			http.Error(w, "Invalid session: "+err.Error(), http.StatusUnauthorized)
			return
		}

		if time.Now().After(session.ExpiresAt) {
			queries.DeleteSession(db, sessionID)
			http.Error(w, "Session expired", http.StatusUnauthorized)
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
