package queries

import (
	"real-time-forum/backend/database"
	"real-time-forum/backend/database/models"
)

func CreateUser(user models.User) error {
	query := `INSERT INTO users (username, first_name, last_name, password_hash, birthdate, gender)
				VALUES (?,?,?,?,?,?)`

	stmt, err := database.DB.Prepare(query)
	if err != nil {
		return err
	}

	_, err = stmt.Exec(user.Username, user.FirstName, user.LastName, user.PasswordHash, user.Birthdate, user.Gender)

	return err
}
