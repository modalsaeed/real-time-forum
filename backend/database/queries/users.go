package queries

import (
	"database/sql"
	"errors"
	"time"

	"real-time-forum/backend/database"
	"real-time-forum/backend/database/models"
)

func CreateUser(db *sql.DB, user models.User) error {
	return database.ExecuteWithRetry0(db, 3, func() error {
		query := `INSERT INTO users (username, first_name, last_name, password_hash, birthdate, gender,email)
				  VALUES (?,?,?,?,?,?,?)`

		stmt, err := db.Prepare(query)
		if err != nil {
			return err
		}
		defer stmt.Close()

		_, err = stmt.Exec(user.Username, user.FirstName, user.LastName, user.PasswordHash, user.Birthdate, user.Gender, user.Email)
		return err
	})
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

func GetAllUsers(db *sql.DB) ([]*models.User, error) {
	query := `SELECT id, username, email, join_date, image_path FROM users`
	rows, err := db.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var users []*models.User
	for rows.Next() {
		user := &models.User{}
		if err := rows.Scan(&user.ID, &user.Username, &user.Email, &user.JoinDate, &user.ImagePath); err != nil {
			return nil, err
		}
		users = append(users, user)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return users, nil
}

func UserExists(db *sql.DB, userID int) (bool, error) {
	var exists bool
	query := `SELECT EXISTS(SELECT 1 FROM users WHERE id = ?)`
	err := db.QueryRow(query, userID).Scan(&exists)
	if err != nil {
		return false, err
	}
	return exists, nil
}
