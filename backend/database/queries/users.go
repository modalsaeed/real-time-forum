package queries

import (
	"database/sql"
	"errors"
	"real-time-forum/backend/database/models"
	"time"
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

func GetUserByIdentifier(db *sql.DB, identifier string) (*models.User, error) {
	query := `SELECT id, username, email, first_name, last_name, password_hash, birthdate, gender, join_date, image_path 
	          FROM users WHERE username = ? OR email = ? LIMIT 1`

	var user models.User

	err := db.QueryRow(query, identifier, identifier).Scan(
		&user.ID, &user.Username, &user.Email, &user.FirstName, &user.LastName,
		&user.PasswordHash, &user.Birthdate, &user.Gender, &user.JoinDate, &user.ImagePath,
	)

	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}

		return nil, err
	}

	return &user, nil
}

func GetUserByID(db *sql.DB, userID int) (*models.User, error) {
	query := `SELECT id, username, email, first_name, last_name, gender, birthdate, join_date, image_path
	         FROM users WHERE id = ?`

	var user models.User

	err := db.QueryRow(query, userID).Scan(
		&user.ID, &user.Username, &user.Email, &user.FirstName, &user.LastName,
		&user.Gender, &user.Birthdate, &user.JoinDate, &user.ImagePath)

	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}

		return nil, err
	}

	user.Age = int(time.Since(user.Birthdate).Hours() / 8760)

	return &user, nil
}

func UpdateUser(db *sql.DB, userID int, user models.User) error {
	query := `UPDATE users SET username = ?, first_name = ?, last_name = ?, gender = ?,
				birthdate = ?, email = ?, image_path = ? WHERE id = ?`

	_, err := db.Exec(query, user.Username, user.FirstName, user.LastName, user.Gender,
		user.Birthdate, user.Email, user.ImagePath, userID)
	return err
}

func DeleteUser(db *sql.DB, userID int) error {
	query := `DELETE FROM users WHERE id = ?`
	_, err := db.Exec(query, userID)
	return err
}
