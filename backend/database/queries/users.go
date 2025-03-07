package queries

import (
	"database/sql"
	"real-time-forum/backend/database/models"
)

func CreateUser(db *sql.DB, user models.User) error {
	query := `INSERT INTO users (username, first_name, last_name, password_hash, birthdate, gender,email)
				VALUES (?,?,?,?,?,?,?)`

	stmt, err := db.Prepare(query)
	if err != nil {
		return err
	}

	_, err = stmt.Exec(user.Username, user.FirstName, user.LastName, user.PasswordHash, user.Birthdate, user.Gender, user.Email)

	return err
}
