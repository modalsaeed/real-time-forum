package controllers

import (
	"database/sql"
	"encoding/json"
	"log"
	"net/http"
	"real-time-forum/backend/database/models"
	"real-time-forum/backend/database/queries"
	"real-time-forum/backend/utils"
	"strconv"
	"strings"
)

type CategoryRequest struct {
	Name        string `json:"name"`
	ImagePath   string `json:"image_path"`
	Description string `json:"description"`
}

func CategoriesHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case http.MethodPost:
			createCategory(w, r, db)
		case http.MethodGet:
			getCategories(w, r, db)
		default:
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		}
	}
}

func CategoryHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		parts := strings.Split(strings.TrimPrefix(r.URL.Path, "/categories/"), "/")
		if len(parts) > 1 || parts[0] == "" {
			http.NotFound(w, r)
			return
		}

		categoryID, err := strconv.Atoi(parts[0])
		if err != nil {
			log.Printf("CategoryHandler: Invalid category ID: %v", err)
			http.Error(w, "Invalid category ID", http.StatusBadRequest)
			return
		}

		switch r.Method {
		case http.MethodGet:
			getCategory(w, r, db, categoryID)
		case http.MethodPut:
			updateCategory(w, r, db, categoryID)
		case http.MethodDelete:
			deleteCategory(w, r, db, categoryID)
		default:
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		}
	}
}

func createCategory(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if r.Method != http.MethodPost {
		log.Printf("createCategory: Method not allowed")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var request CategoryRequest
	err := json.NewDecoder(r.Body).Decode(&request)
	if err != nil {
		log.Printf("createCategory: Invalid request format: %v", err)
		http.Error(w, "Invalid request format", http.StatusBadRequest)
		return
	}

	if utils.HasEmptyFields(request) {
		log.Printf("createCategory: Missing required fields")
		http.Error(w, "Missing required fields", http.StatusBadRequest)
		return
	}

	err = queries.CreateCategory(db, request.Name, request.ImagePath, request.Description)
	if err != nil {
		log.Printf("createCategory: Failed to create category: %v", err)
		http.Error(w, "Failed to create category: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Category created successfully",
	})
}

func getCategories(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if r.Method != http.MethodGet {
		log.Printf("getCategories: Method not allowed")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	categories, err := queries.GetCategories(db)
	if err != nil {
		log.Printf("getCategories: Failed to get categories: %v", err)
		http.Error(w, "Failed to get categories: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(categories)
}

func getCategory(w http.ResponseWriter, r *http.Request, db *sql.DB, categoryID int) {
	if r.Method != http.MethodGet {
		log.Printf("getCategory: Method not allowed")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	category, err := queries.GetCategoryByID(db, categoryID)
	if err != nil {
		log.Printf("getCategory: Failed to get category: %v", err)
		http.Error(w, "Failed to get category: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(category)
}

func updateCategory(w http.ResponseWriter, r *http.Request, db *sql.DB, categoryID int) {
	var category models.Category
	err := json.NewDecoder(r.Body).Decode(&category)
	if err != nil {
		log.Printf("updateCategory: Invalid request format: %v", err)
		http.Error(w, "Invalid request format", http.StatusBadRequest)
		return
	}

	err = queries.UpdateCategory(db, categoryID, category.Name, category.ImagePath, category.Description)
	if err != nil {
		log.Printf("updateCategory: Failed to update category: %v", err)
		http.Error(w, "Failed to update category: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Category updated successfully",
	})
}

func deleteCategory(w http.ResponseWriter, r *http.Request, db *sql.DB, categoryID int) {
	if r.Method != http.MethodDelete {
		log.Printf("deleteCategory: Method not allowed")
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	err := queries.DeleteCategory(db, categoryID)
	if err != nil {
		log.Printf("deleteCategory: Failed to delete category: %v", err)
		http.Error(w, "Failed to delete category: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Category deleted successfully",
	})
}
