package routes

import (
	"database/sql"
	"net/http"
	"real-time-forum/backend/controllers"
)

func SetupRoutes(db *sql.DB) *http.ServeMux {

	mux := http.NewServeMux()

	mux.HandleFunc("/auth/register", func(w http.ResponseWriter, r *http.Request) {
		controllers.RegisterUser(w, r, db)
	})

	mux.HandleFunc("/auth/login", func(w http.ResponseWriter, r *http.Request) {
		controllers.LoginUser(w, r, db)
	})

	return mux
}
