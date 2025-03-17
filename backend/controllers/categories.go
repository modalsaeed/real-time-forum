package controllers

import (
	"database/sql"
	"encoding/json"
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
			utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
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
			utils.RespondWithError(w, http.StatusBadRequest, "Invalid category ID")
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
			utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		}
	}
}

func createCategory(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if r.Method != http.MethodPost {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var request CategoryRequest
	err := json.NewDecoder(r.Body).Decode(&request)
	if err != nil {
		utils.RespondWithError(w, http.StatusBadRequest, "Invalid request format"+err.Error())
		return
	}

	if utils.HasEmptyFields(request) {
		utils.RespondWithError(w, http.StatusBadRequest, "Missing required fields")
		return
	}

	err = queries.CreateCategory(db, request.Name, request.ImagePath, request.Description)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to create category: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusCreated, map[string]interface{}{
		"message": "Category created successfully",
	})
}

func getCategories(w http.ResponseWriter, r *http.Request, db *sql.DB) {
	if r.Method != http.MethodGet {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	categories, err := queries.GetCategories(db)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get categories: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, categories)
}

func getCategory(w http.ResponseWriter, r *http.Request, db *sql.DB, categoryID int) {
	if r.Method != http.MethodGet {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	category, err := queries.GetCategoryByID(db, categoryID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to get category: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, category)
}

func updateCategory(w http.ResponseWriter, r *http.Request, db *sql.DB, categoryID int) {
	var category models.Category
	err := json.NewDecoder(r.Body).Decode(&category)
	if err != nil {
		utils.RespondWithError(w, http.StatusBadRequest, "Invalid request format"+err.Error())
		return
	}

	err = queries.UpdateCategory(db, categoryID, category.Name, category.ImagePath, category.Description)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to update category: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, map[string]interface{}{
		"message": "Category updated successfully",
	})
}

func deleteCategory(w http.ResponseWriter, r *http.Request, db *sql.DB, categoryID int) {
	if r.Method != http.MethodDelete {
		utils.RespondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	err := queries.DeleteCategory(db, categoryID)
	if err != nil {
		utils.RespondWithError(w, http.StatusInternalServerError, "Failed to delete category: "+err.Error())
		return
	}

	utils.RespondWithSuccess(w, http.StatusOK, map[string]interface{}{
		"message": "Category deleted successfully",
	})
}
