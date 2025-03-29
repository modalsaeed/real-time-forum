package routes

import (
	"database/sql"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"real-time-forum/backend/controllers"
	"real-time-forum/backend/middleware"
	"real-time-forum/backend/utils"
)

func SetupRoutes(db *sql.DB) *http.ServeMux {
	mux := http.NewServeMux()
	apiMux := http.NewServeMux()

	apiMux.HandleFunc("/auth/register", middleware.ValidationMiddleware(middleware.UserRegistrationValidator())(
		func(w http.ResponseWriter, r *http.Request) {
			controllers.RegisterUser(w, r, db)
		},
	))

	apiMux.HandleFunc("/auth/login", middleware.ValidationMiddleware(middleware.LoginValidator())(
		func(w http.ResponseWriter, r *http.Request) {
			controllers.LoginUser(w, r, db)
		},
	))

	apiMux.Handle("/auth/logout", middleware.AuthMiddleware(db, http.HandlerFunc(
		func(w http.ResponseWriter, r *http.Request) {
			controllers.LogoutUser(w, r, db)
		},
	)))

	apiMux.Handle("/categories", middleware.AuthMiddleware(db,
		middleware.ValidationMiddleware(middleware.CategoryValidator())(http.HandlerFunc(
			func(w http.ResponseWriter, r *http.Request) {
				controllers.CategoriesHandler(db)(w, r)
			},
		)),
	))

	apiMux.Handle("/categories/", middleware.AuthMiddleware(db,
		middleware.ValidationMiddleware(middleware.CategoryValidator())(http.HandlerFunc(
			func(w http.ResponseWriter, r *http.Request) {
				controllers.CategoryHandler(db)(w, r)
			},
		)),
	))

	apiMux.Handle("/posts", middleware.AuthMiddleware(db,
		middleware.ValidationMiddleware(middleware.PostValidator())(http.HandlerFunc(
			func(w http.ResponseWriter, r *http.Request) {
				controllers.PostsHandler(db)(w, r)
			},
		)),
	))

	apiMux.Handle("/posts/", http.HandlerFunc(
		func(w http.ResponseWriter, r *http.Request) {
			path := r.URL.Path
			parts := strings.Split(strings.TrimPrefix(path, "/posts/"), "/")

			// Apply authentication middleware in all cases
			handler := middleware.AuthMiddleware(db, http.HandlerFunc(
				func(w http.ResponseWriter, r *http.Request) {
					controllers.PostHandler(db)(w, r)
				}))

			// If it's a comment-related request, use CommentValidator
			if len(parts) >= 2 && parts[1] == "comments" {
				handler = middleware.AuthMiddleware(db,
					middleware.ValidationMiddleware(middleware.CommentValidator())(http.HandlerFunc(
						func(w http.ResponseWriter, r *http.Request) {
							controllers.PostHandler(db)(w, r)
						},
					)))
			} else {
				// Otherwise use PostValidator for post operations
				handler = middleware.AuthMiddleware(db, http.HandlerFunc(
					func(w http.ResponseWriter, r *http.Request) {
						controllers.PostHandler(db)(w, r)
					},
				))
			}

			handler.ServeHTTP(w, r)
		},
	))

	apiMux.Handle("/comments/", http.HandlerFunc(
		func(w http.ResponseWriter, r *http.Request) {
			path := r.URL.Path
			parts := strings.Split(strings.TrimPrefix(path, "/comments/"), "/")

			var handler http.Handler

			// Check if it's a like/dislike request
			if len(parts) >= 2 && (parts[1] == "like" || parts[1] == "dislike") {
				// For like/dislike operations, only use auth middleware without validation
				handler = middleware.AuthMiddleware(db, http.HandlerFunc(
					func(w http.ResponseWriter, r *http.Request) {
						controllers.CommentsHandler(db)(w, r)
					},
				))
			} else {
				// For comment creation/editing, use both auth and validation middleware
				handler = middleware.AuthMiddleware(db,
					middleware.ValidationMiddleware(middleware.CommentValidator())(http.HandlerFunc(
						func(w http.ResponseWriter, r *http.Request) {
							controllers.CommentsHandler(db)(w, r)
						},
					)))
			}

			handler.ServeHTTP(w, r)
		},
	))

	apiMux.Handle("/chat", middleware.AuthMiddleware(db,
		middleware.ValidationMiddleware(middleware.MessageValidator())(http.HandlerFunc(
			func(w http.ResponseWriter, r *http.Request) {
				controllers.WebSocketHandler(w, r, db)
			},
		)),
	))

	apiMux.Handle("/users/", middleware.AuthMiddleware(db,
		middleware.ValidationMiddleware(middleware.UpdateUserValidator())(http.HandlerFunc(
			func(w http.ResponseWriter, r *http.Request) {
				controllers.UserHandler(db)(w, r)
			},
		)),
	))

	apiMux.Handle("/users/me", middleware.AuthMiddleware(db, http.HandlerFunc(
		func(w http.ResponseWriter, r *http.Request) {
			controllers.MeHandler(w, r, db)
		}),
	))

	apiMux.Handle("/messages", middleware.AuthMiddleware(db, http.HandlerFunc(
		func(w http.ResponseWriter, r *http.Request) {
			controllers.GetMessageHistory(w, r, db)
		}),
	))

	apiMux.Handle("/messages/read", middleware.AuthMiddleware(db, http.HandlerFunc(
		func(w http.ResponseWriter, r *http.Request) {
			controllers.MarkMessagesAsRead(w, r, db)
		}),
	))

	apiMux.Handle("/session", middleware.AuthMiddleware(db, http.HandlerFunc(
		func(w http.ResponseWriter, r *http.Request) {
			controllers.GetCurrentSessionData(w, r, db)
		}),
	))

	apiMux.Handle("/", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		utils.RespondWithError(w, http.StatusNotFound, "API endpoint not found")
	}))

	mux.Handle("/api/", http.StripPrefix("/api", apiMux))

	mux.Handle("/", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		serveMultipleDirectories(w, r, []string{"./frontend", "./static"})
	}))

	return mux
}

func serveMultipleDirectories(w http.ResponseWriter, r *http.Request, dirs []string) {
	// Special case for API routes - those are handled by their own handlers
	if strings.HasPrefix(r.URL.Path, "/api/") {
		http.NotFound(w, r)
		return
	}

	// First try to serve the exact file if it exists
	for _, dir := range dirs {
		filePath := filepath.Join(dir, r.URL.Path)
		fileInfo, err := os.Stat(filePath)
		if err == nil {
			// If it's a directory, look for index.html within it
			if fileInfo.IsDir() {
				indexPath := filepath.Join(filePath, "index.html")
				if _, err := os.Stat(indexPath); err == nil {
					http.ServeFile(w, r, indexPath)
					return
				}
			} else {
				// It's a file, serve it directly
				http.ServeFile(w, r, filePath)
				return
			}
		}
	}

	// If we get here, no static file was found
	// For SPA, we send the index.html for client-side routing
	for _, dir := range dirs {
		indexPath := filepath.Join(dir, "index.html")
		if _, err := os.Stat(indexPath); err == nil {
			http.ServeFile(w, r, indexPath)
			return
		}
	}

	// If no index.html was found in any directory, return 404
	http.NotFound(w, r)
}
