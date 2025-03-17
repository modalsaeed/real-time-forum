package routes

import (
	"database/sql"
	"net/http"

	"real-time-forum/backend/controllers"
	"real-time-forum/backend/middleware"
)

func SetupRoutes(db *sql.DB) *http.ServeMux {
	mux := http.NewServeMux()

	mux.HandleFunc("/auth/register", func(w http.ResponseWriter, r *http.Request) {
		controllers.RegisterUser(w, r, db)
	})

	mux.HandleFunc("/auth/login", func(w http.ResponseWriter, r *http.Request) {
		controllers.LoginUser(w, r, db)
	})

	mux.Handle("/auth/logout", middleware.AuthMiddleware(db, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		controllers.LogoutUser(w, r, db)
	})))

	mux.Handle("/categories", middleware.AuthMiddleware(db, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		controllers.CategoriesHandler(db)(w, r)
	})))
	mux.Handle("/categories/", middleware.AuthMiddleware(db, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		controllers.CategoryHandler(db)(w, r)
	})))

	mux.Handle("/posts", middleware.AuthMiddleware(db, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		controllers.PostsHandler(db)(w, r)
	})))

	mux.Handle("/posts/", middleware.AuthMiddleware(db, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		controllers.PostHandler(db)(w, r)
	})))

	mux.Handle("/comments/", middleware.AuthMiddleware(db, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		controllers.CommentsHandler(db)(w, r)
	})))

	mux.Handle("/chat", middleware.AuthMiddleware(db, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		controllers.WebSocketHandler(w, r, db)
	})))

	fs := http.FileServer(http.Dir("./frontend"))
	mux.Handle("/", fs)
	return mux
}
