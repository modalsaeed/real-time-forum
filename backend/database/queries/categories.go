package queries

import (
	"database/sql"
	"real-time-forum/backend/database/models"
)

func CreateCategory(db *sql.DB, categoryName, imagePath, description string) error {
	query := `INSERT INTO categories (name, image_path, description) VALUES (?,?,?)`

	_, err := db.Exec(query, categoryName, imagePath, description)
	if err != nil {
		return err
	}

	return nil
}

func GetCategories(db *sql.DB) ([]*models.Category, error) {
	var categories []*models.Category

	query := `SELECT id, name, image_path, description FROM categories`
	rows, err := db.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		category := &models.Category{}
		if err := rows.Scan(&category.ID, &category.Name, &category.ImagePath, &category.Description); err != nil {
			return nil, err
		}
		categories = append(categories, category)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return categories, nil
}

func GetCategoryByID(db *sql.DB, categoryID int) (*models.Category, error) {
	var category models.Category

	query := `SELECT id, name, image_path, description FROM categories WHERE id = ?`

	err := db.QueryRow(query, categoryID).Scan(&category.ID, &category.Name, &category.ImagePath, &category.Description)
	if err != nil {
		return nil, err
	}

	return &category, nil
}

func UpdateCategory(db *sql.DB, categoryID int, name, imagePath, description string) error {
	query := `UPDATE categories SET name = ?, image_path = ?, description = ? WHERE id = ?`
	_, err := db.Exec(query, name, imagePath, description, categoryID)
	return err
}

func DeleteCategory(db *sql.DB, categoryID int) error {
	query := `DELETE FROM categories WHERE id = ?`
	_, err := db.Exec(query, categoryID)
	return err
}

func GetCategoriesByIDs(db *sql.DB, categoryIDs []int) ([]*models.Category, error) {
	var categories []*models.Category
	query := `SELECT id, name, image_path, description FROM categories WHERE id IN (?)`
	rows, err := db.Query(query, categoryIDs)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		category := &models.Category{}
		if err := rows.Scan(&category.ID, &category.Name, &category.ImagePath, &category.Description); err != nil {
			return nil, err
		}
		categories = append(categories, category)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return categories, nil
}
