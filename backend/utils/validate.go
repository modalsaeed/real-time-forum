package utils

import (
	"database/sql"
	"fmt"
)

func CheckFieldUniqueness(db *sql.DB, tableName, fieldName, fieldValue string) error {
	query := fmt.Sprintf("SELECT COUNT(*) FROM %s WHERE %s = ?", tableName, fieldName)

	var count int
	err := db.QueryRow(query, fieldValue).Scan(&count)
	if err != nil {
		return fmt.Errorf("database error checking %s uniqueness: %w", fieldName, err)
	}

	if count > 0 {
		return fmt.Errorf("%s '%s' is already taken", fieldName, fieldValue)
	}

	return nil
}
